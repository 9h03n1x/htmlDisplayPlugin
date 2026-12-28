import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import globals from "globals";
import tseslint from "typescript-eslint";

const sdPlugin = "com.nicco-hagedorn.htmldisplay.sdPlugin";

export default tseslint.config(
	{ ignores: ["node_modules/", "coverage/", `${sdPlugin}/bin/`, `${sdPlugin}/ui/vendor/`] },
	js.configs.recommended,
	{
		files: ["src/**/*.ts", "tests/**/*.ts"],
		extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
		languageOptions: {
			globals: globals.node,
			parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname }
		},
		rules: {
			"@typescript-eslint/consistent-type-imports": "error",
			// Settings must be type aliases: an interface does not match the SDK's JsonObject.
			"@typescript-eslint/consistent-type-definitions": "off",
			// An empty text field in the property inspector sends "", which must fall back like undefined.
			"@typescript-eslint/prefer-nullish-coalescing": ["error", { ignorePrimitives: { string: true } }],
			"@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }]
		}
	},
	{ files: ["*.mjs", "scripts/*.mjs"], languageOptions: { globals: globals.node } },
	{ files: ["**/*.cjs"], languageOptions: { sourceType: "commonjs", globals: globals.node } },
	{ files: [`${sdPlugin}/ui/**/*.js`], languageOptions: { sourceType: "script", globals: globals.browser } },
	prettier
);
