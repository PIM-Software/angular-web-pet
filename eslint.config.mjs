import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import angular from 'angular-eslint';

export default tseslint.config(
  { ignores: ['node_modules/**', '.angular/**', 'dist/**', 'coverage/**'] },
  {
    files: ['src/**/*.ts', 'projects/**/*.ts', 'integration/consumer-host/src/**/*.ts'],
    extends: [
      eslint.configs.recommended,
      ...tseslint.configs.recommended,
      ...angular.configs.tsRecommended
    ],
    processor: angular.processInlineTemplates,
    rules: { '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }] }
  },
  {
    files: ['e2e/**/*.ts', 'integration/tests/**/*.ts'],
    extends: [eslint.configs.recommended, ...tseslint.configs.recommended]
  },
  {
    files: ['src/**/*.html', 'projects/**/*.html', 'integration/consumer-host/src/**/*.html'],
    extends: [...angular.configs.templateRecommended]
  }
);
