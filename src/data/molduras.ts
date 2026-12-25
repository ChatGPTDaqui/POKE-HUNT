// Molduras de merito (25/12/2026): liberadas por conquista, nunca compradas, e
// equipadas junto das molduras de liga do PvP (`pvp_moldura` no banco). A
// migration de premios de progresso repete o par conquista -> moldura.
export interface MolduraDeMerito {
  id: string
  nome: string
  cor: string
  brilho: string
  conquista: string
  comoLiberar: string
}

export const MOLDURAS_DE_MERITO: readonly MolduraDeMerito[] = [
  { id: 'pesadelo', nome: 'Pesadelo', cor: '#5b2a86', brilho: '#ff5c8a', conquista: 'pesadelo_vencido', comoLiberar: 'Vença o estágio 10 dos 12 biomas no Modo Pesadelo' },
  { id: 'elite', nome: 'Elite', cor: '#1f5fa8', brilho: '#9ad8ff', conquista: 'liga_elite_completa', comoLiberar: 'Conquiste as 18 insígnias da Liga Elite' },
  { id: 'lendaria', nome: 'Lendária', cor: '#b3541e', brilho: '#ffd27a', conquista: 'liga_lendaria_completa', comoLiberar: 'Conquiste as 18 insígnias da Liga Lendária' },
  { id: 'naturalista', nome: 'Naturalista', cor: '#2f7d4f', brilho: '#c5f59b', conquista: 'dominio_da_metade', comoLiberar: 'Complete 50% do Domínio de Espécie' },
  { id: 'soberano', nome: 'Soberano', cor: '#8a6a12', brilho: '#fff3b0', conquista: 'dominio_total', comoLiberar: 'Complete 100% do Domínio de Espécie' },
]
export const molduraDeMerito = (id: string | null | undefined) => MOLDURAS_DE_MERITO.find((m) => m.id === id) ?? null
