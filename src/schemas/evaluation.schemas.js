const { z } = require("zod");

const createEvaluationSchema = z.object({
    params: z.object({
        submissionId: z.string(),
    }),
    body: z.object({
        score: z.number().min(0).max(100),
        remarks: z.string().max(500).optional(),
        state: z.enum(["draft", "final"]).default("final"),
    }),
});

const reopenEvaluationSchema = z.object({
    params: z.object({
        id: z.string(),
    }),
    body: z.object({
        reason: z.string().min(5).max(300),
    }),
});

module.exports = {
    createEvaluationSchema,
    reopenEvaluationSchema,
};
