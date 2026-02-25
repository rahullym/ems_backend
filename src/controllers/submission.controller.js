/**
 * Submission Controller — REFACTORED
 *
 * Thin HTTP layer. Business logic moved to submissionService.js.
 */

const convex = require("../config/convex");
const { api } = require("../../convex/_generated/api");
const { paginatedResponse } = require("../middleware/pagination");
const { createSubmission, deleteSubmission } = require("../services/submissionService");

// POST /api/submissions — Student only
const createSubmissionHandler = async (req, res, next) => {
    try {
        if (!req.files || req.files.length === 0) {
            const { createError } = require("../middleware/errorHandler");
            throw createError(400, "At least one file is required for submission");
        }

        const { materialId } = req.body;
        if (!materialId) {
            const { createError } = require("../middleware/errorHandler");
            throw createError(400, "materialId is required");
        }

        const result = await createSubmission({
            materialId,
            studentId: req.user._id,
            files: req.files,
        });

        res.status(201).json({
            message: result.message,
            submission: { ...result.submission, isLate: result.isLate, penaltyPercent: result.penaltyPercent },
        });
    } catch (error) {
        next(error);
    }
};

// GET /api/submissions/assignment/:id — Teacher/Admin
const getSubmissionsByAssignment = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { limit, offset } = req.pagination;

        const result = await convex.query(api.submissions.listByMaterial, {
            materialId: id, limit, offset,
        });

        const studentIds = [...new Set(result.submissions.map((s) => s.studentId))];
        const studentMap = await convex.query(api.users.getByIdsMap, { ids: studentIds });

        const enriched = result.submissions.map((s) => ({
            ...s,
            studentName: studentMap[s.studentId]?.name || "Unknown Student",
        }));

        res.status(200).json(paginatedResponse(enriched, result.total, limit, offset));
    } catch (error) {
        next(error);
    }
};

// GET /api/submissions/student/:id — Teacher/Admin/Self
const getSubmissionsByStudent = async (req, res, next) => {
    try {
        const { id } = req.params;
        const submissions = await convex.query(api.submissions.listByStudent, { studentId: id });
        res.status(200).json({
            message: "Student submissions fetched successfully",
            count: submissions.length,
            submissions,
        });
    } catch (error) {
        next(error);
    }
};

// DELETE /api/submissions/:id
const deleteSubmissionHandler = async (req, res, next) => {
    try {
        await deleteSubmission({ id: req.params.id, requestingUser: req.user });
        res.status(200).json({ message: "Submission deleted successfully" });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    createSubmission: createSubmissionHandler,
    getSubmissionsByAssignment,
    getSubmissionsByStudent,
    deleteSubmission: deleteSubmissionHandler,
};
