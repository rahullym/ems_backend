const express = require("express");
const router = express.Router();
const { protect, restrictTo } = require("../middleware/auth");
const {
    createSlot,
    getTimetableByClass,
    getTimetableByDate,
    getTimetableByTeacher,
    updateSlot,
    updateMeetLink,
    rescheduleSlot,
    cancelSlot,
    deleteSlot,
} = require("../controllers/timetable.controller");

const { validate, timetableSchema } = require("../middleware/validate");

const { cacheResponse } = require("../middleware/cacheMiddleware");

// POST / — Admin only
// FEATURE #2: Body now accepts isRecurring + specificDate (or dayOfWeek for recurring)
router.post("/", protect, restrictTo("admin"), validate(timetableSchema), createSlot);

// GET /class/:classId — Admin + Teacher + Student
router.get("/class/:classId", protect, restrictTo("admin", "teacher", "student"), cacheResponse(300), getTimetableByClass);

// GET /date/:date — Admin + Teacher + Student (FEATURE #2: date-based view)
router.get("/date/:date", protect, restrictTo("admin", "teacher", "student"), cacheResponse(300), getTimetableByDate);

// GET /teacher/:teacherId — Admin + Teacher
router.get("/teacher/:teacherId", protect, restrictTo("admin", "teacher"), cacheResponse(300), getTimetableByTeacher);

// PATCH /:id — Admin only (general update)
router.patch("/:id", protect, restrictTo("admin"), updateSlot);

// PATCH /:id/meet-link — Teacher only
router.patch("/:id/meet-link", protect, restrictTo("teacher"), updateMeetLink);

// POST /:id/reschedule — Admin + Teacher (FEATURE #3)
router.post("/:id/reschedule", protect, restrictTo("admin", "teacher"), rescheduleSlot);

// POST /:id/cancel — Admin + Teacher (FEATURE #3)
router.post("/:id/cancel", protect, restrictTo("admin", "teacher"), cancelSlot);

// DELETE /:id — Admin only
router.delete("/:id", protect, restrictTo("admin"), deleteSlot);

module.exports = router;
