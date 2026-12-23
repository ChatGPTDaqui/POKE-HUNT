// Em que gaveta da Mochila cada item mora. As quatro primeiras são as mesmas
// prateleiras da Loja (mesma cor, mesmo nome): o jogador reconhece a Great
// Ball nas duas telas. Evolução, TMs e Varas só existem aqui.
import type { AnyItem, GeneratedItem } from '@/data/items'
import { getAbility } from '@/data/abilities'
import { nomeDoTipo } from '@/data/nomesDosTipos'
import { PRATELEIRAS, beneficioCurto } from '@/features/shop/vitrine'

export type Gaveta = 'captura' | 'cura' | 'reanimar' | 'status' | 'evolucao' | 'tm' | 'seguravel' | 'evento' | 'vara'

export interface InfoDaGaveta {
  id: Gaveta
  nome: string
  cor: string
}

const daLoja = (id: 'captura' | 'cura' | 'reanimar' | 'status'): InfoDaGaveta => {
  const p = PRATELEIRAS.find((x) => x.id === id)!
  return { id, nome: p.nome, cor: p.cor }
}

export const GAVETAS: readonly InfoDaGaveta[] = [
  daLoja('captura'),
  daLoja('cura'),
  daLoja('reanimar'),
  daLoja('status'),
  { id: 'evolucao', nome: 'Evolução', cor: '#26c6da' },
  { id: 'tm', nome: 'TMs', cor: '#7e57c2' },
  { id: 'seguravel', nome: 'Seguráveis', cor: '#ec407a' },
  { id: 'evento', nome: 'Especiais', cor: '#e53935' },
  { id: 'vara', nome: 'Varas', cor: '#8d6e63' },
]

const DO_KIND: Record<string, Gaveta> = {
  ball: 'captura', potion: 'cura', revive: 'reanimar', status_heal: 'status',
  stone: 'evolucao', tm: 'tm', held: 'seguravel', evento: 'evento', rod: 'vara',
}

export function gavetaDe(item: AnyItem): Gaveta | null {
  return DO_KIND[item.kind] ?? null
}

export function infoDaGaveta(item: AnyItem): InfoDaGaveta | null {
  const g = gavetaDe(item)
  return GAVETAS.find((x) => x.id === g) ?? null
}

/** Posição da gaveta na lista (sem gaveta vai para o fim). */
export function ordemDaGaveta(item: AnyItem): number {
  const i = GAVETAS.findIndex((g) => g.id === gavetaDe(item))
  return i < 0 ? GAVETAS.length : i
}

/** O efeito numa frase, para qualquer item da Mochila. */
export function resumoDoItem(item: AnyItem): string {
  if (item.kind === 'stone') return `Evolução de ${nomeDoTipo(item.stoneType)}`
  if (item.kind === 'tm') {
    const golpe = getAbility(item.golpe)
    return golpe ? `Ensina ${golpe.name}` : 'Ensina um golpe'
  }
  if (item.kind === 'held' || item.kind === 'evento') return item.description
  if (item.kind === 'rod') return 'Pesca (ainda não existe)'
  return beneficioCurto(item as GeneratedItem)
}
