// U.1.3: ESLint 9 flat config. Script cổng/game là classic script dùng chung biến toàn cục (không phải ES module),
// nên no-undef/no-redeclare tắt, no-unused-vars chỉ cảnh báo.
import js from '@eslint/js';
import globals from 'globals';

export default [
  {
    ignores: [
      'dist/**', 'node_modules/**', '.claude/**', 'android/**', 'legacy/**', 'design/**', 'playwright-report/**', 'test-results/**',
      'public/vendor/**', '**/*.min.js',
      // File dữ liệu lớn
      'src/games/noitu/js/dict-fallback.js',
      'src/games/tienganh1v1/js/vocabulary.js',
      'src/games/hoctoan/js/question-bank.js',
    ],
  },
  js.configs.recommended,
  {
    files: ['src/**/*.js', 'public/**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'script',
      globals: { ...globals.browser, ...globals.serviceworker },
    },
    rules: {
      'no-undef': 'off',
      'no-redeclare': 'off',
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none', vars: 'local' }],
      'no-useless-assignment': 'warn',
      'preserve-caught-error': 'warn',
      'no-control-regex': 'warn',
      'no-prototype-builtins': 'warn',
      'no-empty': ['error', { allowEmptyCatch: true }],
    },
  },
  {
    files: ['scripts/**/*.mjs', 'tests/**/*.mjs', '*.mjs'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: { ...globals.node, ...globals.browser },
    },
    rules: {
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
      'no-useless-assignment': 'warn',
      'preserve-caught-error': 'warn',
      'no-control-regex': 'warn',
      'no-prototype-builtins': 'warn',
      'no-empty': ['error', { allowEmptyCatch: true }],
    },
  },
  {
    // Cloudflare Worker (ES module, môi trường giống service worker)
    files: ['worker/**/*.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: { ...globals.serviceworker, WebSocketPair: 'readonly', WebSocketRequestResponsePair: 'readonly' } },
    rules: {
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
      'no-empty': ['error', { allowEmptyCatch: true }],
    },
  },
  {
    // Playwright đọc fixture từ tham số đầu dạng object: `({}, testInfo) => ...` là cách viết chuẩn
    files: ['tests/**/*.mjs'],
    rules: { 'no-empty-pattern': 'off' },
  },
];
