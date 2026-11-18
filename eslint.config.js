import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'

export default tseslint.config(
  { ignores: ['evidence/**', 'dist/**', 'dist-auth/**', 'dist-trial/**', 'dist-functional/**', '.taste-skill/**', '.impeccable/**', 'node_modules', 'dist-operation/**', 'dist-commercial-preview/**', 'dist-commercial-lab/**', 'dist-commercial-office-lab/**', '**/.local/**'] },
  js.configs.recommended,
  { files: ['backend/**/*.mjs'], languageOptions: { globals: { ...globals.node, ...globals.worker, __RPC_LIST__: 'readonly', __STATIC_LIST__: 'readonly' } } },
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
)
