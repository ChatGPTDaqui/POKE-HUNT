// Onde um alvo da demo esta na tela.
export interface Caixa { left: number; top: number; width: number; height: number }

/** Mede um alvo; `null` quando ele nao esta na tela. */
export type MedirAlvo = (alvo: string) => Caixa | null

/** Ha uma janela do jogo na frente do alvo? Alvo de dentro da propria janela nao conta. */
export function cobertoPorJanela(alvo: string, c: Caixa): boolean {
  const janela = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2)?.closest('[data-window]')
  if (!janela) return false
  return alvo.startsWith('@') || ![...document.querySelectorAll(alvo)].some((el) => janela.contains(el))
}

export function medirNoDom(seletor: string): Caixa | null {
  // Ha componentes montados duas vezes (celular e amplo): vale o que aparece.
  for (const el of document.querySelectorAll(seletor)) {
    const r = el.getBoundingClientRect()
    if (r.width > 1 && r.height > 1) return r
  }
  return null
}
