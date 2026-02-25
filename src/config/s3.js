const { S3Client, GetObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const multer = require("multer");
const multerS3 = require("multer-s3");
const path = require("path");
const { v4: uuidv4 } = require("uuid");

const s3Client = new S3Client({
    region: process.env.AWS_REGION || "us-east-1",
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
});

const ALLOWED_FILE_TYPES = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "image/jpeg",
    "image/png",
    "application/zip",
];

const ALLOWED_EXTENSIONS = [".pdf", ".doc", ".docx", ".ppt", ".pptx", ".jpg", ".jpeg", ".png", ".zip"];

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

const upload = multer({
    storage: multerS3({
        s3: s3Client,
        bucket: process.env.AWS_S3_BUCKET,
        metadata: function (req, file, cb) {
            cb(null, { fieldName: file.fieldname });
        },
        key: function (req, file, cb) {
            const classId = req.body.classId || "uncategorized";
            const subjectId = req.body.subjectId || "uncategorized";
            const ext = path.extname(file.originalname);
            const key = `materials/${classId}/${subjectId}/${uuidv4()}${ext}`;
            cb(null, key);
        },
    }),
    limits: {
        fileSize: MAX_FILE_SIZE,
    },
    fileFilter: function (req, file, cb) {
        const ext = path.extname(file.originalname).toLowerCase();
        if (ALLOWED_FILE_TYPES.includes(file.mimetype) && ALLOWED_EXTENSIONS.includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error(`File type not allowed. Allowed types: ${ALLOWED_EXTENSIONS.join(", ")}`));
        }
    },
});

const getPresignedUrl = async (fileKey) => {
    const command = new GetObjectCommand({
        Bucket: process.env.AWS_S3_BUCKET,
        Key: fileKey,
    });
    const url = await getSignedUrl(s3Client, command, { expiresIn: 900 }); // 15 min
    return url;
};

// Phase 2: Helper for multi-file formatting
const uploadToS3Multiple = async (files) => {
    return files.map((file) => ({
        url: file.location,
        key: file.key,
        size: file.size,
    }));
};

module.exports = {
    s3Client,
    upload,
    getPresignedUrl,
    uploadToS3Multiple
};
