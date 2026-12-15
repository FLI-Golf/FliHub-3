import prettier from 'eslint-config-prettier';
import path from 'node:path';
import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import { defineConfig, includeIgnoreFile } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';

const gitignorePath = path.resolve(import.meta.dirname, '.gitignore');

export default defineConfig(
	includeIgnoreFile(gitignorePath),
	{ ignores: ['.activation/**'] },
	js.configs.recommended,
	ts.configs.recommended,
	svelte.configs.recommended,
	prettier,
	svelte.configs.prettier,
	{
		languageOptions: { globals: { ...globals.browser, ...globals.node } },
		rules: {
			// typescript-eslint strongly recommend that you do not use the no-undef lint rule on TypeScript projects.
			// see: https://typescript-eslint.io/troubleshooting/faqs/eslint/#i-get-errors-from-the-no-undef-rule-about-global-variables-not-being-defined-even-though-there-are-no-typescript-errors
			'no-undef': 'off'
		}
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
		languageOptions: {
			parserOptions: {
				projectService: true,
				extraFileExtensions: ['.svelte'],
				parser: ts.parser
			}
		}
	},
	{
		// Vendored shadcn-svelte components pass `href` through dynamically;
		// call sites are responsible for resolving internal paths.
		files: ['src/lib/components/ui/**/*.svelte'],
		rules: {
			'svelte/no-navigation-without-resolve': 'off'
		}
	},
	{
		// PocketBase hooks and migrations run in PocketBase's goja JSVM runtime,
		// not Node or the browser. They use the triple-slash types reference and
		// JSVM callback signatures that the app's TypeScript-oriented rules don't model.
		files: ['pocketbase/pb_hooks/**/*.js', 'pocketbase/pb_migrations/**/*.js'],
		rules: {
			'@typescript-eslint/triple-slash-reference': 'off',
			'@typescript-eslint/no-unused-vars': 'off',
			'no-useless-assignment': 'off',
			'no-empty': 'off'
		}
	},
	{
		// PocketBase loads these shared hook modules with require().
		files: [
			'pocketbase/pb_hooks/flihub_injury_handoff.pb.js',
			'pocketbase/pb_hooks/flihub_result_preview.pb.js',
			'pocketbase/pb_hooks/flihub_sponsorship_quotes.pb.js',
			'pocketbase/pb_hooks/sponsorship_quote_pricing.js'
		],
		rules: { '@typescript-eslint/no-require-imports': 'off' }
	},
	{
		// Override or add rule settings here, such as:
		// 'svelte/button-has-type': 'error'
		rules: {}
	}
);
