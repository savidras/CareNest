const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");
const path = require("node:path");

module.exports = defineConfig([
  {
    ignores: [
      "**/node_modules/**",
      "**/.expo/**",
      "**/dist/**",
      "**/coverage/**",
      "**/expo-env.d.ts",
    ],
  },
  expoConfig,
  {
    files: ["apps/patient/**/*.{ts,tsx}", "packages/ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "react-native-paper",
                "react-native-paper/*",
                "tamagui",
                "tamagui/*",
                "@tamagui/*",
                "@expo/ui",
                "@expo/ui/*",
              ],
              message:
                "Use CareNest components and theme tokens from @carenest/ui (ADR-001).",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    settings: {
      "import/resolver": {
        typescript: {
          project: [
            path.join(__dirname, "apps/patient/tsconfig.json"),
            path.join(__dirname, "packages/*/tsconfig.json"),
          ],
        },
      },
    },
  },
  {
    files: [
      "packages/shared/src/schemas.ts",
      "packages/shared/src/endpoints.ts",
    ],
    // Zod schemas and their inferred types intentionally share names; TypeScript checks declarations.
    rules: { "@typescript-eslint/no-redeclare": "off" },
  },
  {
    files: ["**/__tests__/**/*.{ts,tsx}"],
    languageOptions: {
      globals: {
        jest: "readonly",
        describe: "readonly",
        it: "readonly",
        test: "readonly",
        expect: "readonly",
        beforeEach: "readonly",
        afterEach: "readonly",
      },
    },
  },
]);
