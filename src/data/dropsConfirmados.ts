// Fila de itens que o SERVIDOR confirmou e ainda nao cairam no chao da tela.
//
// Sob autoridade o motor local nao sorteia drop (`soPredicao` em awardKillLoot),
// entao ele nao emite o efeito que fazia o item cair: a animacao sumiu junto em
// 11/12/2026. Quem sabe o que caiu e o flush; `render/itemNoChao.ts` consome
// esta fila no proximo abate. So enfeite: a Mochila ja foi atualizada.
const LIMITE = 8
const fila: string[] = []

export function enfileirarDrop(itemId: string): void {
  fila.push(itemId)
  // Aba em segundo plano nao desenha: sem teto, a volta despejaria tudo junto.
  if (fila.length > LIMITE) fila.shift()
}

export const dropsNaFila = (): number => fila.length
export const retirarDrops = (): string[] => fila.splice(0)
