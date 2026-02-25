/**
 * Attendance Service
 * 
 * Only complex reporting logic remains here.
 * Simple marking logic was successfully moved to the controller.
 */
const convex = require("../config/convex");
const { api } = require("../../convex/_generated/api");

const getAttendanceSummary = async (classId, fromDate, toDate) => {
    // 1. Fetch class students
    const students = await convex.query(api.students.listByClassId, { classId });
    if (!students || students.length === 0) return [];

    // 2. Fetch all attendance records for date range
    const records = await convex.query(api.attendance.listByClassIdAndDateRange, {
        classId,
        fromDate,
        toDate,
    });

    const totalSessions = records.length;

    // 3. Compute stats per student
    return students.map((student) => {
        const userId = student.userId;
        const presentCount = records.filter((r) => r.studentsPresent && r.studentsPresent.includes(userId)).length;
        const absentCount = totalSessions - presentCount;
        const percentage = totalSessions > 0 ? ((presentCount / totalSessions) * 100).toFixed(1) : 0;

        return {
            studentId: userId,
            name: student.name,
            totalSessions,
            presentCount,
            absentCount,
            percentage,
        };
    });
};

const getTeachingHours = async (teacherId, fromDate, toDate) => {
    const records = await convex.query(api.timetable.listByTeacherAndDateRange, {
        teacherId,
        fromDate,
        toDate,
    });

    // Group by subject and sum duration
    const stats = {};
    for (const record of records) {
        if (!stats[record.subjectId]) {
            const subject = await convex.query(api.subjects.getById, { id: record.subjectId });
            stats[record.subjectId] = {
                subjectName: subject.name,
                totalHours: 0,
                sessions: 0,
            };
        }

        const duration = (new Date(`1970-01-01T${record.endTime}Z`) - new Date(`1970-01-01T${record.startTime}Z`)) / 3600000;
        stats[record.subjectId].totalHours += duration;
        stats[record.subjectId].sessions += 1;
    }

    return Object.values(stats);
};

module.exports = { getAttendanceSummary, getTeachingHours };
