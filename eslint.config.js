// One lint setup for the whole repository. Suppression comments are not honoured.
import js from '@eslint/js';
import playwright from 'eslint-plugin-playwright';
import vue from 'eslint-plugin-vue';
import a11y from 'eslint-plugin-vuejs-accessibility';
import globals from 'globals';
import ts from 'typescript-eslint';

export default ts.config(
  { ignores: ['**/dist/**', 'apps/desktop/local/**', '**/node_modules/**', '**/test-results/**', 'reports/**', '.stryker-tmp/**', '**/android/**', '**/ios/**', 'deploy/**', 'site/**'] },
  { linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' } },
  js.configs.recommended,
  ts.configs.strictTypeChecked,
  ts.configs.stylisticTypeChecked,
  vue.configs['flat/essential'],
  a11y.configs['flat/recommended'],
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { parser: ts.parser, projectService: true, extraFileExtensions: ['.vue'] },
    },
    rules: {
      eqeqeq: 'error',
      'no-eval': 'error',
      'no-implied-eval': 'error',
      // Code health limits: split the function rather than raise these.
      complexity: ['error', 10],
      'max-depth': ['error', 3],
      'max-params': ['error', 5],
      'max-lines': ['error', { max: 300, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 60, skipBlankLines: true, skipComments: true }],
      '@typescript-eslint/ban-ts-comment': ['error', { 'ts-ignore': true, 'ts-expect-error': true, 'ts-nocheck': true, 'ts-check': false }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true, allowBoolean: true }],
    },
  },
  // Ionic components are web components: the native slot attribute is how Ionic documents placing content.
  { files: ['**/*.vue'], rules: { 'vue/no-deprecated-slot-attribute': ['error', { ignore: ['/^ion-/', 'input', 'span'] }] } },
  // k6 passes settings to load scripts in __ENV.
  { files: ['load/**'], languageOptions: { globals: { __ENV: 'readonly' } } },
  // Custom architecture rule: game rules are pure (no I/O, no clock, no framework).
  {
    files: ['packages/domain/src/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: ['node:*', 'vue', 'fastify', '../../apps/*', '../../../apps/*'] }],
      'no-restricted-globals': ['error', 'fetch', 'window', 'document', 'process'],
      'no-restricted-properties': ['error', { object: 'Date', property: 'now', message: 'Take the time as a parameter.' }],
    },
  },
  // A test that accepts any error also passes when the code fails for the wrong reason.
  {
    files: ['**/test/**/*.test.{ts,js}'],
    rules: {
      'no-restricted-syntax': ['error', { selector: "CallExpression[callee.object.name='assert'][callee.property.name=/^(throws|rejects)$/][arguments.length=1]",
        message: 'Say which error: pass its message, code or class.' }],
    },
  },
  // Custom test rules: no timed waits and no pattern matching to find things on a page.
  {
    files: ['**/e2e/**', '**/e2e-ai/**', 'scripts/*-e2e.mjs', 'scripts/e2e-*.mjs'],
    ...playwright.configs['flat/recommended'],
    rules: {
      ...playwright.configs['flat/recommended'].rules,
      // describe blocks group many tests, so function length limits do not fit here.
      'max-lines-per-function': 'off',
      'playwright/no-wait-for-timeout': 'error',
      'playwright/no-force-option': 'error',
      'playwright/no-raw-locators': 'error',
      'no-restricted-syntax': ['error',
        { selector: 'Literal[regex]', message: 'Assert exact values or use role and text locators, not regular expressions.' },
        { selector: "CallExpression[callee.name='setTimeout']", message: 'Wait for a condition, never for time.' }],
    },
  },
  { files: ['**/*.{js,mjs,cjs}'], ...ts.configs.disableTypeChecked },
);
