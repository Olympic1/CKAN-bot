// Base
import path from "node:path";
import { fileURLToPath } from "node:url";
import js from "@eslint/js";
import { FlatCompat } from "@eslint/eslintrc";

// Plugins
import typescriptEslint from "@typescript-eslint/eslint-plugin";

// Parsers
import tsParser from "@typescript-eslint/parser";

// Environment
import globals from "globals";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const compat = new FlatCompat({
    baseDirectory: __dirname,
    recommendedConfig: js.configs.recommended,
    allConfig: js.configs.all
});

export default [
    ...compat.extends("eslint:recommended", "plugin:@typescript-eslint/recommended"),
    {
        files: ["**/*.js", "**/*.ts"],
        plugins: {
            "@typescript-eslint": typescriptEslint
        },
        languageOptions: {
            globals: {
                ...globals.node,
                ...globals.mongo
            },
            parser: tsParser,
            ecmaVersion: "latest",
            sourceType: "module"
        },
        rules: {
            "array-bracket-spacing": "error",
            "arrow-body-style": ["error", "as-needed"],
            "arrow-parens": ["error", "as-needed", { requireForBlockBody: true }],
            "arrow-spacing": "error",
            "brace-style": "error",
            camelcase: "error",
            "comma-dangle": "error",
            "comma-spacing": "error",
            "comma-style": "error",
            "computed-property-spacing": "error",
            curly: ["error", "multi-line", "consistent"],
            "dot-location": ["error", "property"],
            "eol-last": ["error", "never"],
            "func-call-spacing": "error",
            "function-paren-newline": ["error", "consistent"],
            "implicit-arrow-linebreak": "error",
            indent: ["error", 2, { SwitchCase: 1 }],
            "key-spacing": "error",
            "keyword-spacing": "error",
            "max-nested-callbacks": ["error", { max: 4 }],
            "max-statements-per-line": ["error", { max: 2 }],
            "no-console": "off",
            "no-extra-parens": "error",
            "no-floating-decimal": "error",
            "no-inline-comments": "error",
            "no-lonely-if": "error",
            "no-multi-spaces": "error",
            "no-multiple-empty-lines": ["error", { max: 2, maxEOF: 1, maxBOF: 0 }],
            "no-shadow": ["error", { allow: ["err", "resolve", "reject"] }],
            "no-trailing-spaces": "error",
            "no-unneeded-ternary": "error",
            "@typescript-eslint/no-unused-vars": "off",
            "no-useless-return": "error",
            "no-whitespace-before-property": "error",
            "object-curly-spacing": ["error", "always"],
            "operator-linebreak": ["error", "none"],
            "prefer-const": "error",
            quotes: ["error", "single"],
            semi: "error",
            "semi-spacing": "error",
            "semi-style": "error",
            "space-before-blocks": "error",
            "space-before-function-paren": ["error", {
                anonymous: "never",
                named: "never",
                asyncArrow: "always"
            }],
            "space-in-parens": "error",
            "space-infix-ops": "error",
            "space-unary-ops": "error",
            "spaced-comment": "error",
            "switch-colon-spacing": "error",
            "template-curly-spacing": "error",
            "wrap-regex": "error",
            yoda: "error"
        }
    }
];
