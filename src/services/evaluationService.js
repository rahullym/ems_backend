const convex = require("../config/convex");
const { api } = require("../../convex/_generated/api");

const evaluateSubmission = async (data) => {
    const { submissionId, score, remarks, teacherId } = data;

    // 1. Check if submission exists
    const submission = await convex.query(api.submissions.getById, { id: submissionId });
    if (!submission) throw new Error("Submission not found");

    // 2. Create Evaluation
    const evaluationId = await convex.mutation(api.evaluations.create, {
        submissionId,
        studentId: submission.studentId,
        score,
        remarks,
        teacherId,
        gradedAt: Date.now(),
    });

    // 3. Mark submission as evaluated
    await convex.mutation(api.submissions.update, {
        id: submissionId,
        status: "graded",
    });

    // 4. (Simulated) Send Notification
    // createNotification({ userId: submission.studentId, type: "grade_posted" });

    return { evaluationId };
};

module.exports = { evaluateSubmission };
