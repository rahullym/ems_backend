const request = require("supertest");
const app = require("../src/app");
const convex = require("../src/config/convex");
const { api } = require("../convex/_generated/api");
const { setupTestAdmin } = require("./setup");

// Mock Convex methods used in login
jest.mock("../src/config/convex", () => ({
    query: jest.fn(),
    mutation: jest.fn(),
}));

describe("Auth Endpoints", () => {
    describe("POST /api/auth/login", () => {
        it("should return 401 for invalid credentials", async () => {
            convex.query.mockResolvedValue(null); // User not found

            const res = await request(app)
                .post("/api/auth/login")
                .send({ email: "wrong@test.com", password: "password" });

            expect(res.statusCode).toEqual(401);
            expect(res.body).toHaveProperty("error");
        });

        // More tests would go here...
    });
});
