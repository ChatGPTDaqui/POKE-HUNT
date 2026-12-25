// Em que altura da tela a hunt desenha o pé do POKE em campo.

/** Tela larga e celular deitado: um pouco abaixo do meio, por causa do corpo. */
export const ANCORA_DO_JOGADOR = 0.58
/** O pé fica abaixo do meio para o CORPO ficar no meio. */
const DESCIDA_DO_PE = 0.03

/** Celular em pé: o meio da faixa entre a barra do topo e o rodapé, em fração da tela. */
export function ancoraNaAreaLivre(altura: number, topo: number, rodape: number): number {
  if (!(altura > 0)) return ANCORA_DO_JOGADOR
  const base = Math.max(topo, altura - rodape)
  return Math.min(0.7, Math.max(0.15, (topo + base) / 2 / altura + DESCIDA_DO_PE))
}
