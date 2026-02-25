const convex = require("../config/convex");
const { api } = require("../../convex/_generated/api");
const { paginatedResponse } = require("../middleware/pagination");
const { publishAnnouncement } = require("../services/announcementService");

// Replaces userService
const userService = require("../services/userService");

// POST /api/admin/onboard/teacher
const onboardTeacher = async (req, res, next) => {
    try {
        // Validation handled by Zod Middleware
        const result = await userService.onboardTeacher(req.body);
        res.status(201).json({ message: "Teacher onboarded successfully", user: result });
    } catch (err) {
        next(err);
    }
};

// POST /api/admin/onboard/student
const onboardStudent = async (req, res, next) => {
    try {
        const result = await userService.onboardStudent(req.body);
        res.status(201).json({ message: "Student onboarded successfully", user: result });
    } catch (err) {
        next(err);
    }
};

// POST /api/announcements
const createAnnouncement = async (req, res, next) => {
    try {
        const { title, message, targetClassId, targetRole } = req.body;

        // Use service for complex notification fan-out
        const announcementId = await publishAnnouncement({
            title,
            message,
            classId: targetClassId,
            role: targetRole,
            createdBy: req.user._id,
        });

        res.status(201).json({ message: "Announcement posted", announcementId });
    } catch (err) {
        next(err);
    }
};

// GET /api/admin/teachers (Paginated)
const listTeachers = async (req, res, next) => {
    try {
        const { limit, offset } = req.pagination;
        const result = await convex.query(api.users.listByRole, { role: "teacher", limit, offset });
        res.status(200).json(paginatedResponse(result.users, result.total, limit, offset));
    } catch (err) {
        next(err);
    }
};

// GET /api/admin/students (Paginated)
const listStudents = async (req, res, next) => {
    try {
        const { limit, offset } = req.pagination;
        const result = await convex.query(api.users.listByRole, { role: "student", limit, offset });
        res.status(200).json(paginatedResponse(result.users, result.total, limit, offset));
    } catch (err) {
        next(err);
    }
};

// PATCH /api/admin/users/:id/toggle
const toggleUserActive = async (req, res, next) => {
    try {
        const { id } = req.params;
        const user = await convex.query(api.users.getById, { id });
        if (!user) return res.status(404).json({ error: "User not found" });

        await convex.mutation(api.users.update, { id, isActive: !user.isActive });

        // Critical: Invalidate tokens
        if (user.isActive) { // If currently active, we are disabling
            await convex.mutation(api.users.incrementTokenVersion, { userId: id });
        }

        res.status(200).json({ message: `User ${!user.isActive ? "activated" : "deactivated"} successfully` });
    } catch (err) {
        next(err);
    }
};

module.exports = {
    onboardTeacher,
    onboardStudent,
    createAnnouncement,
    listTeachers,
    listStudents,
    toggleUserActive,
};
