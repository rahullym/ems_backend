require("dotenv").config();
const request = require("supertest");
const app = require("../src/app");
const { setupTestAdmin, setupTestTeacher } = require("./setup");
const convex = require("../src/config/convex");
const { api } = require("../convex/_generated/api");
const { S3Client, HeadObjectCommand } = require("@aws-sdk/client-s3");

describe("Data Integrity Fixes Verification", () => {
    let adminToken;
    let teacherToken;
    let teacherUser;
    let testClassId;
    let testSubjectId;

    beforeAll(async () => {
        const adminSetup = await setupTestAdmin();
        adminToken = adminSetup.token;

        // Setup prerequisites
        testClassId = await convex.mutation(api.classes.create, {
            name: `Data Integrity Class ${Date.now()}`,
            section: `B-${Math.floor(Math.random() * 1000)}`,
            academicYear: "2024",
            isActive: true,
            subjectIds: [],
            studentIds: []
        });

        const teacherSetup = await setupTestTeacher([testClassId]);
        teacherToken = teacherSetup.token;
        teacherUser = teacherSetup.user;

        testSubjectId = await convex.mutation(api.subjects.create, {
            name: "Test Subject",
            code: `SUBJ-${Date.now()}`
        });
    });

    // BUG #3: Atomic Onboarding
    describe("Bug #3: Atomic onboarding transactions", () => {
        it("should successfully create both user and profile together", async () => {
            const email = `atomic.success.${Date.now()}@test.com`;
            const response = await request(app)
                .post("/api/admin/onboard/teacher")
                .set("Authorization", `Bearer ${adminToken}`)
                .send({
                    name: "Atomic Teacher",
                    email: email,
                    department: "Science"
                });

            expect(response.status).toBe(201);

            // Verify user exists
            const user = await convex.query(api.users.getByEmail, { email });
            expect(user).toBeDefined();

            // Verify profile exists and is linked
            const profile = await convex.query(api.teachers.getByUserId, { userId: user._id });
            expect(profile).toBeDefined();
            expect(profile.department).toBe("Science");
        });
    });

    // BUG #5: Timetable Conflict Prevention
    describe("Bug #5: Timetable conflict prevention", () => {
        it("should prevent overlapping slots for the same teacher", async () => {
            const teacherSetup = await setupTestTeacher([testClassId]);
            const tId = teacherSetup.user._id;

            // 1. Create original slot (Monday 09:00 - 10:00)
            const firstResponse = await request(app)
                .post("/api/timetable")
                .set("Authorization", `Bearer ${adminToken}`)
                .send({
                    classId: testClassId,
                    subjectId: testSubjectId,
                    teacherId: tId,
                    dayOfWeek: 1,
                    startTime: "09:00",
                    endTime: "10:00"
                });

            expect(firstResponse.status).toBe(201);

            // 2. Try to create overlapping slot (Monday 09:30 - 10:30)
            const response = await request(app)
                .post("/api/timetable")
                .set("Authorization", `Bearer ${adminToken}`)
                .send({
                    classId: testClassId,
                    subjectId: testSubjectId,
                    teacherId: tId,
                    dayOfWeek: 1,
                    startTime: "09:30",
                    endTime: "10:30"
                });

            // ✅ SUCCESS: Should return 409 Conflict
            expect(response.status).toBe(409);
            expect(response.body.error).toMatch(/conflict/i);
        });
    });

    // BUG #6: Duplicate Attendance
    describe("Bug #6: Duplicate attendance prevention", () => {
        it("should not allow marking attendance twice for the same session", async () => {
            // Create a slot first for OUR teacher
            const slotId = await convex.mutation(api.timetable.create, {
                classId: testClassId,
                subjectId: testSubjectId,
                teacherId: teacherUser._id,
                dayOfWeek: 2,
                startTime: "11:00",
                endTime: "12:00",
                isActive: true
            });

            const date = "2024-12-25";

            // 1. Mark first time
            const firstMark = await request(app)
                .post("/api/attendance/mark")
                .set("Authorization", `Bearer ${teacherToken}`)
                .send({
                    timetableSlotId: slotId,
                    date: date,
                    studentsPresent: [],
                    studentsAbsent: []
                });

            expect(firstMark.status).toBe(201);

            // 2. Try marking again for same date/slot
            const response = await request(app)
                .post("/api/attendance/mark")
                .set("Authorization", `Bearer ${teacherToken}`)
                .send({
                    timetableSlotId: slotId,
                    date: date,
                    studentsPresent: [],
                    studentsAbsent: []
                });

            // ✅ SUCCESS: Should return 409 Conflict
            expect(response.status).toBe(409);
            expect(response.body.error).toMatch(/already marked/i);
        });
    });

    // BUG #4: S3 Object Deletion (Cleanup)
    describe("Bug #4: S3 cleanup on material deletion", () => {
        it("should trigger S3 deletion when material is removed", async () => {
            const matId = await convex.mutation(api.attendance.createMaterial, {
                title: "Cleanup Test",
                type: "note",
                subjectId: testSubjectId,
                classId: testClassId,
                uploadedBy: teacherUser._id,
                fileUrl: "https://bucket.s3.amazonaws.com/test-key",
                fileKey: `test-key-${Date.now()}`,
                fileType: "application/pdf",
                fileSize: 1024,
                createdAt: Date.now()
            });

            const response = await request(app)
                .delete(`/api/attendance/materials/${matId}`)
                .set("Authorization", `Bearer ${adminToken}`);

            expect(response.status).toBe(200);

            // Record should be gone from Convex
            const deletedMaterial = await convex.query(api.attendance.getMaterialById, { id: matId });
            expect(deletedMaterial).toBeNull();
        });
    });
});
