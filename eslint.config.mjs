const readonly = (names) => Object.fromEntries(names.map((name) => [name, 'readonly']));

const RULES = {
  'consistent-return': 'error',
  eqeqeq: 'error',
  'max-lines-per-function': ['error', { max: 40, skipBlankLines: true, skipComments: true }],
  'max-params': ['error', 3],
  'no-console': 'error',
  'no-else-return': 'error',
  'no-undef': 'error',
  'no-unreachable': 'error',
  'no-unused-vars': 'error',
  'no-var': 'error',
  'prefer-const': 'error',
};

export default [
  {
    files: ['src/js/**/*.js'],
    languageOptions: {
      globals: readonly([
        'AbortSignal',
        'addEventListener',
        'clearInterval',
        'clearTimeout',
        'document',
        'fetch',
        'FormData',
        'localStorage',
        'location',
        'matchMedia',
        'navigator',
        'setInterval',
        'setTimeout',
        'URL',
      ]),
    },
    rules: RULES,
  },
  {
    files: ['scripts/**/*.mjs', 'test/**/*.mjs', 'eslint.config.mjs'],
    languageOptions: {
      globals: readonly([
        'AbortSignal',
        'Buffer',
        'console',
        'DOMException',
        'Event',
        'EventTarget',
        'process',
        'queueMicrotask',
        'Response',
        'setImmediate',
        'setTimeout',
        'URL',
      ]),
    },
    // The build speaks to whoever runs it.
    rules: { ...RULES, 'no-console': 'off' },
  },
];
