import boundaries from 'eslint-plugin-boundaries'
import tseslint from 'typescript-eslint'

const same = (type, key) => ({ to: { element: { type, captured: { [key]: `{{ from.element.captured.${key} }}` } } } })
const from = (type) => ({ element: { type } })
const to = (...types) => ({ to: { element: { types } } })

export default tseslint.config(
  { ignores: ['**/dist', 'datos'] },
  ...tseslint.configs.recommended,
  {
    files: ['web/src/**/*.{ts,tsx}'],
    plugins: { boundaries },
    settings: {
      'import/resolver': { typescript: { project: './web/tsconfig.json' } },
      'boundaries/elements': [
        { type: 'app', pattern: ['web/src/main.tsx', 'web/src/App.tsx'], mode: 'file' },
        { type: 'screens', pattern: 'web/src/screens/*', capture: ['screen'] },
        { type: 'domain', pattern: 'web/src/domain/*', capture: ['area'] },
        { type: 'shared', pattern: 'web/src/shared' },
        { type: 'rules', pattern: 'servidor/domain' },
      ],
    },
    rules: {
      'boundaries/dependencies': [2, {
        default: 'disallow',
        policies: [
          { from: from('app'), allow: to('app', 'screens', 'shared', 'rules') },
          { from: from('screens'), allow: same('screens', 'screen') },
          { from: from('screens'), allow: to('domain', 'shared', 'rules') },
          { from: from('domain'), allow: same('domain', 'area') },
          { from: from('domain'), allow: to('shared', 'rules') },
          { from: from('shared'), allow: to('shared', 'rules') },
        ],
      }],
    },
  },
)
