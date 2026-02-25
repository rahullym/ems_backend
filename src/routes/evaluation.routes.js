const express = require("express");
const router = express.Router();
const { protect, restrictTo } = require("../middleware/auth");
const {
    saveEvaluation,
    reopenEvaluation,
    getMyEvaluation,
} = require("../controllers/evaluation.controller");

router.use(protect);

// POST /api/evaluations/:submissionId - Teacher creates/updates evaluation
router.post("/:submissionId", restrictTo("teacher", "admin"), saveEvaluation);

// POST /api/evaluations/:id/reopen - Admin reopens evaluation
router.post("/:id/reopen", restrictTo("admin"), reopenEvaluation);

// GET /api/evaluations/submission/:submissionId - Student views own evaluation
router.get("/submission/:submissionId", restrictTo("student"), getMyEvaluation);

module.exports = router;
