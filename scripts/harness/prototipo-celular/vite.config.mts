// Protótipo do celular num único HTML, para abrir direto no aparelho.
//   npx vite build --config scripts/harness/prototipo-celular/vite.config.mts
import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  root: import.meta.dirname, publicDir: false,
  resolve: { alias: { '@': path.resolve(import.meta.dirname, '../../../src') } },
  build: { outDir: 'dist', emptyOutDir: true, assetsInlineLimit: 1e8, cssCodeSplit: false },
  plugins: [react(), {
    name: 'um-arquivo-so', enforce: 'post',
    generateBundle(_, b) {
      const html = b['index.html'] as { source: string }
      for (const [nome, f] of Object.entries(b)) {
        if (nome.endsWith('.css')) { html.source = html.source.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${(f as { source: string }).source}</style>`); delete b[nome] }
        if (nome.endsWith('.js')) { html.source = html.source.replace(/<script type="module"[^>]*><\/script>/, '').replace('</body>', () => `<script type="module">${(f as { code: string }).code.replaceAll('</script', '<\\/script')}</script></body>`); delete b[nome] }
      }
    },
  }],
})
