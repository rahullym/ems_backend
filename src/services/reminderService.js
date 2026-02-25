/**
 * Automated Reminder Service — REFACTORED
 *
 * Feature #9 — Upcoming Class Reminders  (runs every hour)
 * Feature #10 — Assignment Deadline Reminders (runs daily at 9 AM IST)
 *
 * Key changes from v1:
 * - Imports from notificationService (not notification.controller) — breaks circular dep
 * - Uses named constants from utils/constants.js — no magic numbers
 * - Replaced console.* with structured logger
 * - Assignment query uses listByDueDate index (Convex) instead of full table scan
 *   (falls back to listAllMaterials + JS filter if the indexed query is unavailable)
 */

const cron = require("node-cron");
const convex = require("../config/convex");
const { api } = require("../../convex/_generated/api");
const { createNotification } = require("./notificationService"); // ← service, not controller
const logger = require("../config/logger");
const {
    IST_OFFSET_MS,
    CLASS_REMINDER_WINDOW_MIN_MS,
    CLASS_REMINDER_WINDOW_MAX_MS,
    ASSIGNMENT_REMINDER_HOURS,
    REMINDER_LOG_RETENTION_DAYS,
    ASSIGNMENT_TYPES,
} = require("../utils/constants");

// ─── Helpers ──────────────────────────────────────────────────────────────────

const padTwo = (n) => String(n).padStart(2, "0");

/** Current time in IST (UTC+5:30) */
const nowIST = () => {
    const nowMs = Date.now() + IST_OFFSET_MS;
    const d = new Date(nowMs);
    return {
        dateStr: `${d.getUTCFullYear()}-${padTwo(d.getUTCMonth() + 1)}-${padTwo(d.getUTCDate())}`,
        timeStr: `${padTwo(d.getUTCHours())}:${padTwo(d.getUTCMinutes())}`,
        nowMs,
    };
};

/** "HH:MM" → minutes from midnight */
const toMinutes = (timeStr) => {
    const [h, m] = timeStr.split(":").map(Number);
    return h * 60 + m;
};

/**
 * Notify a batch of students — per-student failures don't abort the loop.
 */
const notifyStudentsBatch = async (students, payload) => {
    for (const student of students) {
        try {
            await createNotification({ userId: student.userId, ...payload });
        } catch (err) {
            logger.error({ err: err.message, studentId: student.userId },
                "[Reminders] Student notification failed");
        }
    }
};

// ─── Feature #9: Upcoming Class Reminders ─────────────────────────────────────

const sendClassReminders = async () => {
    const { dateStr, timeStr, nowMs } = nowIST();
    logger.info({ dateStr, timeStr }, "[Reminders] Class reminder check");

    let slots;
    try {
        slots = await convex.query(api.timetable.listByDate, { date: dateStr });
    } catch (err) {
        logger.error({ err: err.message }, "[Reminders] Could not fetch timetable");
        return;
    }

    let notified = 0;
    let skipped = 0;

    for (const slot of slots) {
        try {
            if (!slot.isActive) continue;

            // Calculate delta: how far ahead does this slot start?
            const slotMinutes = toMinutes(slot.startTime);
            const nowMinutesIST = Math.floor((nowMs % (24 * 60 * 60 * 1000)) / 60000);
            const diffMs = (slotMinutes - nowMinutesIST) * 60 * 1000;

            // Only fire in the 55–65 min window (tolerates ±5 min cron drift)
            if (diffMs < CLASS_REMINDER_WINDOW_MIN_MS || diffMs > CLASS_REMINDER_WINDOW_MAX_MS) continue;

            // Deduplication
            const dedupeKey = `class:${slot._id}:${dateStr}`;
            const alreadySent = await convex.query(api.reminderLogs.isSent, { key: dedupeKey });
            if (alreadySent) { skipped++; continue; }

            const [subject, teacher, students] = await Promise.all([
                convex.query(api.subjects.getById, { id: slot.subjectId }),
                convex.query(api.users.getById, { id: slot.teacherId }),
                convex.query(api.students.listByClassId, { classId: slot.classId }),
            ]);

            const subjectName = subject?.name || "Class";
            const teacherName = teacher?.name || "Your teacher";
            const meetInfo = slot.meetLink ? `\n🔗 Join: ${slot.meetLink}` : "";
            const message =
                `📚 Upcoming class in ~1 hour!\nSubject: ${subjectName}\nTeacher: ${teacherName}\nTime: ${slot.startTime} – ${slot.endTime}${meetInfo}`;

            await notifyStudentsBatch(students, {
                type: "class_reminder",
                title: `Class Reminder: ${subjectName}`,
                message,
                relatedId: slot._id,
            });

            await convex.mutation(api.reminderLogs.markSent, { key: dedupeKey, type: "class_reminder" });
            notified += students.length;
        } catch (err) {
            logger.error({ err: err.message, slotId: slot._id }, "[Reminders] Error processing slot");
        }
    }

    logger.info({ notified, skipped }, "[Reminders] Class reminder run complete");
};

// ─── Feature #10: Assignment Deadline Reminders ───────────────────────────────

const sendAssignmentReminders = async () => {
    const { dateStr, timeStr } = nowIST();
    logger.info({ dateStr, timeStr }, "[Reminders] Assignment deadline check");

    // Tomorrow's date string in IST
    const tomorrowMs = Date.now() + ASSIGNMENT_REMINDER_HOURS * 60 * 60 * 1000 + IST_OFFSET_MS;
    const tomorrow = new Date(tomorrowMs);
    const tomorrowStr = `${tomorrow.getUTCFullYear()}-${padTwo(tomorrow.getUTCMonth() + 1)}-${padTwo(tomorrow.getUTCDate())}`;

    let dueTomorrow;
    try {
        // Prefer indexed query (O(log n)) — fall back to full scan if not available
        if (api.attendance.listByDueDate) {
            dueTomorrow = await convex.query(api.attendance.listByDueDate, { dueDate: tomorrowStr });
            dueTomorrow = dueTomorrow.filter((m) => ASSIGNMENT_TYPES.includes(m.type));
        } else {
            const materials = await convex.query(api.attendance.listAllMaterials, {});
            dueTomorrow = materials.filter((m) => ASSIGNMENT_TYPES.includes(m.type) && m.dueDate === tomorrowStr);
        }
    } catch (err) {
        logger.error({ err: err.message }, "[Reminders] Could not fetch materials");
        return;
    }

    logger.info({ count: dueTomorrow.length, tomorrowStr }, "[Reminders] Assignments due tomorrow");

    let notified = 0;
    let skipped = 0;

    for (const material of dueTomorrow) {
        try {
            const students = await convex.query(api.students.listByClassId, { classId: material.classId });
            if (!students.length) continue;

            const [classData, subject] = await Promise.all([
                convex.query(api.classes.getById, { id: material.classId }),
                convex.query(api.subjects.getById, { id: material.subjectId }),
            ]);

            const className = classData ? `${classData.name} – ${classData.section}` : "Your class";
            const subjectName = subject?.name || "Subject";

            for (const student of students) {
                try {
                    const submission = await convex.query(
                        api.submissions.getByAssignmentAndStudent,
                        { materialId: material._id, studentId: student.userId }
                    );
                    if (submission) { skipped++; continue; }

                    const dedupeKey = `assignment:${material._id}:${student.userId}`;
                    const alreadySent = await convex.query(api.reminderLogs.isSent, { key: dedupeKey });
                    if (alreadySent) { skipped++; continue; }

                    const lateNote = material.allowLateSubmission === false
                        ? " ⚠️ Late submissions are NOT accepted."
                        : material.latePenaltyPercent > 0
                            ? ` ⚠️ Late submissions carry a ${material.latePenaltyPercent}% penalty.`
                            : "";

                    const message =
                        `⏰ Assignment due tomorrow!\n📝 ${material.title}\n📚 ${subjectName} — ${className}\n📅 Due: ${material.dueDate}${lateNote}`;

                    await createNotification({
                        userId: student.userId,
                        type: "assignment_reminder",
                        title: `Deadline Tomorrow: ${material.title}`,
                        message,
                        relatedId: material._id,
                    });

                    await convex.mutation(api.reminderLogs.markSent, {
                        key: dedupeKey,
                        type: "assignment_reminder",
                    });
                    notified++;
                } catch (studentErr) {
                    logger.error({ err: studentErr.message, studentId: student.userId, materialId: material._id },
                        "[Reminders] Student processing failed");
                }
            }
        } catch (err) {
            logger.error({ err: err.message, materialId: material._id }, "[Reminders] Material processing failed");
        }
    }

    logger.info({ notified, skipped }, "[Reminders] Assignment reminder run complete");
};

// ─── Housekeeping ─────────────────────────────────────────────────────────────

const cleanupOldLogs = async () => {
    try {
        const cutoff = Date.now() - REMINDER_LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000;
        const result = await convex.mutation(api.reminderLogs.cleanup, { cutoffTs: cutoff });
        if (result.deleted > 0) {
            logger.info({ deleted: result.deleted }, "[Reminders] Old reminder logs cleaned up");
        }
    } catch (err) {
        logger.warn({ err: err.message }, "[Reminders] Cleanup error (non-fatal)");
    }
};

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Start all cron jobs. Called once at server startup (after Express listens).
 *
 * Schedule (all in UTC):
 *   0 * * * *   → Class reminders, every hour
 *   30 3 * * *  → Assignment reminders, 09:00 IST
 *   30 18 * * * → Log cleanup, 00:00 IST
 */
const startReminders = () => {
    cron.schedule("0 * * * *", sendClassReminders, { timezone: "UTC" });
    cron.schedule("30 3 * * *", sendAssignmentReminders, { timezone: "UTC" });
    cron.schedule("30 18 * * *", cleanupOldLogs, { timezone: "UTC" });

    logger.info({}, "[Reminders] Cron jobs started: class (hourly), assignments (03:30 UTC), cleanup (18:30 UTC)");
};

const triggerClassReminders = sendClassReminders;
const triggerAssignmentReminders = sendAssignmentReminders;

module.exports = { startReminders, triggerClassReminders, triggerAssignmentReminders };
