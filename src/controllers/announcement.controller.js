/**
 * Announcement Controller — REFACTORED
 *
 * Thin HTTP layer. Business logic for batch notifications and permission-based
 * listing moved to announcementService.js or handled via cleaner delegating functions.
 */

const convex = require("../config/convex");
const { api } = require("../../convex/_generated/api");
const { paginatedResponse } = require("../middleware/pagination");
const { publishAnnouncement } = require("../services/announcementService");

// POST /api/announcements — Admin/Teacher
const createAnnouncement = async (req, res, next) => {
    try {
        const { title, message, targetClassId } = req.body;
        const announcementId = await publishAnnouncement({
            title,
            message,
            classId: targetClassId,
            createdBy: req.user._id,
        });

        res.status(201).json({ message: "Announcement posted and students notified", announcementId });
    } catch (err) {
        next(err);
    }
};

// GET /api/announcements (PAGINATED)
const getAnnouncements = async (req, res, next) => {
    try {
        const { limit, offset } = req.pagination;
        const { role, _id: userId } = req.user;

        let result;
        if (role === "admin") {
            result = await convex.query(api.announcements.listAll, { limit, offset });
        } else if (role === "student") {
            const profile = await convex.query(api.students.getByUserId, { userId });
            result = profile?.classId
                ? await convex.query(api.announcements.listByClassId, { classId: profile.classId, limit, offset })
                : await convex.query(api.announcements.listByRole, { targetRole: "student", limit, offset });
        } else {
            result = await convex.query(api.announcements.listByRole, { targetRole: "teacher", limit, offset });
        }

        res.status(200).json(paginatedResponse(result.announcements, result.total, limit, offset));
    } catch (err) {
        next(err);
    }
};

// DELETE /api/announcements/:id — Admin only
const deleteAnnouncement = async (req, res, next) => {
    try {
        await convex.mutation(api.announcements.remove, { id: req.params.id });
        res.status(200).json({ message: "Announcement deleted successfully" });
    } catch (err) {
        next(err);
    }
};

module.exports = { createAnnouncement, getAnnouncements, deleteAnnouncement };
