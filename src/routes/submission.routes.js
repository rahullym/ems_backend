const express = require("express");
const router = express.Router();
const submissionController = require("../controllers/submission.controller");
const { protect, restrictTo } = require("../middleware/auth");
const { upload } = require("../config/s3");
const { paginate } = require("../middleware/pagination");

// Apply protection
router.use(protect);

// Routes
router.post("/", restrictTo("student"), upload.array("files", 5), submissionController.createSubmission);

// P1 FIX #1: Added pagination middleware
router.get("/assignment/:id", restrictTo("teacher", "admin"), paginate, submissionController.getSubmissionsByAssignment);

router.get("/student/:id", restrictTo("teacher", "admin", "student"), submissionController.getSubmissionsByStudent);

// P1 FIX #2: Added DELETE submission endpoint
router.delete("/:id", restrictTo("student", "admin"), submissionController.deleteSubmission);

module.exports = router;
