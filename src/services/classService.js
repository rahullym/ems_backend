/**
 * Class Service
 *
 * Business logic for class management, teacher assignment, and subject mapping.
 */

const convex = require("../config/convex");
const { api } = require("../../convex/_generated/api");
const { createError } = require("../middleware/errorHandler");
const logger = require("../config/logger");

/**
 * Fetch a class with enriched teacher and subject data.
 */
const getEnrichedClassById = async (id) => {
    const classData = await convex.query(api.classes.getById, { id });
    if (!classData) throw createError(404, "Class not found");

    const [teacher, subjects] = await Promise.all([
        classData.classTeacherId
            ? convex.query(api.users.getById, { id: classData.classTeacherId })
            : Promise.resolve(null),
        classData.subjectIds.length > 0
            ? convex.query(api.subjects.getByIdsMap, { ids: classData.subjectIds })
            : Promise.resolve({}),
    ]);

    const safeTeacher = teacher ? { _id: teacher._id, name: teacher.name, email: teacher.email } : null;
    const enrichedSubjects = classData.subjectIds.map(sid => subjects[sid]).filter(Boolean);

    return { class: classData, classTeacher: safeTeacher, subjects: enrichedSubjects };
};

/**
 * Assign a teacher to a class and update the teacher's profile.
 */
const assignTeacherToClass = async (classId, teacherId) => {
    const [classData, teacher] = await Promise.all([
        convex.query(api.classes.getById, { id: classId }),
        convex.query(api.users.getById, { id: teacherId }),
    ]);

    if (!classData) throw createError(404, "Class not found");
    if (!teacher || teacher.role !== "teacher") throw createError(404, "Teacher not found");

    const updatedClass = await convex.mutation(api.classes.update, { id: classId, classTeacherId: teacherId });

    // Update teacher profile atomically
    const profile = await convex.query(api.teachers.getByUserId, { userId: teacherId });
    if (profile && !profile.classIds.includes(classId)) {
        await convex.mutation(api.teachers.update, {
            id: profile._id,
            classIds: [...profile.classIds, classId],
        });
    }

    logger.info({ classId, teacherId }, "[ClassService] Teacher assigned to class");
    return updatedClass;
};

module.exports = { getEnrichedClassById, assignTeacherToClass };
