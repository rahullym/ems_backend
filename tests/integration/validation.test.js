require("dotenv").config();
const request = require("supertest");
const app = require("../../src/app");
const { setupTestAdmin } = require("../setup");

describe("Zod Validation Middleware", () => {
    let adminToken;

    beforeAll(async () => {
        const setup = await setupTestAdmin();
        adminToken = setup.token;
    });

    describe("Auth Validation", () => {
        it("should reject login with invalid email", async () => {
            const response = await request(app)
                .post("/api/auth/login")
                .send({ email: "invalid-email", password: "password123" });

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/Invalid email format/i);
        });

        it("should reject login with missing password", async () => {
            const response = await request(app)
                .post("/api/auth/login")
                .send({ email: "test@example.com" });

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/password:/i);
        });

        it("should reject password change with short new password", async () => {
            const response = await request(app)
                .patch("/api/auth/change-password")
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ currentPassword: "OldPassword123!", newPassword: "short" });

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/newPassword: New password must be at least 8 characters/i);
        });
    });

    describe("Admin Onboarding Validation", () => {
        it("should reject teacher onboarding with invalid phone", async () => {
            const response = await request(app)
                .post("/api/admin/onboard/teacher")
                .set("Authorization", `Bearer ${adminToken}`)
                .send({
                    name: "John Doe",
                    email: "john@example.com",
                    phone: "abc-def-ghij"
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/phone: Invalid/i);
        });

        it("should reject student onboarding with missing name", async () => {
            const response = await request(app)
                .post("/api/admin/onboard/student")
                .set("Authorization", `Bearer ${adminToken}`)
                .send({
                    email: "student@example.com"
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/name:/i);
        });
    });

    describe("Timetable Validation", () => {
        it("should reject timetable creation with invalid time format", async () => {
            const response = await request(app)
                .post("/api/timetable")
                .set("Authorization", `Bearer ${adminToken}`)
                .send({
                    classId: "k1...id",
                    subjectId: "k1...id",
                    teacherId: "k1...id",
                    dayOfWeek: 1,
                    startTime: "09:00 AM", // Should be 09:00
                    endTime: "10:00"
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/startTime: Invalid startTime format/i);
        });

        it("should reject timetable creation with invalid dayOfWeek", async () => {
            const response = await request(app)
                .post("/api/timetable")
                .set("Authorization", `Bearer ${adminToken}`)
                .send({
                    classId: "k1...id",
                    subjectId: "k1...id",
                    teacherId: "k1...id",
                    dayOfWeek: 7, // 0-6 allowed
                    startTime: "09:00",
                    endTime: "10:00"
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toMatch(/dayOfWeek:/i);
        });
    });
});
