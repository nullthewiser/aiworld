// One lint setup for the whole repository. Suppression comments are not honoured.
import js from '@eslint/js';
import playwright from 'eslint-plugin-playwright';
import sonar from 'eslint-plugin-sonarjs';
import vue from 'eslint-plugin-vue';
import a11y from 'eslint-plugin-vuejs-accessibility';
import yml from 'eslint-plugin-yml';
import globals from 'globals';
import ts from 'typescript-eslint';

// The rules below say what AGENTS.md says, so that breaking one fails here and in CI.
const throwsAnything = { selector: "CallExpression[callee.object.name='assert'][callee.property.name=/^(throws|rejects)$/][arguments.length=1]",
  message: 'Say which error: pass its message, code or class.' };
// Tests of anything on a screen.
const pageTests = [
  { selector: 'Literal[regex]', message: 'Assert exact values or use role and text locators, not regular expressions.' },
  { selector: "NewExpression[callee.name='RegExp']", message: 'Assert exact values or use role and text locators, not regular expressions.' },
  { selector: "CallExpression[callee.name='setTimeout']", message: 'Wait for a condition, never for time.' },
  { selector: "MemberExpression[property.name=/^(innerHTML|outerHTML|insertAdjacentHTML)$/]", message: 'Do not write or compare HTML in a test; build elements, and find them as a person would.' },
];
// Things a library already does, which we have hand-written before.
const handRolled = [
  { selector: "CallExpression[callee.name=/^(setTimeout|setInterval|requestAnimationFrame)$/]", message: 'Use VueUse (useTimeoutFn, useIntervalFn, useRafFn), or setTimeout from node:timers/promises.' },
  { selector: "CallExpression[callee.object.name=/^(window|document|globalThis|navigator|screen)$/][callee.property.name=/^(addEventListener|removeEventListener)$/]", message: 'Use useEventListener from VueUse, which also removes it.' },
  { selector: "MemberExpression[object.name='Math'][property.name='random']", message: 'Take randomness as a parameter, or use the helpers of a library such as THREE.MathUtils.' },
  { selector: "CallExpression[callee.property.name='getGamepads']", message: 'Use useGamepad from VueUse.' },
];

export default ts.config(
  { ignores: ['**/dist/**', 'apps/desktop/local/**', '**/node_modules/**', '**/test-results/**', 'reports/**', '.stryker-tmp/**', '**/android/**', '**/ios/**', 'deploy/**', 'site/**'] },
  { linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' } },
  js.configs.recommended,
  sonar.configs.recommended,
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
  { files: ['**/test/**/*.test.{ts,js}'], rules: { 'no-restricted-syntax': ['error', throwsAnything] } },
  { files: ['apps/web/test/**'], rules: { 'no-restricted-syntax': ['error', throwsAnything, ...pageTests] } },
  {
    files: ['apps/web/src/**/*.{ts,vue}'],
    rules: { 'no-restricted-syntax': ['error', ...handRolled], 'vue/no-v-html': 'error' },
  },
  // Custom test rules: no timed waits and no pattern matching to find things on a page.
  {
    files: ['**/e2e/**', '**/e2e-ai/**', 'scripts/*-e2e.mjs', 'scripts/e2e-*.mjs', 'scripts/desktop-play.mjs', 'scripts/site-shots.mjs'],
    ...playwright.configs['flat/recommended'],
    rules: {
      ...playwright.configs['flat/recommended'].rules,
      // describe blocks group many tests, so function length limits do not fit here.
      'max-lines-per-function': 'off',
      'playwright/no-wait-for-timeout': 'error',
      'playwright/no-force-option': 'error',
      'playwright/no-raw-locators': 'error',
      'no-restricted-syntax': ['error', ...pageTests],
    },
  },
  // Tests talk to servers on this machine over plain http, at made-up and private addresses.
  { files: ['**/test/**', '**/e2e/**', '**/e2e-ai/**', 'scripts/zero-trust.mjs'], rules: { 'sonarjs/no-clear-text-protocols': 'off', 'sonarjs/no-hardcoded-ip': 'off' } },
  // Repository tools run git and Docker the way a person does, from PATH. These two are not test files either.
  { files: ['scripts/**'], rules: { 'sonarjs/no-os-command-from-path': 'off' } },
  { files: ['scripts/desktop-play.mjs'], rules: { 'playwright/no-standalone-expect': 'off' } },
  // Phone app flows: wait for what should appear, by its exact text.
  ...yml.configs['flat/base'].map((config) => ({ ...config, files: ['apps/web/maestro/**/*.yaml'] })),
  {
    files: ['apps/web/maestro/**/*.yaml'],
    rules: {
      'no-restricted-syntax': ['error',
        { selector: 'YAMLPair[key.value=/^(point|waitForAnimationToEnd|sleep|index)$/]', message: 'Find things by their text, and wait for a condition.' },
        { selector: 'YAMLScalar[value=/[\\[\\]+*^$|\\\\]/]', message: 'Use the exact text, not a pattern.' }],
    },
  },
  { files: ['**/*.{js,mjs,cjs}', 'apps/web/maestro/**/*.yaml'], ...ts.configs.disableTypeChecked },
);
