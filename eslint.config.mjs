import js from '@eslint/js';
import {defineConfig, globalIgnores} from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['.local/**', 'dist/**', 'target/**', 'runs/**']),
  {
    files: ['**/*.{js,cjs,mjs,ts,cts,mts,tsx}'],
    extends: [js.configs.recommended],
    languageOptions: {globals: {...globals.node, ...globals.browser, ...globals.worker}},
    rules: {
      // Importers reject control characters and labels contain non-breaking spaces.
      'no-control-regex': 'off',
      'no-irregular-whitespace': ['error', {skipJSXText: true, skipTemplates: true}],
      'no-unused-vars': 'off',
      'preserve-caught-error': 'off',
      'prefer-const': ['error', {destructuring: 'all', ignoreReadBeforeAssign: true}],
      'no-empty': ['error', {allowEmptyCatch: true}],
    },
  },
  {
    files: ['**/*.{ts,cts,mts,tsx}'],
    extends: [ts.configs.base, ts.configs.eslintRecommended],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': 'error',
      '@typescript-eslint/no-unsafe-function-type': 'error',
    },
  },
);
