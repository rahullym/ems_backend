const express = require("express");
const router = express.Router();
const notificationController = require("../controllers/notification.controller");
const { protect } = require("../middleware/auth");
const { paginate } = require("../middleware/pagination");

// Apply protection
router.use(protect);

// Routes
// P1 FIX #1: Added pagination middleware
router.get("/", paginate, notificationController.getNotifications);
router.get("/unread/count", notificationController.getUnreadCount);

router.patch("/:id/read", notificationController.markAsRead);
router.patch("/read-all", notificationController.markAllAsRead);

module.exports = router;
