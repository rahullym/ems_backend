/**
 * Timetable Service
 *
 * Business logic for timetable creation, rescheduling, and cancellation.
 * Extracted from timetable.controller.js to achieve proper separation of concerns.
 */

const convex = require("../config/convex");
const { api } = require("../../convex/_generated/api");
const { createError } = require("../middleware/errorHandler");
const { notifyClass } = require("./notificationService");
const logger = require("../config/logger");

/**
 * Validate and create a timetable slot.
 * Performs reference checks, recurring vs. one-time validation, soft conflict check,
 * and teacher profile association — all in one atomic flow.
 *
 * @returns {{ slot: object, warning: string|null }}
 */
const createSlot = async ({
    classId, subjectId, teacherId,
    dayOfWeek, isRecurring, specificDate,
    startTime, endTime, meetLink,
}) => {
    // Reference validation (parallel for speed)
    const [classData, subject, teacher] = await Promise.all([
        convex.query(api.classes.getById, { id: classId }),
        convex.query(api.subjects.getById, { id: subjectId }),
        convex.query(api.users.getById, { id: teacherId }),
    ]);

    if (!classData) throw createError(404, "Class not found");
    if (!subject) throw createError(404, "Subject not found");
    if (!teacher || teacher.role !== "teacher") throw createError(404, "Teacher not found");

    // Recurring vs. one-time validation
    const recurring = isRecurring !== false && isRecurring !== "false";
    if (recurring && dayOfWeek === undefined) {
        throw createError(400, "dayOfWeek is required for recurring classes");
    }
    if (!recurring && !specificDate) {
        throw createError(400, "specificDate is required for one-time classes");
    }

    // Soft conflict check — warn but never block (Feature #8)
    let warning = null;
    try {
        const conflicts = await convex.query(api.timetable.checkConflicts, {
            teacherId,
            classId,
            dayOfWeek: recurring ? Number(dayOfWeek) : undefined,
            isRecurring: recurring,
            specificDate: !recurring ? specificDate : undefined,
            startTime,
            endTime,
        });
        if (conflicts.length > 0) {
            const conflictType = String(conflicts[0].teacherId) === String(teacherId) ? "Teacher" : "Class";
            warning = `WARNING: ${conflictType} already has a class scheduled at this time (slot ${conflicts[0]._id})`;
            logger.warn({ teacherId, classId, conflictSlotId: conflicts[0]._id }, "[TimetableService] Soft conflict detected");
        }
    } catch (conflictErr) {
        logger.warn({ err: conflictErr.message }, "[TimetableService] Conflict check failed (non-fatal)");
    }

    // Create slot
    const slotId = await convex.mutation(api.timetable.create, {
        classId, subjectId, teacherId,
        dayOfWeek: recurring ? Number(dayOfWeek) : undefined,
        isRecurring: recurring,
        specificDate: !recurring ? specificDate : undefined,
        startTime, endTime,
        meetLink: meetLink || undefined,
        isActive: true,
    });

    // Update teacher's class/subject associations
    const teacherProfile = await convex.query(api.teachers.getByUserId, { userId: teacherId });
    if (teacherProfile) {
        const updatedClassIds = teacherProfile.classIds.includes(classId)
            ? teacherProfile.classIds
            : [...teacherProfile.classIds, classId];
        const updatedSubjectIds = teacherProfile.subjectIds.includes(subjectId)
            ? teacherProfile.subjectIds
            : [...teacherProfile.subjectIds, subjectId];
        await convex.mutation(api.teachers.update, {
            id: teacherProfile._id,
            classIds: updatedClassIds,
            subjectIds: updatedSubjectIds,
        });
    }

    const slot = await convex.query(api.timetable.getById, { id: slotId });
    logger.info({ slotId, classId, teacherId, recurring }, "[TimetableService] Slot created");
    return { slot, warning };
};

/**
 * Reschedule a slot and notify all enrolled students.
 */
const rescheduleSlot = async ({ id, newDate, newStartTime, newEndTime, reason, requestingUser }) => {
    const slot = await convex.query(api.timetable.getById, { id });
    if (!slot) throw createError(404, "Timetable slot not found");

    if (requestingUser.role === "teacher" && slot.teacherId !== requestingUser._id) {
        throw createError(403, "You can only reschedule your own slots");
    }

    if (!newDate && !newStartTime && !newEndTime) {
        throw createError(400, "At least one of newDate, newStartTime, or newEndTime is required");
    }

    await convex.mutation(api.timetable.reschedule, {
        id,
        newDate: newDate || undefined,
        newStartTime: newStartTime || undefined,
        newEndTime: newEndTime || undefined,
        reason: reason || undefined,
    });

    const displayDate = newDate || slot.specificDate || "same day";
    const displayTime = newStartTime || slot.startTime;
    const message = `📅 Class rescheduled to ${displayDate} at ${displayTime}.${reason ? " Reason: " + reason : ""}`;

    await notifyClass(slot.classId, "class_rescheduled", "Class Rescheduled", message, id);
    logger.info({ slotId: id, newDate, newStartTime }, "[TimetableService] Slot rescheduled");
};

/**
 * Cancel a slot and notify all enrolled students.
 */
const cancelSlot = async ({ id, reason, requestingUser }) => {
    const slot = await convex.query(api.timetable.getById, { id });
    if (!slot) throw createError(404, "Timetable slot not found");

    if (requestingUser.role === "teacher" && slot.teacherId !== requestingUser._id) {
        throw createError(403, "You can only cancel your own slots");
    }

    await convex.mutation(api.timetable.cancel, {
        id,
        reason: reason.trim(),
        cancelledBy: requestingUser._id,
    });

    const message = `🚫 Class has been cancelled. Reason: ${reason.trim()}`;
    await notifyClass(slot.classId, "class_rescheduled", "Class Cancelled", message, id);
    logger.info({ slotId: id, reason }, "[TimetableService] Slot cancelled");
};

/**
 * Enrich a list of timetable slots with subject + teacher names.
 * Uses batch queries to avoid N+1.
 */
const enrichSlots = async (slots) => {
    if (!slots.length) return [];

    const subjectIds = [...new Set(slots.map((s) => s.subjectId))];
    const teacherIds = [...new Set(slots.map((s) => s.teacherId))];

    const [subjectMap, teacherMap] = await Promise.all([
        convex.query(api.subjects.getByIdsMap, { ids: subjectIds }),
        convex.query(api.users.getByIdsMap, { ids: teacherIds }),
    ]);

    return slots.map((slot) => ({
        ...slot,
        subjectName: subjectMap[slot.subjectId]?.name || "Unknown",
        subjectCode: subjectMap[slot.subjectId]?.code || "Unknown",
        teacherName: teacherMap[slot.teacherId]?.name || "Unknown",
    }));
};

module.exports = { createSlot, rescheduleSlot, cancelSlot, enrichSlots };
