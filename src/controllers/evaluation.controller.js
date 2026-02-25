const convex = require("../config/convex");
const { api } = require("../../convex/_generated/api");
const { evaluateSubmission } = require("../services/evaluationService");

// POST /api/submissions/:submissionId/evaluate
const saveEvaluation = async (req, res, next) => {
    try {
        const { submissionId } = req.params;
        const { annotations, score, remarks, state } = req.body;

        // Check if evaluation already exists
        const existing = await convex.query(api.evaluations.getBySubmissionId, { submissionId });

        if (existing) {
            await convex.mutation(api.evaluations.update, {
                id: existing._id,
                annotations,
                score,
                remarks,
                state,
                userId: req.user._id
            });
            return res.status(200).json({ evaluationId: existing._id, message: "Evaluation updated" });
        } else {
            // Need to get submission to get studentId, classId, etc.
            const submission = await convex.query(api.submissions.getById, { id: submissionId });
            if (!submission) return res.status(404).json({ error: "Submission not found" });

            const evaluationId = await convex.mutation(api.evaluations.create, {
                submissionId,
                studentId: submission.studentId,
                materialId: submission.materialId,
                classId: submission.classId,
                subjectId: submission.subjectId,
                teacherId: req.user._id,
                annotations,
                score,
                remarks,
                state
            });
            return res.status(201).json({ evaluationId, message: "Evaluation created" });
        }
    } catch (err) {
        next(err);
    }
};

const reopenEvaluation = async (req, res, next) => {
    try {
        const { id } = req.params;
        await convex.mutation(api.evaluations.reopen, { id, reopenedBy: req.user._id });
        res.status(200).json({ message: "Evaluation reopened" });
    } catch (err) {
        next(err);
    }
};

const getMyEvaluation = async (req, res, next) => {
    try {
        const { submissionId } = req.params;
        const evaluation = await convex.query(api.evaluations.getBySubmissionId, { submissionId });
        if (!evaluation) return res.status(404).json({ error: "Evaluation not found" });
        res.status(200).json(evaluation);
    } catch (err) {
        next(err);
    }
};

const getStudentEvaluations = async (req, res, next) => {
    try {
        const { studentId } = req.params;
        if (req.user.role === "student" && req.user._id !== studentId) {
            return res.status(403).json({ error: "Access denied" });
        }
        const data = await convex.query(api.evaluations.listByStudent, { studentId });
        res.status(200).json(data);
    } catch (err) {
        next(err);
    }
};

module.exports = { saveEvaluation, reopenEvaluation, getMyEvaluation, getStudentEvaluations };

