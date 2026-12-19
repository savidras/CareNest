module.exports = {
  preset: "jest-expo",
  testMatch: ["<rootDir>/__tests__/**/*.test.[jt]s?(x)"],
  moduleNameMapper: {
    "^@/assets/(.*)$": "<rootDir>/assets/$1",
    "^@/(.*)$": "<rootDir>/src/$1",
    "^lucide-react-native$": require.resolve("lucide-react-native"),
  },
  transformIgnorePatterns: [
    "node_modules/(?!(.pnpm|(jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|react-native-svg))",
  ],
  clearMocks: true,
  collectCoverageFrom: ["src/lib/**/*.{ts,tsx}", "!src/lib/api-runtime.ts"],
  coverageDirectory: "coverage",
};
