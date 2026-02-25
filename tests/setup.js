/**
 * Global Jest Setup & Mocks
 */

// Mock Redis
jest.mock("ioredis", () => require("ioredis-mock"));

// Mock Rate Limit Redis
jest.mock("rate-limit-redis", () => ({
    default: jest.fn().mockImplementation(() => ({})),
}));

// Mock S3
jest.mock("@aws-sdk/client-s3", () => ({
    S3Client: jest.fn(() => ({
        send: jest.fn().mockResolvedValue({}),
    })),
    PutObjectCommand: jest.fn(),
    DeleteObjectCommand: jest.fn(),
    GetObjectCommand: jest.fn(),
}));

// Mock AWS Lib storage
jest.mock("@aws-sdk/lib-storage", () => ({
    Upload: jest.fn(() => ({
        done: jest.fn().mockResolvedValue({ Location: "http://mock-s3.com/file", Key: "mock-key" }),
    })),
}));

// Mock S3 Request Presigner
jest.mock("@aws-sdk/s3-request-presigner", () => ({
    getSignedUrl: jest.fn().mockResolvedValue("http://mock-s3.com/signed-url"),
}));

// Mock Twilio
jest.mock("twilio", () => jest.fn(() => ({
    messages: {
        create: jest.fn().mockResolvedValue({ sid: "SMtest", status: "queued" }),
    },
})));

// Set environment variables for testing
process.env.NODE_ENV = "test";
process.env.JWT_ACCESS_SECRET = "test-secret";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret";
process.env.CONVEX_URL = "https://mock.convex.cloud";
process.env.AWS_S3_BUCKET = "test-bucket";
process.env.TWILIO_ACCOUNT_SID = "ACtest";
process.env.TWILIO_AUTH_TOKEN = "test";
process.env.TWILIO_WHATSAPP_NUMBER = "+1234567890";
process.env.REDIS_HOST = "localhost";

require("dotenv").config();
const jwt = require("jsonwebtoken");
const convex = require("../src/config/convex");
const { api } = require("../convex/_generated/api");

/**
 * Generate a JWT token for testing
 */
const generateTestToken = (user) => {
    return jwt.sign(
        { id: user._id, email: user.email, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: "1h" }
    );
};

/**
 * Setup a test environment by ensuring an admin exists and returning their token
 */
const setupTestAdmin = async () => {
    const adminEmail = process.env.ADMIN_EMAIL || "admin@school.com";
    let admin = await convex.query(api.users.getByEmail, { email: adminEmail });

    if (!admin) {
        try {
            const adminId = await convex.mutation(api.users.create, {
                name: "Test Admin",
                email: adminEmail,
                password: "hashed_password",
                role: "admin",
                isActive: true,
                createdAt: new Date().toISOString()
            });
            admin = await convex.query(api.users.getById, { id: adminId });
        } catch (error) {
            // If creation failed because it was created in the meantime by another parallel test
            admin = await convex.query(api.users.getByEmail, { email: adminEmail });
        }
    }

    return {
        admin,
        token: generateTestToken(admin)
    };
};

/**
 * Helper to create a test teacher and return profile + token
 */
const setupTestTeacher = async (assignedClassIds = []) => {
    const uniqueId = Date.now() + Math.floor(Math.random() * 1000);
    const email = `teacher.${uniqueId}@test.com`;

    const adminSetup = await setupTestAdmin();

    // We use the new atomic mutation for Bug #3 verification
    const { userId, profileId } = await convex.mutation(api.users.createUserWithTeacherProfile, {
        name: "Test Teacher",
        email: email,
        password: "hashed_password",
        createdBy: adminSetup.admin._id,
        employeeId: `TCH-TEST-${uniqueId}`,
        joiningDate: new Date().toISOString().split("T")[0]
    });

    if (assignedClassIds.length > 0) {
        await convex.mutation(api.teachers.update, {
            id: profileId,
            classIds: assignedClassIds
        });
    }

    const user = await convex.query(api.users.getById, { id: userId });
    return {
        user,
        profileId,
        token: generateTestToken(user)
    };
};

module.exports = {
    generateTestToken,
    setupTestAdmin,
    setupTestTeacher
};
