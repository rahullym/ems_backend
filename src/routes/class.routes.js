const express = require("express");
const router = express.Router();
const classController = require("../controllers/class.controller");
const { protect, restrictTo } = require("../middleware/auth");
const { paginate } = require("../middleware/pagination");

// Apply protection
router.use(protect);

// Routes
// P1 FIX #1: Added pagination middleware
router.get("/", paginate, classController.getAllClasses);
router.get("/:id", classController.getClassById);

router.post("/", restrictTo("admin"), classController.createClass);
router.patch("/:id", restrictTo("admin"), classController.updateClass);
router.delete("/:id", restrictTo("admin"), classController.deleteClass);

module.exports = router;
