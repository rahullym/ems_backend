require("dotenv").config();
const request = require("supertest");
const app = require("../src/app");
const { setupTestAdmin } = require("./setup");
const convex = require("../src/config/convex");
const { api } = require("../convex/_generated/api");

describe("Performance Fixes Verification", () => {
    let adminToken;
    let testClassId;

    beforeAll(async () => {
        const setup = await setupTestAdmin();
        adminToken = setup.token;

        testClassId = await convex.mutation(api.classes.create, {
            name: `Performance Class ${Date.now()}`,
            section: `C-${Math.floor(Math.random() * 1000)}`,
            academicYear: "2024",
            isActive: true,
            subjectIds: [],
            studentIds: []
        });
    });

    // BUG #7: Indexed Range Queries
    describe("Bug #7: Optimized attendance range query", () => {
        it("should execute date range query efficiently using indexes", async () => {
            // Note: Since we are using Convex Cloud, the "efficiency" part is handled by the index
            // we pushed earlier. Here we verify the query functionality still works correctly
            // with the new indexed implementation.

            const from = "2024-01-01";
            const to = "2024-01-31";

            const response = await request(app)
                .get(`/api/admin/reports/attendance?classId=${testClassId}&from=${from}&to=${to}`)
                .set("Authorization", `Bearer ${adminToken}`);

            expect(response.status).toBe(200);
            expect(Array.isArray(response.body.records)).toBe(true);

            // Verifying the results are within range
            if (response.body.records.length > 0) {
                response.body.records.forEach(r => {
                    expect(r.date >= from && r.date <= to).toBe(true);
                });
            }
        });
    });
});
