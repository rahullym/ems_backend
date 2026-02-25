/**
 * Subject Service
 *
 * Business logic for subject management and mapping to classes.
 */

const convex = require("../config/convex");
const { api } = require("../../convex/_generated/api");
const { createError } = require("../middleware/errorHandler");
const logger = require("../config/logger");

/**
 * Assign a subject to a class.
 */
const assignSubjectToClass = async (subjectId, classId) => {
    const [subject, classData] = await Promise.all([
        convex.query(api.subjects.getById, { id: subjectId }),
        convex.query(api.classes.getById, { id: classId }),
    ]);

    if (!subject) throw createError(404, "Subject not found");
    if (!classData) throw createError(404, "Class not found");

    if (!classData.subjectIds.includes(subjectId)) {
        await convex.mutation(api.classes.update, {
            id: classId,
            subjectIds: [...classData.subjectIds, subjectId],
        });
    }

    logger.info({ subjectId, classId }, "[SubjectService] Subject assigned to class");
    return await convex.query(api.classes.getById, { id: classId });
};

module.exports = { assignSubjectToClass };
