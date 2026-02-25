const { verifyAccessToken } = require("../config/jwt");
const convex = require("../config/convex");
const { api } = require("../../convex/_generated/api");

const protect = async (req, res, next) => {
    try {
        let token;

        if (req.headers.authorization && req.headers.authorization.startsWith("Bearer")) {
            token = req.headers.authorization.split(" ")[1];
        }

        if (!token) {
            return res.status(401).json({ error: "Not authorized, no token provided" });
        }

        const decoded = verifyAccessToken(token);
        const user = await convex.query(api.users.getById, { id: decoded.id });

        if (!user) {
            return res.status(401).json({ error: "User not found" });
        }

        if (!user.isActive) {
            return res.status(403).json({ error: "Account has been deactivated" });
        }

        // P0 FIX #3: Verify token version — if incremented (e.g., on deactivation
        // or forced logout), all previously issued tokens become invalid
        const currentTokenVersion = user.tokenVersion || 0;
        const tokenVersion = decoded.tokenVersion !== undefined ? decoded.tokenVersion : 0;

        if (tokenVersion !== currentTokenVersion) {
            return res.status(401).json({ error: "Token revoked. Please log in again." });
        }

        const { password: _, ...safeUser } = user;
        req.user = safeUser;
        next();
    } catch (error) {
        if (error.name === "JsonWebTokenError") {
            return res.status(401).json({ error: "Invalid token" });
        }
        if (error.name === "TokenExpiredError") {
            return res.status(401).json({ error: "Token expired" });
        }
        return res.status(401).json({ error: "Not authorized" });
    }
};

const restrictTo = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({ error: `Access denied. Required role(s): ${roles.join(", ")}` });
        }
        next();
    };
};

module.exports = { protect, restrictTo };
