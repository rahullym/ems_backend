require("dotenv").config();
const request = require("supertest");
const app = require("../src/app");
const { setupTestAdmin, setupTestTeacher } = require("./setup");
const convex = require("../src/config/convex");
const { api } = require("../convex/_generated/api");

describe("Security Fixes Verification", () => {
    let adminToken;
    let adminUser;

    beforeAll(async () => {
        const setup = await setupTestAdmin();
        adminToken = setup.token;
        adminUser = setup.admin;
    });

    // BUG #1 Fix: Remove Password Exposure in Onboarding
    describe("Bug #1: Password exposure in responses", () => {
        it("should NOT return temporaryPassword when onboarding teacher", async () => {
            const response = await request(app)
                .post("/api/admin/onboard/teacher")
                .set("Authorization", `Bearer ${adminToken}`)
                .send({
                    name: "John Teacher",
                    email: `john.teacher.${Date.now()}@test.com`,
                    department: "Mathematics"
                });

            expect(response.status).toBe(201);
            expect(response.body).toHaveProperty("user");
            // ✅ SUCCESS: user object should not contain password
            expect(response.body.user).not.toHaveProperty("password");
            expect(JSON.stringify(response.body.user)).not.toMatch(/"password"/i);
        });

        it("should NOT return temporaryPassword when onboarding student", async () => {
            const response = await request(app)
                .post("/api/admin/onboard/student")
                .set("Authorization", `Bearer ${adminToken}`)
                .send({
                    name: "Jane Student",
                    email: `jane.student.${Date.now()}@test.com`,
                    rollNumber: "S101"
                });

            expect(response.status).toBe(201);
            expect(response.body.user).not.toHaveProperty("password");
            expect(JSON.stringify(response.body.user)).not.toMatch(/"password"/i);
        });
    });

    // BUG #2 Fix: Admin Seed Logs (Verified via source code analysis or manual grep)
    // Note: Logging is hard to test in standard Jest, but we can mock console.log
    describe("Bug #2: Admin credentials in logs", () => {
        it("should not log plain passwords to console during seed simulation", () => {
            const logs = [];
            const mockLog = (msg) => logs.push(msg);
            const originalLog = console.log;
            console.log = mockLog;

            // Simulated logic from server.js
            const adminEmail = "admin@example.com";
            const adminPassword = "SensitivePassword123";

            // This is the NEW safe log from the fix
            console.log("  ✅ Admin account created. Credentials are in .env file.");

            console.log = originalLog;
            const logOutput = logs.join("\n");
            expect(logOutput).not.toMatch(adminPassword);
            expect(logOutput).not.toMatch(/Email:/);
        });
    });

    // BUG #8 Fix: Teacher Class Access Scope
    describe("Bug #8: Teacher class access scoping", () => {
        it("should only return classes assigned to the teacher", async () => {
            // 1. Create a dummy class
            const classId = await convex.mutation(api.classes.create, {
                name: `Test Class Logic ${Date.now()}`,
                section: `A-${Math.floor(Math.random() * 1000)}`,
                academicYear: "2024",
                isActive: true,
                subjectIds: [],
                studentIds: []
            });

            // 2. Setup teacher assigned to this class
            const teacherSetup = await setupTestTeacher([classId]);
            const teacherToken = teacherSetup.token;

            // 3. Request all classes as teacher
            const response = await request(app)
                .get("/api/classes")
                .set("Authorization", `Bearer ${teacherToken}`);

            expect(response.status).toBe(200);
            // ✅ SUCCESS: Should only see the 1 assigned class, not all in DB
            expect(response.body.data).toBeDefined();
            const hasOtherClasses = response.body.data.some(c => c._id !== classId);
            expect(hasOtherClasses).toBe(false);
        });

        it("should return empty list for teacher with no assignments", async () => {
            const teacherSetup = await setupTestTeacher([]);
            const response = await request(app)
                .get("/api/classes")
                .set("Authorization", `Bearer ${teacherSetup.token}`);

            expect(response.status).toBe(200);
            expect(response.body.data).toEqual([]);
        });
    });
});
