/**
 * Announcement Service
 *
 * Business logic for school-wide or class-specific announcements.
 */

const convex = require("../config/convex");
const { api } = require("../../convex/_generated/api");
const { notifyClass, createNotification } = require("./notificationService");
const logger = require("../config/logger");

/**
 * Public an announcement and notify targeted users.
 */
const publishAnnouncement = async ({ title, message, classId, createdBy }) => {
    const announcementId = await convex.mutation(api.announcements.create, {
        title,
        message,
        classId: classId || undefined,
        createdBy,
        createdAt: Date.now(),
    });

    if (classId) {
        // Targeted class announcement
        await notifyClass(classId, "announcement", `New Announcement: ${title}`, message, announcementId);
    } else {
        // School-wide announcement (notify all active users)
        // Note: In a large school, this should be done via a background job / queue
        const users = await convex.query(api.users.listActive, {});
        for (const user of users) {
            createNotification({
                userId: user._id,
                type: "announcement",
                title,
                message,
                relatedId: announcementId
            }).catch(err => logger.error({ err: err.message, userId: user._id }, "Failed to notify user of announcement"));
        }
    }

    logger.info({ announcementId, classId }, "[AnnouncementService] Announcement published");
    return announcementId;
};

module.exports = { publishAnnouncement };
