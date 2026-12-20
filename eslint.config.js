// Lint for Window Cover Card Pro: catches mistakes such as a key used twice in one object,
// a variable that is never used or one that doesn't exist. Run with `npm run lint`.
import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["node_modules/**", "test-results/**"] },
  js.configs.recommended,
  {
    files: ["window-cover-card-pro.js"],
    languageOptions: { ecmaVersion: 2022, sourceType: "script", globals: { ...globals.browser } },
    rules: {
      "no-unused-vars": ["error", { args: "none", caughtErrors: "none" }],
      "no-shadow": "off",
      "eqeqeq": ["error", "smart"],
      "no-var": "error",
      "prefer-const": ["error", { destructuring: "all" }],
    },
  },
  {
    files: ["tests/**/*.{js,mjs}"],
    languageOptions: { ecmaVersion: 2022, sourceType: "module", globals: { ...globals.browser, ...globals.node, T: "readonly", S: "readonly", mount: "readonly", fakeHass: "readonly", key: "readonly", tapAt: "readonly", wait: "readonly" } },
    rules: { "no-unused-vars": ["error", { args: "none", caughtErrors: "none" }] },
  },
  { files: ["tests/lib/harness.js"], languageOptions: { sourceType: "script" } },
];
