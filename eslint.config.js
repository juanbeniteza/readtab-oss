import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/dist/**", "**/node_modules/**", "**/coverage/**", ".turbo/**"] },
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      // MON-E1: no ad-hoc console logging; use the structured logger (added in M0.12).
      "no-console": ["error", { allow: ["warn", "error"] }],
    },
  },
  { files: ["scripts/**"], rules: { "no-console": "off" } },
);
