import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const htmlSinks = ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'srcdoc'];

export default tseslint.config(
  { ignores: ['dist/', 'node_modules/', 'coverage/'] },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      globals: { ...globals.browser },
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      // Security: every string reaches the DOM as text. These sinks parse HTML or run code.
      'no-restricted-properties': [
        'error',
        ...htmlSinks.map((property) => ({
          property,
          message: 'Use textContent / DOM APIs (see src/lib/dom.ts).',
        })),
        { object: 'document', property: 'write', message: 'Never use document.write.' },
        { object: 'document', property: 'writeln', message: 'Never use document.writeln.' },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.property.name='setAttribute'][arguments.0.value=/^on/i]",
          message: 'No inline event handlers.',
        },
        {
          selector: "CallExpression[callee.property.name='createContextualFragment']",
          message: 'Parses HTML.',
        },
        { selector: "NewExpression[callee.name='DOMParser']", message: 'Parses HTML.' },
      ],
      'no-eval': 'error',
      'no-implied-eval': 'off',
      '@typescript-eslint/no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-script-url': 'error',
      '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
    },
  },
  {
    // Tests feed hostile URLs on purpose.
    files: ['**/*.test.ts'],
    rules: { 'no-script-url': 'off' },
  },
  {
    files: ['**/*.js', '**/*.mjs', 'vite.config.ts'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ['**/*.js', '**/*.mjs'],
    ...tseslint.configs.disableTypeChecked,
  },
);
