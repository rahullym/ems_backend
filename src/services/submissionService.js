/**
 * Submission Service
 *
 * Owns late-submission enforcement, file cleanup, and submission business rules.
 */

const { S3Client, DeleteObjectCommand } = require("@aws-sdk/client-s3");
const convex = require("../config/convex");
const { api } = require("../../convex/_generated/api");
const { createError } = require("../middleware/errorHandler");
const logger = require("../config/logger");

/** Lazily build the S3 client once — avoids constructing it on every request */
let _s3Client = null;
const getS3Client = () => {
    if (!_s3Client) {
        _s3Client = new S3Client({
            region: process.env.AWS_REGION || "us-east-1",
            credentials: {
                accessKeyId: process.env.AWS_ACCESS_KEY_ID,
                secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
            },
        });
    }
    return _s3Client;
};

/**
 * Create a new submission with late-policy enforcement.
 *
 * @param {{ materialId: string, studentId: string, files: Array<{location,key,originalname,size}> }}
 * @returns {{ submissionId: string, submission: object, isLate: boolean, penaltyPercent: number, message: string }}
 */
const createSubmission = async ({ materialId, studentId, files }) => {
    const material = await convex.query(api.attendance.getMaterialById, { id: materialId });
    if (!material) throw createError(404, "Material not found");

    // Feature #4: Late policy
    const isLate = material.dueDate ? Date.now() > new Date(material.dueDate).getTime() : false;
    if (isLate && material.allowLateSubmission === false) {
        throw createError(
            403,
            `Late submissions are not allowed for this ${material.type}. Due date was ${material.dueDate}.`
        );
    }
    const penaltyPercent = isLate && material.latePenaltyPercent > 0
        ? Math.min(100, material.latePenaltyPercent)
        : 0;

    const studentProfile = await convex.query(api.students.getByUserId, { userId: studentId });
    if (!studentProfile) throw createError(404, "Student profile not found");

    const fileData = files.map((f) => ({ url: f.location, key: f.key, name: f.originalname, size: f.size }));

    const submissionId = await convex.mutation(api.submissions.create, {
        materialId,
        studentId,
        classId: studentProfile.classId,
        subjectId: material.subjectId,
        fileUrls: fileData.map((f) => f.url),
        fileKeys: fileData.map((f) => f.key),
        isLate,
        penaltyPercent,
    });

    const submission = await convex.query(api.submissions.getById, { id: submissionId });

    let message = "Assignment submitted successfully";
    if (isLate) {
        message = penaltyPercent > 0
            ? `Assignment submitted late (${penaltyPercent}% grade penalty applies)`
            : "Assignment submitted late (no penalty configured)";
    }

    logger.info({ submissionId, studentId, materialId, isLate, penaltyPercent }, "[SubmissionService] Submission created");
    return { submissionId, submission, isLate, penaltyPercent, message };
};

/**
 * Delete a submission and clean up S3 files.
 * Only the owner (student) or an admin may delete.
 */
const deleteSubmission = async ({ id, requestingUser }) => {
    const submission = await convex.query(api.submissions.getById, { id });
    if (!submission) throw createError(404, "Submission not found");

    if (requestingUser.role === "student" && submission.studentId !== requestingUser._id) {
        throw createError(403, "You can only delete your own submissions");
    }

    // S3 cleanup — continue DB deletion even if S3 fails
    if (submission.fileKeys?.length > 0) {
        const s3 = getS3Client();
        for (const key of submission.fileKeys) {
            try {
                await s3.send(new DeleteObjectCommand({ Bucket: process.env.AWS_S3_BUCKET, Key: key }));
                logger.info({ key }, "[SubmissionService] S3 file deleted");
            } catch (s3Err) {
                logger.warn({ key, err: s3Err.message }, "[SubmissionService] S3 deletion failed (non-fatal)");
            }
        }
    }

    await convex.mutation(api.submissions.remove, { id });
    logger.info({ submissionId: id }, "[SubmissionService] Submission deleted");
};

module.exports = { createSubmission, deleteSubmission };
