// Onde um alvo da demo esta na tela.
export interface Caixa { left: number; top: number; width: number; height: number }

/** Mede um alvo; `null` quando ele nao esta na tela. */
export type MedirAlvo = (alvo: string) => Caixa | null

export function medirNoDom(seletor: string): Caixa | null {
  // Ha componentes montados duas vezes (celular e amplo): vale o que aparece.
  for (const el of document.querySelectorAll(seletor)) {
    const r = el.getBoundingClientRect()
    if (r.width > 1 && r.height > 1) return r
  }
  return null
}
