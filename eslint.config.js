import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/**', 'dist-receiver/**', 'node_modules/**', '.cache/**', 'test-results/**', 'playwright-report/**', 'docs/presentation-aya/**', 'docs/site/**'] },
  js.configs.recommended,
  tseslint.configs.recommended,
);
