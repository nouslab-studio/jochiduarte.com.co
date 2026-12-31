import angular from 'angular-eslint';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

const readonly = (names) => Object.fromEntries(names.map((name) => [name, 'readonly']));

const RULES = {
  'consistent-return': 'error',
  eqeqeq: 'error',
  'max-lines-per-function': ['error', { max: 40, skipBlankLines: true, skipComments: true }],
  'max-params': ['error', 3],
  'no-console': 'error',
  'no-else-return': 'error',
  'no-unreachable': 'error',
  'no-var': 'error',
  'prefer-const': 'error',
};
// TypeScript already looks for these in its own files.
const SCRIPT_RULES = { ...RULES, 'no-undef': 'error', 'no-unused-vars': 'error' };

export default defineConfig(
  { ignores: ['dist/', '.angular/', 'playwright-report/', 'test-results/'] },
  {
    files: ['src/**/*.ts'],
    extends: [tseslint.configs.recommended, tseslint.configs.stylistic, angular.configs.tsRecommended],
    processor: angular.processInlineTemplates,
    rules: {
      ...RULES,
      '@angular-eslint/component-selector': ['error', { type: 'element', prefix: 'app', style: 'kebab-case' }],
      '@angular-eslint/prefer-on-push-component-change-detection': 'error',
    },
  },
  {
    // A describe holds all the tests of its file.
    files: ['src/**/*.spec.ts'],
    rules: { 'max-lines-per-function': 'off' },
  },
  {
    files: ['src/app/**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: { '@angular-eslint/template/i18n': ['error', { checkId: true, checkText: true, checkAttributes: false }] },
  },
  {
    files: ['public/**/*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: readonly(['document', 'localStorage', 'location', 'navigator', 'URL']),
    },
    rules: SCRIPT_RULES,
  },
  {
    files: ['scripts/**/*.mjs', 'e2e/**/*.mjs', '*.mjs'],
    languageOptions: {
      globals: readonly([
        'Buffer',
        'document',
        'getComputedStyle',
        'innerWidth',
        'location',
        'process',
        'URL',
        'window',
      ]),
    },
    rules: SCRIPT_RULES,
  },
);
