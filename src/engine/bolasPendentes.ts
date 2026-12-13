// Bolas arremessadas sob autoridade esperando o servidor dizer se capturou
// (pedido do dono, 13/12/2026: "esperar o flush"). O cliente nao decide captura
// (incidente de 11/12/2026); a bola fica balancando ate o proximo flush e entao
// toca o final certo: brilho (capturou) ou estouro (escapou).
//
// Casamento por especie: o flush traz os POKEs gravados na janela, sem dizer
// de qual arremesso vieram. A bola mais antiga da mesma especie fica com a
// captura; as outras lancadas ANTES do envio do flush escaparam.

export interface BolaPendente { especie: string; lancadaEm: number; resultado?: boolean; resolvidaEm?: number }

const bolas = new Map<string, BolaPendente>()

export function registrarBola(efeitoId: string, especie: string, agora = performance.now()): void {
  bolas.set(efeitoId, { especie, lancadaEm: agora })
}

export function bolaPendente(efeitoId: string): BolaPendente | undefined {
  return bolas.get(efeitoId)
}

export function esquecerBola(efeitoId: string): void {
  bolas.delete(efeitoId)
}

/** `enviadoEm`: quando o flush saiu. So resolve bolas lancadas antes disso. */
export function resolverBolas(especiesCapturadas: readonly string[], enviadoEm: number, agora = performance.now()): void {
  const restantes = [...especiesCapturadas]
  const ordem = [...bolas.values()].filter((b) => b.resultado === undefined && b.lancadaEm < enviadoEm)
    .sort((a, b) => a.lancadaEm - b.lancadaEm)
  for (const b of ordem) {
    const i = restantes.indexOf(b.especie)
    b.resultado = i >= 0
    if (i >= 0) restantes.splice(i, 1)
    b.resolvidaEm = agora
  }
}

export function limparBolas(): void {
  bolas.clear()
}
