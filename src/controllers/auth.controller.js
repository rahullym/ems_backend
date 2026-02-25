/**
 * Auth Controller — REFACTORED
 *
 * Thin HTTP layer delegating to authService.js.
 */

const bcrypt = require("bcryptjs");
const convex = require("../config/convex");
const { api } = require("../../convex/_generated/api");
const { createError } = require("../middleware/errorHandler");
const authService = require("../services/authService");

// POST /api/auth/register — Admin only
const register = async (req, res, next) => {
    try {
        const { name, email, password, role, phone } = req.body;
        const exists = await convex.query(api.users.getByEmail, { email });
        if (exists) throw createError(409, "Email already registered");

        const hashedPassword = await bcrypt.hash(password, 12);
        const userId = await convex.mutation(api.users.create, {
            name, email, password: hashedPassword, role, phone: phone || undefined,
            isActive: true, createdAt: new Date().toISOString(), createdBy: req.user._id,
        });

        const user = await convex.query(api.users.getById, { id: userId });
        const { password: _, ...safeUser } = user;
        res.status(201).json({ message: "User registered successfully", user: safeUser });
    } catch (error) {
        next(error);
    }
};

// POST /api/auth/login — Public
const login = async (req, res, next) => {
    try {
        const { email, password } = req.body;
        const result = await authService.login(email, password);
        res.status(200).json({ message: "Login successful", ...result });
    } catch (error) {
        next(error);
    }
};

// POST /api/auth/refresh
const refreshToken = async (req, res, next) => {
    try {
        const { refreshToken: token } = req.body;
        if (!token) throw createError(400, "Refresh token required");
        const result = await authService.refresh(token);
        res.status(200).json({ message: "Token refreshed successfully", ...result });
    } catch (error) {
        if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
            return res.status(401).json({ error: "Invalid or expired refresh token" });
        }
        next(error);
    }
};

// GET /api/auth/me — Protected
const getMe = async (req, res, next) => {
    try {
        const user = req.user;
        let profile = null;
        if (user.role === "teacher") profile = await convex.query(api.teachers.getByUserId, { userId: user._id });
        else if (user.role === "student") profile = await convex.query(api.students.getByUserId, { userId: user._id });
        res.status(200).json({ message: "User fetched successfully", user, profile });
    } catch (error) {
        next(error);
    }
};

// PATCH /api/auth/change-password — Protected
const changePassword = async (req, res, next) => {
    try {
        const { currentPassword, newPassword } = req.body;
        await authService.changePassword(req.user._id, currentPassword, newPassword);
        res.status(200).json({ message: "Password changed successfully. Please log in again." });
    } catch (error) {
        next(error);
    }
};

module.exports = { register, login, refreshToken, getMe, changePassword };
