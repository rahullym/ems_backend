const convex = require("../config/convex");
const { api } = require("../../convex/_generated/api");
const { paginatedResponse } = require("../middleware/pagination");

// GET /api/subjects (Paginated)
const getAllSubjects = async (req, res, next) => {
    try {
        const { limit, offset } = req.pagination;
        const result = await convex.query(api.subjects.listAll, { limit, offset });
        res.status(200).json(paginatedResponse(result.subjects, result.total, limit, offset));
    } catch (err) {
        next(err);
    }
};

// POST /api/subjects
const createSubject = async (req, res, next) => {
    try {
        const { name, code, description, totalHours } = req.body;
        const id = await convex.mutation(api.subjects.create, {
            name, code,
            description, totalHours: String(totalHours)
        });
        res.status(201).json({ message: "Subject created", id });
    } catch (err) {
        next(err);
    }
};

// GET /api/subjects/:id
const getSubjectById = async (req, res, next) => {
    try {
        const data = await convex.query(api.subjects.getById, { id: req.params.id });
        if (!data) return res.status(404).json({ error: "Subject not found" });
        res.status(200).json(data);
    } catch (err) {
        next(err);
    }
};

// POST /api/subjects/assign
const assignToClass = async (req, res, next) => {
    try {
        const { classId, subjectId } = req.body;
        const classData = await convex.query(api.classes.getById, { id: classId });
        if (!classData) return res.status(404).json({ error: "Class not found" });

        if (!classData.subjectIds.includes(subjectId)) {
            await convex.mutation(api.classes.update, {
                id: classId,
                subjectIds: [...classData.subjectIds, subjectId],
            });
        }
        res.status(200).json({ message: "Subject assigned" });
    } catch (err) {
        next(err);
    }
};

module.exports = { getAllSubjects, createSubject, getSubjectById, assignToClass };
