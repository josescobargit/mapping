import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'

export default tseslint.config(
  { ignores: ['evidence/**', 'dist/**', 'dist-online/**', '.wrangler/**', 'dist-auth/**', 'dist-trial/**', 'dist-functional/**', '.taste-skill/**', '.impeccable/**', 'node_modules', 'dist-operation/**', 'dist-operational/**', 'dist-commercial-preview/**', 'dist-commercial-lab/**', 'dist-commercial-office-lab/**', 'dist-pilot-lab/**', 'dist-pilot-restore/**', '**/.local/**'] },
  js.configs.recommended,
  { files: ['backend/**/*.mjs', 'server/**/*.mjs', 'tools/pilot-lab/**/*.mjs', 'tools/operations-lab/**/*.mjs', 'tools/visual-lab/**/*.mjs', 'tools/refinement-lab/**/*.mjs', 'tools/polish-lab/**/*.mjs', 'tools/intelligence-lab/**/*.mjs', 'tools/explorer-lab/**/*.mjs', 'tools/markers-lab/**/*.mjs', 'tools/filter-fix-lab/**/*.mjs', 'tools/field-mobile-lab/**/*.mjs', 'tools/visit-focus-lab/**/*.mjs', 'tools/cloud/**/*.mjs'], languageOptions: { globals: { ...globals.node, ...globals.worker, __RPC_LIST__: 'readonly', __STATIC_LIST__: 'readonly' } } },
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
