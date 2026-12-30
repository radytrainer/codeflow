import next from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";
const config = [
  { ignores: [".next/**", "public/**", "node_modules/**", "next-env.d.ts", "test-results/**", "playwright-report/**"] },
  ...next, ...typescript,
  { rules: { "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }], "@typescript-eslint/no-explicit-any": "error",
    // Used on purpose where a changed input makes recorded state invalid (debugger runs, demo playback, closed menus).
    "react-hooks/set-state-in-effect": "off" } },
];
export default config;
