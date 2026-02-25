const express = require("express");
const router = express.Router();
const { protect, restrictTo } = require("../middleware/auth");
const { validate, loginSchema, changePasswordSchema, registerSchema } = require("../middleware/validate");
const {
    register,
    login,
    refreshToken,
    getMe,
    changePassword,
} = require("../controllers/auth.controller");

// POST /api/auth/register — Admin only
router.post("/register", protect, restrictTo("admin"), validate(registerSchema), register);

// POST /api/auth/login — Public
router.post("/login", validate(loginSchema), login);

// POST /api/auth/refresh — Public
router.post("/refresh", refreshToken);

// GET /api/auth/me — Protected
router.get("/me", protect, getMe);

// PATCH /api/auth/change-password — Protected
router.patch("/change-password", protect, validate(changePasswordSchema), changePassword);

module.exports = router;
