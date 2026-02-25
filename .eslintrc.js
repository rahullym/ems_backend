module.exports = {
    env: {
        node: true,
        commonjs: true,
        es2021: true,
        jest: true,
    },
    extends: ["eslint:recommended", "prettier"],
    parserOptions: {
        ecmaVersion: "latest",
    },
    rules: {
        "no-console": "warn",
        "no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
        "prefer-const": "error",
        eqeqeq: ["error", "always"],
    },
};
