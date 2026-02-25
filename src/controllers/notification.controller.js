/**
 * Notification Controller — REFACTORED
 *
 * Thin HTTP layer. The createNotificationWithWhatsApp helper has been moved
 * to src/services/notificationService.js to break the circular dependency
 * where reminderService and timetableService both needed to import it.
 *
 * The old export is re-exported here for backward compatibility with any
 * remaining controller imports during the transition.
 */

const convex = require("../config/convex");
const { api } = require("../../convex/_generated/api");
const { createError } = require("../middleware/errorHandler");
const { paginatedResponse } = require("../middleware/pagination");

// The actual implementation lives in the service layer now
const { createNotification } = require("../services/notificationService");

// Re-export under the old name so legacy callers still compile
const createNotificationWithWhatsApp = createNotification;

// GET /api/notifications (PAGINATED)
const getNotifications = async (req, res, next) => {
    try {
        const userId = req.user._id;
        const { limit, offset } = req.pagination;

        const result = await convex.query(api.notifications.getByUserId, { userId, limit, offset });
        res.status(200).json(paginatedResponse(result.notifications, result.total, limit, offset));
    } catch (err) {
        next(err);
    }
};

// GET /api/notifications/unread/count
const getUnreadCount = async (req, res, next) => {
    try {
        const userId = req.user._id;
        const count = await convex.query(api.notifications.getUnreadCount, { userId });
        res.status(200).json({ message: "Unread count fetched successfully", data: { unreadCount: count } });
    } catch (err) {
        next(err);
    }
};

// PATCH /api/notifications/:id/read
const markAsRead = async (req, res, next) => {
    try {
        const { id } = req.params;
        const userId = req.user._id;

        const notification = await convex.query(api.notifications.getById, { id });
        if (!notification) throw createError(404, "Notification not found");
        if (notification.userId !== userId && req.user.role !== "admin") {
            throw createError(403, "You can only mark your own notifications as read");
        }

        await convex.mutation(api.notifications.markAsRead, { id });
        res.status(200).json({ message: "Notification marked as read" });
    } catch (err) {
        next(err);
    }
};

// PATCH /api/notifications/read-all
const markAllAsRead = async (req, res, next) => {
    try {
        const userId = req.user._id;
        await convex.mutation(api.notifications.markAllAsRead, { userId });
        res.status(200).json({ message: "All notifications marked as read" });
    } catch (err) {
        next(err);
    }
};

module.exports = {
    getNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
    // Kept for backward compatibility — prefer importing from notificationService.js directly
    createNotificationWithWhatsApp,
};
