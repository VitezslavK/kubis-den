import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// Číslo verze: je v kódu aplikace i v dist/verze.json. Běžící aplikace si
// verze.json občas stáhne a když je na webu novější, sama se obnoví.
const VERZE = Date.now().toString(36);

export default defineConfig({
  base: './',
  plugins: [
    preact(),
    {
      name: 'verze',
      apply: 'build',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'verze.json', source: JSON.stringify({ verze: VERZE }) });
      },
    },
  ],
  define: { __VERZE__: JSON.stringify(VERZE) },
  build: { target: 'es2022', outDir: 'dist' },
});
