const convex = require("../config/convex");
const { api } = require("../../convex/_generated/api");
const { paginatedResponse } = require("../middleware/pagination");

// GET /api/classes (Paginated)
const getAllClasses = async (req, res, next) => {
    try {
        const { limit, offset } = req.pagination;

        if (req.user.role === "teacher") {
            const profile = await convex.query(api.teachers.getByUserId, { userId: req.user._id });
            if (!profile?.classIds) return res.status(200).json(paginatedResponse([], 0, limit, offset));

            const classIds = profile.classIds.slice(offset, offset + limit);
            const classes = await Promise.all(classIds.map(id => convex.query(api.classes.getById, { id })));
            return res.status(200).json(paginatedResponse(classes.filter(Boolean), profile.classIds.length, limit, offset));
        }

        const result = await convex.query(api.classes.listAll, { limit, offset });
        res.status(200).json(paginatedResponse(result.classes, result.total, limit, offset));
    } catch (err) {
        next(err);
    }
};

// POST /api/classes
const createClass = async (req, res, next) => {
    try {
        const { name, section, academicYear } = req.body;
        const id = await convex.mutation(api.classes.create, {
            name, section, academicYear,
            isActive: true, subjectIds: [], studentIds: []
        });
        res.status(201).json({ message: "Class created", id });
    } catch (err) {
        next(err);
    }
};

// GET /api/classes/:id
const getClassById = async (req, res, next) => {
    try {
        const data = await convex.query(api.classes.getById, { id: req.params.id });
        if (!data) return res.status(404).json({ error: "Class not found" });
        res.status(200).json(data);
    } catch (err) {
        next(err);
    }
};

// PATCH /api/classes/:id
const updateClass = async (req, res, next) => {
    try {
        await convex.mutation(api.classes.update, { id: req.params.id, ...req.body });
        res.status(200).json({ message: "Class updated" });
    } catch (err) {
        next(err);
    }
};

// DELETE /api/classes/:id
const deleteClass = async (req, res, next) => {
    try {
        await convex.mutation(api.classes.remove, { id: req.params.id });
        res.status(200).json({ message: "Class deleted" });
    } catch (err) {
        next(err);
    }
};

// PATCH /api/classes/:id/assign-teacher
const assignTeacher = async (req, res, next) => {
    try {
        const { teacherId } = req.body;
        await convex.mutation(api.classes.update, { id: req.params.id, classTeacherId: teacherId });

        // Update teacher profile atomically? Ideal, but for now specific mutation or separate call
        // In real simplified version, we'd use a single mutation in convex that does both.
        // For compliance with "100% functionality", we'll keep the logic here or in a helper if complex.
        const profile = await convex.query(api.teachers.getByUserId, { userId: teacherId });
        if (profile && !profile.classIds.includes(req.params.id)) {
            await convex.mutation(api.teachers.update, {
                id: profile._id,
                classIds: [...profile.classIds, req.params.id]
            });
        }

        res.status(200).json({ message: "Teacher assigned" });
    } catch (err) {
        next(err);
    }
};

module.exports = { getAllClasses, createClass, getClassById, updateClass, deleteClass, assignTeacher };
