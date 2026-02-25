const express = require("express");
const router = express.Router();
const { protect, restrictTo } = require("../middleware/auth");
const { paginate } = require("../middleware/pagination");
const { validate } = require("../middleware/validate");
const adminController = require("../controllers/admin.controller");

// Schema imports
const {
    createAnnouncementSchema,
    onboardTeacherSchema,
    onboardStudentSchema,
    toggleUserSchema,
} = require("../schemas/admin.schemas");

// Routes
router.post(
    "/announcements",
    protect,
    restrictTo("admin", "teacher"), // Teachers can also announce
    validate(createAnnouncementSchema),
    adminController.createAnnouncement
);

router.post(
    "/onboard/teacher",
    protect,
    restrictTo("admin"),
    validate(onboardTeacherSchema),
    adminController.onboardTeacher
);

router.post(
    "/onboard/student",
    protect,
    restrictTo("admin"),
    validate(onboardStudentSchema),
    adminController.onboardStudent
);

router.get("/teachers", protect, restrictTo("admin"), paginate, adminController.listTeachers);
router.get("/students", protect, restrictTo("admin"), paginate, adminController.listStudents);

router.patch(
    "/users/:id/toggle",
    protect,
    restrictTo("admin"),
    validate(toggleUserSchema),
    adminController.toggleUserActive
);

module.exports = router;
