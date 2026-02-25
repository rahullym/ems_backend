const { z } = require("zod");

const markAttendanceSchema = z.object({
    body: z.object({
        classId: z.string(),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        studentsPresent: z.array(z.string()), // userIds
    }),
});

const getSummarySchema = z.object({
    params: z.object({
        classId: z.string(),
    }),
    query: z.object({
        startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    }),
});

module.exports = {
    markAttendanceSchema,
    getSummarySchema,
};
