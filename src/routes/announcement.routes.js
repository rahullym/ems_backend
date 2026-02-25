const express = require("express");
const router = express.Router();
const announcementController = require("../controllers/announcement.controller");
const { protect, restrictTo } = require("../middleware/auth");
const { paginate } = require("../middleware/pagination");

// Apply protection
router.use(protect);

// Routes
// P1 FIX #1: Added pagination middleware
router.get("/", paginate, announcementController.getAnnouncements);

const { validate, announcementSchema } = require("../middleware/validate");

router.post("/", restrictTo("admin", "teacher"), validate(announcementSchema), announcementController.createAnnouncement);
router.delete("/:id", restrictTo("admin"), announcementController.deleteAnnouncement);

module.exports = router;
