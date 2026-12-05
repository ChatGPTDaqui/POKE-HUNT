// Raridade global das conquistas (05/12/2026), nas faixas que a PlayStation
// mostra: Comum >= 50%, Incomum 30-50, Rara 15-30, Muito rara 5-15, Ultra rara
// < 5%. Pesquisa: docs/planos/2026-12-05-conquistas-e-titulos-pesquisa.md.
// Puro, pra ser testado sem React.
import type { ConquistaDaTela } from '@/data/conquistas'

export interface FaixaDeRaridade {
  nome: string
  cor: string
}

/** Abaixo disto a base e pequena demais e o percentual engana. */
export const BASE_MINIMA_DA_RARIDADE = 10
/** "Rara" no sentido do Xbox: menos de 10% tem. Ganha o destaque no cartao. */
export const LIMIAR_DE_CONQUISTA_RARA = 10

const FAIXAS: { min: number; faixa: FaixaDeRaridade }[] = [
  { min: 50, faixa: { nome: 'Comum', cor: '#9aa4b2' } },
  { min: 30, faixa: { nome: 'Incomum', cor: '#c7d0db' } },
  { min: 15, faixa: { nome: 'Rara', cor: '#6fb7ff' } },
  { min: 5, faixa: { nome: 'Muito rara', cor: '#f5c542' } },
  { min: 0, faixa: { nome: 'Ultra rara', cor: '#ff7a9a' } },
]

export function faixaDeRaridade(pct: number): FaixaDeRaridade {
  return (FAIXAS.find((f) => pct >= f.min) ?? FAIXAS[FAIXAS.length - 1]).faixa
}

const fmtPct = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

/** "12%", "0,4%". Abaixo de 0,1 (ninguem ainda) vira "0%". */
export function textoDoPct(pct: number): string {
  return `${fmtPct.format(Math.max(0, pct))}%`
}

/** Quanto falta, de 0 a 1 (1 = fechada). Secretas escondidas nao entram em "perto". */
export function fracaoDoProgresso(c: Pick<ConquistaDaTela, 'alvo'>, valor: number): number {
  if (!c.alvo) return 0
  return Math.max(0, Math.min(1, valor / c.alvo))
}

/**
 * As `n` conquistas que faltam e estao mais perto de fechar (o "quase la" do
 * idle). Ignora secretas, impossiveis e platina, e o que ainda nem comecou.
 */
export function pertoDeFechar(
  catalogo: ConquistaDaTela[],
  desbloqueadas: Record<string, string>,
  progresso: Record<string, number>,
  n = 3,
): { c: ConquistaDaTela; fracao: number }[] {
  return catalogo
    .filter((c) => !desbloqueadas[c.id] && !c.secreta && c.nivel !== 'impossivel' && c.nivel !== 'platina' && c.alvo > 1)
    .map((c) => ({ c, fracao: fracaoDoProgresso(c, progresso[c.id] ?? 0) }))
    .filter((x) => x.fracao > 0 && x.fracao < 1)
    .sort((a, b) => b.fracao - a.fracao || a.c.ordem - b.c.ordem)
    .slice(0, n)
}

export type Ordem = 'catalogo' | 'perto' | 'raras'

/** Ordena a lista da tela. Sem raridade carregada, "raras" cai no catalogo. */
export function ordenarConquistas(
  lista: ConquistaDaTela[],
  ordem: Ordem,
  progresso: Record<string, number>,
  pct: Record<string, number> | null,
  desbloqueadas: Record<string, string> = {},
): ConquistaDaTela[] {
  const copia = [...lista]
  if (ordem === 'perto') {
    // Fechadas vao pro fim: "perto" e sobre o que ainda falta.
    const chave = (c: ConquistaDaTela) => desbloqueadas[c.id] ? -1 : fracaoDoProgresso(c, progresso[c.id] ?? 0)
    return copia.sort((a, b) => chave(b) - chave(a) || a.ordem - b.ordem)
  }
  if (ordem === 'raras' && pct) {
    return copia.sort((a, b) => (pct[a.id] ?? 0) - (pct[b.id] ?? 0) || a.ordem - b.ordem)
  }
  return copia.sort((a, b) => a.ordem - b.ordem)
}
