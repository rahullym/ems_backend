/**
 * Notification Service
 *
 * Owns ALL notification logic (in-app + WhatsApp).
 * Replaces the createNotificationWithWhatsApp helper that lived in
 * notification.controller.js (which caused services to import controllers).
 *
 * Controllers, timetable service, and reminder service all import from HERE —
 * never from a controller.
 */

const convex = require("../config/convex");
const { api } = require("../../convex/_generated/api");
const logger = require("../config/logger");

// Lazy-load whatsapp to avoid circular dep on startup
const getWhatsapp = () => require("./whatsapp");

/**
 * Create an in-app notification and attempt WhatsApp delivery.
 * WhatsApp failures are logged but never propagate — the in-app notification
 * is always the source of truth.
 *
 * @param {object} opts
 * @param {string} opts.userId
 * @param {string} opts.type      - Convex notification type literal
 * @param {string} opts.title
 * @param {string} opts.message
 * @param {string} [opts.relatedId]
 * @returns {Promise<string>} notificationId
 */
const createNotification = async ({ userId, type, title, message, relatedId }) => {
    const notificationId = await convex.mutation(api.notifications.create, {
        userId,
        type,
        title,
        message,
        relatedId: relatedId || undefined,
    });

    // WhatsApp is best-effort — failure must not roll back the in-app notification
    try {
        const { sendWhatsApp } = getWhatsapp();
        const user = await convex.query(api.users.getById, { id: userId });

        if (user?.phone) {
            await sendWhatsApp(user.phone, message, notificationId);
        }

        // For students: also alert parent (phone-only, no login required)
        if (user?.role === "student") {
            const profile = await convex.query(api.students.getByUserId, { userId });
            if (profile?.parentPhone) {
                await sendWhatsApp(profile.parentPhone, `[Parent Alert] ${message}`, notificationId);
            }
        }
    } catch (whatsappErr) {
        logger.warn({ err: whatsappErr.message, userId, notificationId },
            "[NotificationService] WhatsApp delivery failed (non-fatal)");
    }

    return notificationId;
};

/**
 * Notify all students in a class.
 * Failures per individual student are isolated — the loop continues.
 *
 * @param {string} classId
 * @param {string} type
 * @param {string} title
 * @param {string} message
 * @param {string} [relatedId]
 */
const notifyClass = async (classId, type, title, message, relatedId) => {
    const students = await convex.query(api.students.listByClassId, { classId });
    let successCount = 0;

    for (const student of students) {
        try {
            await createNotification({ userId: student.userId, type, title, message, relatedId });
            successCount++;
        } catch (err) {
            logger.error({ err: err.message, studentId: student.userId, classId },
                "[NotificationService] Failed to notify student");
        }
    }

    logger.info({ classId, successCount, total: students.length },
        "[NotificationService] Class notification batch complete");
};

module.exports = { createNotification, notifyClass };
