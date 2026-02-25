const { ZodError } = require("zod");
const authSchemas = require("../schemas/auth.schemas");
const timetableSchemas = require("../schemas/timetable.schemas");
const adminSchemas = require("../schemas/admin.schemas");
// const attendanceSchemas = require("../schemas/attendance.schemas"); // Not used by routes yet
// const evaluationSchemas = require("../schemas/evaluation.schemas"); // Not used by routes yet

/**
 * Zod validation middleware
 * Validates request object (body, params, query) against the provided schema.
 */
const validate = (schema) => (req, res, next) => {
    if (!schema) {
        return next();
    }

    try {
        schema.parse({
            body: req.body,
            query: req.query,
            params: req.params,
        });

        next();
    } catch (error) {
        if (error instanceof ZodError) {
            return res.status(400).json({
                error: "Validation failed",
                details: error.errors.map((e) => ({
                    path: e.path.join("."),
                    message: e.message,
                })),
            });
        }
        next(error);
    }
};

module.exports = {
    validate,
    // Auth
    loginSchema: authSchemas.loginSchema,
    registerSchema: authSchemas.registerSchema,
    changePasswordSchema: authSchemas.changePasswordSchema,
    // Timetable
    timetableSchema: timetableSchemas.createSlotSchema,
    rescheduleSlotSchema: timetableSchemas.rescheduleSlotSchema,
    // Announcements
    announcementSchema: adminSchemas.createAnnouncementSchema,
};

