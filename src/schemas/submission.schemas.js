const { z } = require("zod");

const createSubmissionSchema = z.object({
    params: z.object({
        materialId: z.string(),
    }),
    body: z.object({
        comment: z.string().max(1000).optional(),
        // File is validated by Multer before this schema
    }),
});

const gradeSubmissionSchema = z.object({
    params: z.object({
        submissionId: z.string(),
    }),
    body: z.object({
        score: z.number().min(0).max(100),
        remarks: z.string().max(500).optional(),
        state: z.enum(["draft", "final"]).default("final"),
    }),
});

module.exports = {
    createSubmissionSchema,
    gradeSubmissionSchema,
};
