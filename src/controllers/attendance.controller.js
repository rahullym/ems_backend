const convex = require("../config/convex");
const { api } = require("../../convex/_generated/api");
const { getAttendanceSummary: getSummary, getTeachingHours: getHours } = require("../services/attendanceService");
const { getPresignedUrl } = require("../config/s3");

// POST /api/attendance/mark
const markAttendance = async (req, res, next) => {
    try {
        const { timetableSlotId, classId, subjectId, date, sessionStart, sessionEnd, studentsPresent, studentsAbsent, notes } = req.body;

        const totalStudents = studentsPresent.length + studentsAbsent.length;

        const recordId = await convex.mutation(api.attendance.create, {
            timetableSlotId,
            classId,
            subjectId,
            teacherId: req.user._id,
            date,
            sessionStart,
            sessionEnd,
            studentsPresent,
            studentsAbsent,
            totalStudents,
            markedBy: req.user._id,
            notes
        });

        res.status(201).json({ message: "Attendance marked", recordId });
    } catch (err) {
        next(err);
    }
};

const getAttendanceByClass = async (req, res, next) => {
    try {
        const { classId } = req.params;
        const { fromDate, toDate, limit, offset } = req.query;
        const data = await convex.query(api.attendance.listByClassIdAndDateRange, {
            classId,
            fromDate,
            toDate,
            limit: Number(limit) || 50,
            offset: Number(offset) || 0
        });
        res.status(200).json(data);
    } catch (err) {
        next(err);
    }
};

const getAttendanceByStudent = async (req, res, next) => {
    try {
        const { studentId } = req.params;
        const { fromDate, toDate, limit, offset } = req.query;
        const data = await convex.query(api.attendance.listByStudentIdAndDateRange, {
            studentId,
            fromDate,
            toDate,
            limit: Number(limit) || 50,
            offset: Number(offset) || 0
        });
        res.status(200).json(data);
    } catch (err) {
        next(err);
    }
};

const getAttendanceSummary = async (req, res, next) => {
    try {
        const { classId } = req.params;
        const { fromDate, toDate } = req.query;
        const data = await getSummary(classId, fromDate, toDate);
        res.status(200).json(data);
    } catch (err) {
        next(err);
    }
};

const getTeachingHours = async (req, res, next) => {
    try {
        const { teacherId } = req.params;
        const { fromDate, toDate } = req.query;
        const data = await getHours(teacherId, fromDate, toDate);
        res.status(200).json(data);
    } catch (err) {
        next(err);
    }
};

// ============ MATERIALS ============

const uploadMaterial = async (req, res, next) => {
    try {
        const { title, description, classId, subjectId, type, dueDate, totalMarks, allowLateSubmission, latePenaltyPercent } = req.body;

        if (!req.file) return res.status(400).json({ error: "No file uploaded" });

        const materialId = await convex.mutation(api.attendance.createMaterial, {
            title,
            description,
            classId,
            subjectId,
            fileUrl: req.file.location,
            fileKey: req.file.key,
            fileType: req.file.mimetype,
            fileSize: req.file.size,
            uploadedBy: req.user._id,
            type,
            dueDate,
            totalMarks: Number(totalMarks),
            allowLateSubmission: allowLateSubmission === 'true',
            latePenaltyPercent: Number(latePenaltyPercent)
        });

        res.status(201).json({ message: "Material uploaded", materialId });
    } catch (err) {
        next(err);
    }
};

const getMaterialsByClass = async (req, res, next) => {
    try {
        const { classId } = req.params;
        const { subjectId, limit, offset } = req.query;
        const data = await convex.query(api.attendance.listMaterialsByClass, {
            classId,
            subjectId,
            limit: Number(limit) || 50,
            offset: Number(offset) || 0
        });
        res.status(200).json(data);
    } catch (err) {
        next(err);
    }
};

const downloadMaterial = async (req, res, next) => {
    try {
        const { id } = req.params;
        const material = await convex.query(api.attendance.getMaterialById, { id });
        if (!material) return res.status(404).json({ error: "Material not found" });

        const downloadUrl = await getPresignedUrl(material.fileKey);
        res.status(200).json({ downloadUrl });
    } catch (err) {
        next(err);
    }
};

const deleteMaterial = async (req, res, next) => {
    try {
        const { id } = req.params;
        const material = await convex.query(api.attendance.getMaterialById, { id });
        if (!material) return res.status(404).json({ error: "Material not found" });

        // Phase 2: Add S3 cleanup here if needed
        await convex.mutation(api.attendance.deleteMaterial, { id });
        res.status(200).json({ message: "Material deleted" });
    } catch (err) {
        next(err);
    }
};

module.exports = {
    markAttendance,
    getAttendanceByClass,
    getAttendanceByStudent,
    getAttendanceSummary,
    getTeachingHours,
    uploadMaterial,
    getMaterialsByClass,
    downloadMaterial,
    deleteMaterial
};

