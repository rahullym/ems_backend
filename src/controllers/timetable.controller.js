const convex = require("../config/convex");
const { api } = require("../../convex/_generated/api");
const { paginatedResponse } = require("../middleware/pagination");
const { createNotification } = require("../services/notificationService");

const getTimetable = async (req, res, next) => {
    try {
        const { classId, teacherId, date } = req.query;
        let data = [];

        if (classId) {
            data = await convex.query(api.timetable.listByClassId, { classId });
        } else if (teacherId) {
            data = await convex.query(api.timetable.listByTeacherId, { teacherId });
        } else if (date) {
            data = await convex.query(api.timetable.listByDate, { date });
        } else {
            data = await convex.query(api.timetable.listAll, {});
        }
        res.status(200).json(paginatedResponse(data, data.length, 100, 0));
    } catch (err) {
        next(err);
    }
};

const getTimetableByClass = async (req, res, next) => {
    req.query.classId = req.params.classId;
    return getTimetable(req, res, next);
};

const getTimetableByDate = async (req, res, next) => {
    req.query.date = req.params.date;
    return getTimetable(req, res, next);
};

const getTimetableByTeacher = async (req, res, next) => {
    req.query.teacherId = req.params.teacherId;
    return getTimetable(req, res, next);
};

const createSlot = async (req, res, next) => {
    try {
        const { classId, subjectId, teacherId, startTime, endTime, dayOfWeek, specificDate, isRecurring } = req.body;

        const conflicts = await convex.query(api.timetable.checkConflicts, {
            teacherId, classId, dayOfWeek, specificDate, startTime, endTime, isRecurring
        });

        if (conflicts.length > 0) return res.status(409).json({ error: "Time slot conflict detected", conflicts });

        const slotId = await convex.mutation(api.timetable.create, {
            classId, subjectId, teacherId, startTime, endTime,
            dayOfWeek, specificDate, isRecurring, isActive: true
        });

        res.status(201).json({ message: "Timetable slot created", slotId });
    } catch (err) {
        next(err);
    }
};

const updateSlot = async (req, res, next) => {
    try {
        const { id } = req.params;
        const updated = await convex.mutation(api.timetable.update, { id, ...req.body });
        res.status(200).json({ message: "Slot updated", slot: updated });
    } catch (err) {
        next(err);
    }
};

const updateMeetLink = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { meetLink } = req.body;
        const updated = await convex.mutation(api.timetable.update, { id, meetLink });
        res.status(200).json({ message: "Meet link updated", slot: updated });
    } catch (err) {
        next(err);
    }
};

const rescheduleSlot = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { newDate, newStartTime, newEndTime, reason } = req.body;

        const updated = await convex.mutation(api.timetable.reschedule, {
            id,
            newDate,
            newStartTime,
            newEndTime,
            reason
        });

        // Notify students
        const students = await convex.query(api.students.listByClassId, { classId: updated.classId });
        students.forEach(s => createNotification({
            userId: s.userId,
            type: "class_rescheduled",
            title: "Class Rescheduled",
            message: `Your class for ${newDate || "the scheduled date"} has been moved. Reason: ${reason}`
        }));

        res.status(200).json({ message: "Rescheduled successfully", slot: updated });
    } catch (err) {
        next(err);
    }
};

const cancelSlot = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { reason } = req.body;

        const slot = await convex.query(api.timetable.getById, { id });
        if (!slot) return res.status(404).json({ error: "Slot not found" });

        await convex.mutation(api.timetable.cancel, {
            id,
            reason,
            cancelledBy: req.user._id
        });

        // Notify students
        const students = await convex.query(api.students.listByClassId, { classId: slot.classId });
        students.forEach(s => createNotification({
            userId: s.userId,
            type: "class_cancelled",
            title: "Class Cancelled",
            message: `Your class has been cancelled. Reason: ${reason}`
        }));

        res.status(200).json({ message: "Cancelled successfully" });
    } catch (err) {
        next(err);
    }
};

const deleteSlot = async (req, res, next) => {
    try {
        const { id } = req.params;
        await convex.mutation(api.timetable.remove, { id });
        res.status(200).json({ message: "Slot deleted successfully" });
    } catch (err) {
        next(err);
    }
};

module.exports = {
    getTimetable,
    getTimetableByClass,
    getTimetableByDate,
    getTimetableByTeacher,
    createSlot,
    updateSlot,
    updateMeetLink,
    rescheduleSlot,
    cancelSlot,
    deleteSlot
};

