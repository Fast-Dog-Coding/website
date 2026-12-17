import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import tseslint from "typescript-eslint";
import jsxA11y from "eslint-plugin-jsx-a11y";
import prettier from "eslint-config-prettier";

function asError(severity) {
  if (severity === "warn" || severity === 1) return "error";
  if (
    Array.isArray(severity) &&
    (severity[0] === "warn" || severity[0] === 1)
  ) {
    return ["error", ...severity.slice(1)];
  }
  return severity;
}

function rulesAsErrors(rules) {
  if (!rules) return rules;
  return Object.fromEntries(
    Object.entries(rules).map(([name, severity]) => [name, asError(severity)]),
  );
}

// Recommended rules only. Spreading flatConfigs.recommended would register
// jsx-a11y a second time, which ESLint 9 rejects as a plugin redefinition.
const a11yRecommended = rulesAsErrors(jsxA11y.flatConfigs.recommended.rules);

function raiseBlock(block) {
  if (!block.rules && !block.plugins?.["jsx-a11y"]) return block;

  const rules = block.plugins?.["jsx-a11y"]
    ? { ...a11yRecommended, ...rulesAsErrors(block.rules) }
    : rulesAsErrors(block.rules);

  return { ...block, rules };
}

const eslintConfig = defineConfig([
  ...nextVitals.map(raiseBlock),
  ...nextTs.map(raiseBlock),
  // Same plugin object as the Next typescript block, so this does not redefine it.
  ...tseslint.configs.strict,
  {
    linterOptions: {
      reportUnusedDisableDirectives: "error",
    },
  },
  // Rules only. The Prettier config must not redeclare a plugin.
  { rules: prettier.rules },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
