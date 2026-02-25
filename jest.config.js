module.exports = {
    testEnvironment: "node",
    testTimeout: 30000,
    verbose: true,
    setupFilesAfterEnv: ["./tests/setup.js"],
    collectCoverage: true,
    coverageDirectory: "coverage",
    coveragePathIgnorePatterns: ["/node_modules/", "/tests/setup.js"],
    transform: {
        "^.+\\.jsx?$": "babel-jest",
    },
    transformIgnorePatterns: [
        "/node_modules/(?!(convex)/)",
    ],
};
