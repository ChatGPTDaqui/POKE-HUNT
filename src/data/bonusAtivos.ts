// O que esta rendendo AGORA na cacada, cada bonus com a origem dele. Alimenta o
// botao "Bônus" da HUD. Os numeros saem das mesmas constantes do motor: texto
// escrito a mao aqui envelheceria no primeiro rebalanceamento.
import { ESPECIALIDADE_BONUS_POR_NIVEL, ESPECIALIDADE_TYPES, type EspecialidadeNiveis } from './especialidades'
import { BONUS_DE_RETORNO, multiplicadorDoRetorno } from './bonusDeRetorno'
import { impulsoDoNovato } from './impulsoDoNovato'
import { itemSeguravel } from './itensSeguraveis'
import { NOME_DO_TIPO } from './nomesDosTipos'
import { profundoDoMapa, RARIDADE_DO_PROFUNDO, SEGURAVEL_DO_PROFUNDO } from './pesadeloProfundo'
import { SPECIES } from './pokes'
import { efeitosDasProfissoes, PESO_DA_ISCA, type EstadoDasProfissoes } from './profissoes'
import { nomeDaTrait } from './traits'
import {
  FRISK_MULTIPLICADOR, HONEY_GATHER_CHANCE, ILLUMINATE_FATOR_DE_RESPAWN, PICKPOCKET_CHANCE, PICKUP_CHANCE,
} from './traitsDeHunt'

export type GrupoDeBonus = 'captura' | 'itens' | 'experiencia' | 'combate' | 'ovos'
export const ROTULO_DO_GRUPO: Record<GrupoDeBonus, string> = {
  captura: 'Captura', itens: 'Itens e ouro', experiencia: 'Experiência', combate: 'Combate', ovos: 'Ovos e encontros',
}

export interface Bonus {
  id: string
  grupo: GrupoDeBonus
  valor: string
  rotulo: string
  /** De onde vem, em pedacos: cada um vira um texto proprio, para a traducao. */
  origem: readonly string[]
}

/** `item`: so quando a especie dele aproveita. */
export interface PokeDoBonus { uid?: string; speciesId: string; trait: string | null; item: string | null; vivo: boolean }

export interface EntradaDosBonus {
  /** O primeiro e o POKE em campo. */
  equipe: readonly PokeDoBonus[]
  profissoes?: EstadoDasProfissoes | null
  nivelDoTreinador: number
  bonusExpAte?: string | null
  agora: number
  mapId?: string | null
}

const pct = (fator: number) => `${fator >= 0 ? '+' : '−'}${Math.round(Math.abs(fator) * 100)}%`
const vezes = (n: number) => `×${String(n).replace('.', ',')}`
const EM_TODO_LUGAR = { campo: true, reserva: true }

/** Habilidades que rendem por estar na equipe. `campo`/`reserva`: de onde agem no motor. */
const DAS_HABILIDADES: Record<string, { grupo: GrupoDeBonus; valor: string; rotulo: string; campo: boolean; reserva: boolean }> = {
  arena_trap: { grupo: 'captura', valor: '+25%', rotulo: 'Chance de captura', ...EM_TODO_LUGAR },
  shadow_tag: { grupo: 'captura', valor: '+25%', rotulo: 'Chance de captura', ...EM_TODO_LUGAR },
  magnet_pull: { grupo: 'captura', valor: '+50%', rotulo: 'Captura de POKEs de Aço', ...EM_TODO_LUGAR },
  frisk: { grupo: 'itens', valor: pct(FRISK_MULTIPLICADOR - 1), rotulo: 'Chance de item da sala', ...EM_TODO_LUGAR },
  pickup: { grupo: 'itens', valor: pct(PICKUP_CHANCE), rotulo: 'Item extra por vitória', ...EM_TODO_LUGAR },
  pickpocket: { grupo: 'itens', valor: pct(PICKPOCKET_CHANCE), rotulo: 'Cópia do item que caiu', ...EM_TODO_LUGAR },
  honey_gather: { grupo: 'itens', valor: pct(HONEY_GATHER_CHANCE), rotulo: 'Poção por vitória', ...EM_TODO_LUGAR },
  illuminate: { grupo: 'ovos', valor: pct(ILLUMINATE_FATOR_DE_RESPAWN - 1), rotulo: 'Espera até o próximo selvagem', ...EM_TODO_LUGAR },
  friend_guard: { grupo: 'combate', valor: '−25%', rotulo: 'Dano recebido', campo: false, reserva: true },
  telepathy: { grupo: 'combate', valor: '−25%', rotulo: 'Dano de golpes em área', ...EM_TODO_LUGAR },
  healer: { grupo: 'combate', valor: '30%', rotulo: 'Cura do status por turno', campo: false, reserva: true },
}
/** Arena Trap e Shadow Tag sao o mesmo bonus: a segunda nao soma. */
const MESMO_BONUS: Record<string, string> = { shadow_tag: 'arena_trap' }

function bonusDaEquipe(equipe: readonly PokeDoBonus[]): Bonus[] {
  const lista: Bonus[] = []
  const contados = new Set<string>()
  equipe.forEach((p, i) => {
    const b = p.vivo && p.trait ? DAS_HABILIDADES[p.trait] : undefined
    if (!b || !(i === 0 ? b.campo : b.reserva)) return
    const chave = MESMO_BONUS[p.trait!] ?? p.trait!
    if (contados.has(chave)) return
    contados.add(chave)
    lista.push({
      id: `trait:${chave}`, grupo: b.grupo, valor: b.valor, rotulo: b.rotulo,
      origem: [SPECIES[p.speciesId]?.name ?? p.speciesId, nomeDaTrait(p.trait) ?? p.trait!, i === 0 ? 'em campo' : 'na reserva'],
    })
  })
  const [ativo, ...banco] = equipe
  const par = (t: string | null) => t === 'plus' || t === 'minus'
  const dupla = ativo?.vivo && par(ativo.trait) ? banco.find((p) => p.vivo && par(p.trait)) : undefined
  if (dupla) {
    lista.push({
      id: 'trait:plus_minus', grupo: 'combate', valor: '+50%', rotulo: 'Ataque Especial',
      origem: [SPECIES[ativo.speciesId].name, SPECIES[dupla.speciesId].name, 'Plus e Minus'],
    })
  }
  const item = ativo ? itemSeguravel(ativo.item) : null
  const origem = item && ativo ? [item.name, SPECIES[ativo.speciesId].name] : []
  if (item?.efeito.expDoPoke) lista.push({ id: 'item:exp', grupo: 'experiencia', valor: pct(item.efeito.expDoPoke - 1), rotulo: 'EXP do POKE em campo', origem })
  if (item?.efeito.ouro) lista.push({ id: 'item:ouro', grupo: 'itens', valor: pct(item.efeito.ouro - 1), rotulo: 'Ouro por vitória', origem })
  // Item de combate: cada um faz uma coisa, entao vale a frase dele.
  if (item && !item.efeito.expDoPoke && !item.efeito.ouro) lista.push({ id: 'item:combate', grupo: 'combate', valor: '', rotulo: item.description, origem })
  return lista
}

function bonusDoProfundo(mapId: string | null | undefined): Bonus[] {
  const p = mapId ? profundoDoMapa(mapId) : null
  if (!p) return []
  const origem = ['Pesadelo Profundo']
  return [
    { id: 'profundo:exp', grupo: 'experiencia', valor: vezes(p.exp), rotulo: 'EXP do POKE e do Treinador', origem },
    { id: 'profundo:seguravel', grupo: 'itens', valor: vezes(SEGURAVEL_DO_PROFUNDO), rotulo: 'Chance de item segurável', origem },
    { id: 'profundo:raridade', grupo: 'ovos', valor: vezes(RARIDADE_DO_PROFUNDO), rotulo: 'Chance de raridade alta', origem },
  ]
}

function bonusDaProfissao(estado: EstadoDasProfissoes | null | undefined, equipe: readonly PokeDoBonus[]): Bonus[] {
  const e = efeitosDasProfissoes(estado)
  if (!e) return []
  // O motor ignora aprendiz fora da equipe ou em campo.
  const aprende = equipe.some((p, i) => i > 0 && p.uid != null && e.aprendizes.includes(p.uid))
  const isca = e.isca ? SPECIES[e.isca] : null
  const mais = (id: string, grupo: GrupoDeBonus, fator: number, rotulo: string, arvore: string): Bonus[] =>
    fator > 0 ? [{ id: `prof:${id}`, grupo, valor: pct(fator), rotulo, origem: ['Profissão', arvore] }] : []
  return [
    ...mais('captura', 'captura', e.captura - 1, 'Chance de captura', 'Pesquisador'),
    ...mais('bola', 'captura', e.recuperaBola, 'Recuperar a bola que falhou', 'Pesquisador'),
    ...mais('itens', 'itens', e.itens - 1, 'Chance de item', 'Pesquisador'),
    ...mais('expPoke', 'experiencia', e.expDoPoke - 1, 'EXP do POKE em campo', 'Mentor'),
    ...mais('expTreinador', 'experiencia', e.expDoTreinador - 1, 'EXP de Treinador', 'Mentor'),
    ...mais('aprendiz', 'experiencia', aprende ? e.expDoAprendiz : 0, 'EXP para cada aprendiz', 'Mentor'),
    ...mais('ovos', 'ovos', e.ovos - 1, 'Progresso dos ovos', 'Criador'),
    ...mais('raridade', 'ovos', e.raridade - 1, 'Chance de raridade alta', 'Pesquisador'),
    ...mais('shiny', 'ovos', e.shiny - 1, 'Chance de shiny', 'Pesquisador'),
    ...(e.segundaBola ? [{ id: 'prof:segunda', grupo: 'captura' as const, valor: '', rotulo: 'Segunda bola quando a captura falha', origem: ['Profissão', 'Pesquisador'] }] : []),
    ...(isca ? [{ id: 'prof:isca', grupo: 'ovos' as const, valor: vezes(PESO_DA_ISCA), rotulo: `Encontros de ${isca.name}`, origem: ['Profissão', 'Pesquisador'] }] : []),
  ]
}

/** Tudo o que esta valendo, menos a Especialidade (ver `bonusDeEspecialidade`). */
export function bonusAtivos(e: EntradaDosBonus): Bonus[] {
  const impulso = impulsoDoNovato(e.nivelDoTreinador)
  const exp: Bonus[] = []
  if (impulso > 1) exp.push({ id: 'impulso', grupo: 'experiencia', valor: `×${impulso}`, rotulo: 'EXP do POKE e do Treinador', origem: ['Impulso de Novato'] })
  if (multiplicadorDoRetorno(e.bonusExpAte, e.agora) > 1) {
    exp.push({ id: 'retorno', grupo: 'experiencia', valor: vezes(BONUS_DE_RETORNO), rotulo: 'EXP do POKE e do Treinador', origem: ['Presente de retorno'] })
  }
  return [...bonusDaEquipe(e.equipe), ...exp, ...bonusDoProfundo(e.mapId), ...bonusDaProfissao(e.profissoes, e.equipe)]
}

export interface BonusDeEspecialidade { tipo: (typeof ESPECIALIDADE_TYPES)[number]; nome: string; dano: number; defesa: number }

export function bonusDeEspecialidade(niveis: EspecialidadeNiveis | undefined): BonusDeEspecialidade[] {
  const emPct = (n: number | undefined) => Math.round((n ?? 0) * ESPECIALIDADE_BONUS_POR_NIVEL * 100)
  return ESPECIALIDADE_TYPES
    .map((tipo) => ({ tipo, nome: NOME_DO_TIPO[tipo], dano: emPct(niveis?.[tipo]?.dano), defesa: emPct(niveis?.[tipo]?.defesa) }))
    .filter((t) => t.dano > 0 || t.defesa > 0)
}
