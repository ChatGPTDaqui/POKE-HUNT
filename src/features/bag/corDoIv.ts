/** IV médio em faixas de cor: o jogador acha o POKE bom sem ler número. */
export function corDoIv(pct: number): string {
  if (pct >= 90) return '#e8b923'
  if (pct >= 70) return '#4caf50'
  if (pct >= 40) return '#42a5f5'
  return 'var(--color-menu-muted)'
}
