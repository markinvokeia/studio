import coreWebVitals from 'eslint-config-next/core-web-vitals';

const eslintConfig = [
  // La config de Next no cubre .cjs: sin esto, las reglas de abajo rompen ESLint al llegar a uno.
  // Los informes de Playwright (generados, fuera de git) traen su propio JS minificado.
  // videos/**/build: bundles generados de los videos (minificados).
  { ignores: ['**/*.cjs', 'playwright-report/**', 'test-results/**', 'voice-matrix-results/**', 'videos/**/build/**'] },
  ...coreWebVitals,
  {
    rules: {
      'react-hooks/rules-of-hooks': 'warn',
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/static-components': 'off',
      'react/no-unescaped-entities': 'off',
      // Reglas del React Compiler (eslint-config-next 16). El proyecto NO usa el compilador: estas
      // reglas avisan que un componente no se podría compilar, no que falle hoy. Quedan como
      // advertencia (siguen a la vista) y se corrigen al tocar cada componente o si se activa el
      // compilador. Los casos de hoy están listados en docs/backend-migration/08 (CI).
      'react-hooks/preserve-manual-memoization': 'warn',
      'react-hooks/refs': 'warn',
      'react-hooks/immutability': 'warn',
    },
  },
  {
    // Mascota de Invoke: librería entregada por Claude Design (dibujo y animaciones con
    // refs/Date.now en render a propósito). Se integra sin reescribirla; ver su README.
    files: ['src/components/invoke-mascot/**'],
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    rules: {
      'react-hooks/refs': 'off',
      'react-hooks/purity': 'off',
    },
  },
];

export default eslintConfig;
