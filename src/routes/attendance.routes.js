const express = require("express");
const router = express.Router();
const { protect, restrictTo } = require("../middleware/auth");
const { paginate } = require("../middleware/pagination");
const { upload } = require("../config/s3");
const {
    markAttendance,
    getAttendanceByClass,
    getAttendanceByStudent,
    getAttendanceSummary,
    getTeachingHours,
    uploadMaterial,
    getMaterialsByClass,
    downloadMaterial,
    deleteMaterial,
} = require("../controllers/attendance.controller");

const { cacheResponse } = require("../middleware/cacheMiddleware");

// ============ ATTENDANCE ============

// POST /mark — Teacher only
router.post("/mark", protect, restrictTo("teacher"), markAttendance);

// GET /class/:classId — Admin + Teacher (P1 FIX #1: Pagination)
router.get("/class/:classId", protect, restrictTo("admin", "teacher"), paginate, cacheResponse(300), getAttendanceByClass);

// GET /student/:studentId — Admin + Teacher + Student (own)
router.get("/student/:studentId", protect, restrictTo("admin", "teacher", "student"), getAttendanceByStudent);

// GET /summary/:classId — Admin + Teacher
router.get("/summary/:classId", protect, restrictTo("admin", "teacher"), cacheResponse(300), getAttendanceSummary);

// GET /teaching-hours/:teacherId — Admin + Teacher (own)
router.get("/teaching-hours/:teacherId", protect, restrictTo("admin", "teacher"), getTeachingHours);

// ============ MATERIALS ============

// POST /materials/upload — Teacher only
router.post("/materials/upload", protect, restrictTo("teacher"), upload.single("file"), uploadMaterial);

// GET /materials/class/:classId — All roles (scoped) (P1 FIX #1: Pagination)
router.get("/materials/class/:classId", protect, restrictTo("admin", "teacher", "student"), paginate, cacheResponse(300), getMaterialsByClass);

// GET /materials/:id/download — All roles
router.get("/materials/:id/download", protect, restrictTo("admin", "teacher", "student"), downloadMaterial);

// DELETE /materials/:id — Teacher (own) + Admin
router.delete("/materials/:id", protect, restrictTo("admin", "teacher"), deleteMaterial);

module.exports = router;
