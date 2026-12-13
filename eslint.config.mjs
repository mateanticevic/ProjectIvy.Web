import { defineConfig } from 'eslint/config';
import js from '@eslint/js';
import globals from 'globals';
import react from 'eslint-plugin-react';
import typescriptEslint from '@typescript-eslint/eslint-plugin';
import typescriptParser from '@typescript-eslint/parser';

export default defineConfig([
    {
        ignores: [
            '**/ivy-types.ts',
            'dist/**',
            'playwright-report/**',
            'test-results/**',
            'blob-report/**',
        ],
    },
    {
        files: ['**/*.{ts,tsx}'],
        languageOptions: {
            ecmaVersion: 2021,
            sourceType: 'module',
            globals: { ...globals.browser, google: 'readonly' },
            parser: typescriptParser,
            parserOptions: {
                ecmaFeatures: {
                    jsx: true,
                },
            },
        },
        plugins: {
            react,
            '@typescript-eslint': typescriptEslint,
        },
        settings: {
            react: {
                version: 'detect',
            },
        },
        rules: {
            ...js.configs.recommended.rules,
            ...react.configs.recommended.rules,
            ...typescriptEslint.configs.recommended.rules,
            '@typescript-eslint/explicit-module-boundary-types': 0,
            indent: [
                'error',
                4,
            ],
            'linebreak-style': [
                'error',
                'unix',
            ],
            quotes: [
                'error',
                'single',
            ],
            semi: [
                'error',
                'always',
            ],
            '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }],
            'react/display-name': 0,
        },
    },
    {
        files: ['e2e/**/*.ts', 'playwright.config.ts'],
        languageOptions: {
            globals: globals.node,
        },
    },
]);
