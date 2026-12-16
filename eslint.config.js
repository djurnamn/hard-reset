// The recommended JavaScript and TypeScript rules, then Prettier's config
// last, turning off what only decides formatting.
import javascript from "@eslint/js";
import prettier from "eslint-config-prettier";
import globals from "globals";
import typescript from "typescript-eslint";

export default [
  { ignores: ["dist/", "**/results/"] },
  javascript.configs.recommended,
  ...typescript.configs.recommended,
  { languageOptions: { globals: { ...globals.node, ...globals.browser } } },
  prettier,
];
