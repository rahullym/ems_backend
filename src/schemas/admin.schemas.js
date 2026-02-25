const { z } = require("zod");

const createAnnouncementSchema = z.object({
    body: z.object({
        title: z.string().min(2).max(100),
        message: z.string().min(5).max(1000),
        targetRole: z.enum(["student", "teacher", "all"]).optional(),
        targetClassId: z.string().optional(),
    }).refine(
        (data) => data.targetClassId || data.targetRole,
        { message: "Either targetClassId or targetRole must be specified" }
    ),
});

const onboardTeacherSchema = z.object({
    body: z.object({
        name: z.string().min(2).max(100),
        email: z.string().email(),
        phone: z.string().regex(/^\d{10}$/).optional(),
        department: z.string().max(50).optional(),
        qualification: z.string().max(100).optional(),
    }),
});

const onboardStudentSchema = z.object({
    body: z.object({
        name: z.string().min(2).max(100),
        email: z.string().email(),
        phone: z.string().regex(/^\d{10}$/).optional(),
        classId: z.string(),
        rollNumber: z.string().min(1).max(10),
        parentName: z.string().max(100).optional(),
        parentPhone: z.string().regex(/^\d{10}$/).optional(),
        dateOfBirth: z.string().optional(),
    }),
});

const toggleUserSchema = z.object({
    params: z.object({
        id: z.string(),
    }),
});

module.exports = {
    createAnnouncementSchema,
    onboardTeacherSchema,
    onboardStudentSchema,
    toggleUserSchema,
};
