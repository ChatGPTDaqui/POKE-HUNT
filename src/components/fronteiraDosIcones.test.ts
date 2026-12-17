// O app usa Phosphor e so Phosphor. O Lucide vinha com os primitivos do shadcn
// que ninguem usava; eles e o pacote sairam em 17/12/2026. Este teste segura a
// volta dele (rodar a CLI do shadcn de novo, por exemplo): mais uma biblioteca
// de icone no bundle e dois estilos de traco na mesma tela.
import { describe, expect, it } from 'vitest'

// `import.meta.glob` com `?raw`: `src/` nao tem os types de node, mesma razao
// documentada em `render/ambiente.test.ts`.
// Glob a partir da RAIZ do projeto (`/src/...`), e nao relativo a este arquivo:
// caminho relativo volta normalizado (`./ui/checkbox.tsx`) e o prefixo que
// interessa desaparece do resultado.
const FONTES = import.meta.glob('/src/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const ARQUIVOS = Object.keys(FONTES).map((k) => ({ caminho: k.replace(/\\/g, '/'), fonte: FONTES[k] }))

const IMPORTA_PHOSPHOR = /from\s+['"]@phosphor-icons\/react/
const IMPORTA_LUCIDE = /from\s+['"]lucide-react['"]/

describe('fronteira das bibliotecas de icone (PH-127)', () => {
  // Guarda anti-teste-vacuo: sem arquivo lido, o teste abaixo nao olharia nada.
  it('o glob leu o codigo e achou usos de Phosphor', () => {
    expect(ARQUIVOS.length).toBeGreaterThan(100)
    expect(ARQUIVOS.some((a) => IMPORTA_PHOSPHOR.test(a.fonte))).toBe(true)
  })

  it('Lucide nao e importado em lugar nenhum', () => {
    expect(ARQUIVOS.filter((a) => IMPORTA_LUCIDE.test(a.fonte)).map((a) => a.caminho)).toEqual([])
  })
})
