const express = require("express");
const router = express.Router();
const { protect, restrictTo } = require("../middleware/auth");
const { paginate } = require("../middleware/pagination");
const {
    createSubject,
    getAllSubjects,
    getSubjectById,
    assignToClass,
} = require("../controllers/subject.controller");

// POST / — Admin only
router.post("/", protect, restrictTo("admin"), createSubject);

// GET / — All roles (P1 FIX #1: Added pagination middleware)
router.get("/", protect, paginate, getAllSubjects);

// GET /:id — All roles
router.get("/:id", protect, getSubjectById);

// POST /assign — Admin only
router.post("/assign", protect, restrictTo("admin"), assignToClass);

module.exports = router;
