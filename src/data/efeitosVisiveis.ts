// A lista UNICA de efeitos que o jogador ve num POKE em combate.
//
// Plano docs/planos/2026-12-06-buffs-debuffs-visual.md, item 3.8. Antes cada
// superficie montava a propria lista — o HUD (`StatusEffectsBar#selosDaEntidade`)
// lia status e estagios, o canvas lia so sono/confusao — e uns 15 estados vivos
// do motor (escudos, semente, preso, provocado...) nao chegavam em nenhuma das
// duas. Aqui o estado da entidade vira uma lista ordenada; o HUD e a fileira de
// etiquetas sob a barra de HP (`render/fileiraDeEfeitos.ts`) consomem a MESMA.
//
// Puro: sem React, sem canvas, sem relogio. Tudo o que ele le esta na entidade.
import type { WorldEntity } from '@/engine/types'
import { getAbility, TURNO_SEGUNDOS } from './abilities'
import { GLOSSARIO, verbeteDoStatus, type Verbete } from './glossario'
import { corDoStatus, siglaDoStatus } from './statusColors'
import { nomeDoStatus, type FonteDeEstagio, type StatDeEstagio, type StatusAtivo } from './statusEffects'
import { ROTULO_ESTAGIO, SIGLA_DE_ESTAGIO, setasDeEstagio } from './statLabels'
import { formatarEstagio, formatarVariacao, multiplicadorDoStat } from './textoDeEstagioEPrazo'

/**
 * `condicao`: VEN/QUE/PAR/SON/CON e a confusao — as que tem sigla e cor propria.
 * `atributo`: estagio de -6 a +6.
 * `controle`: o que atrapalha e nao e condicao (preso, provocado, semente...).
 * `protecao`: o que ajuda e nao e atributo (escudos, substituto, regeneracao...).
 */
export type CategoriaDeEfeito = 'condicao' | 'atributo' | 'controle' | 'protecao'
export type Polaridade = 'bom' | 'ruim'

export interface EfeitoVisivel {
  /** Chave estavel (React, memoria do prazo maximo no HUD). */
  id: string
  categoria: CategoriaDeEfeito
  polaridade: Polaridade
  /** O texto curto da etiqueta: `PAR`, `AtkF▲▲`, `Preso`. */
  sigla: string
  /** Por extenso, pro HUD: `Paralisia`, `Atk Fís`, `Reflect`. */
  nome: string
  /** Uma linha do que faz agora: `+100%`, `dano físico −50%`. Null = o nome basta. */
  detalhe: string | null
  cor: string
  /** Segundos que faltam. Null = nao passa sozinho (ate curar / fim da luta). */
  prazo: number | null
  /** De onde veio, quando o motor sabe (so estagio, hoje). */
  fontes: FonteDeEstagio[]
  verbete: Verbete
}

/** As tres cores de polaridade fora das condicoes (as condicoes usam `statusColors`). */
export const COR_SOBE = '#4ade80'
export const COR_DESCE = '#fb7185'
export const COR_PROTECAO = '#5eead4'

export const ORDEM_DOS_ESTAGIOS: StatDeEstagio[] = ['atkFis', 'atkEsp', 'def', 'defEsp', 'speed', 'accuracy', 'evasion']

function efeitoDeStatus(status: StatusAtivo): EfeitoVisivel {
  return {
    id: `status-${status.tipo}`,
    categoria: 'condicao',
    polaridade: 'ruim',
    sigla: siglaDoStatus(status.tipo),
    nome: nomeDoStatus(status.tipo),
    detalhe: null,
    cor: corDoStatus(status.tipo),
    prazo: status.turnosRestantes != null ? status.turnosRestantes * TURNO_SEGUNDOS : null,
    fontes: [],
    verbete: verbeteDoStatus(status),
  }
}

/**
 * O prazo de um atributo e o da fonte que vence POR ULTIMO: o total so volta a
 * zero quando a ultima fonte viva expira. Fonte permanente (`expiraEm: null`)
 * deixa o atributo sem prazo.
 */
function prazoDasFontes(fontes: FonteDeEstagio[]): number | null {
  if (fontes.length === 0) return null
  let maior = 0
  for (const f of fontes) {
    if (f.expiraEm == null) return null
    if (f.expiraEm > maior) maior = f.expiraEm
  }
  return maior
}

function efeitoDeEstagio(entidade: WorldEntity, stat: StatDeEstagio, valor: number): EfeitoVisivel {
  const fontes = entidade.estagiosFonte?.[stat] ?? []
  return {
    id: `estagio-${stat}`,
    categoria: 'atributo',
    polaridade: valor > 0 ? 'bom' : 'ruim',
    sigla: `${SIGLA_DE_ESTAGIO[stat]}${setasDeEstagio(valor)}`,
    nome: ROTULO_ESTAGIO[stat],
    detalhe: formatarVariacao(multiplicadorDoStat(stat, valor)),
    cor: valor > 0 ? COR_SOBE : COR_DESCE,
    prazo: prazoDasFontes(fontes),
    fontes,
    verbete: {
      ...GLOSSARIO.estagioDeAtributo,
      titulo: `${ROTULO_ESTAGIO[stat]} ${valor > 0 ? 'aumentado' : 'diminuído'} — ${formatarEstagio(stat, valor)}`,
    },
  }
}

function simples(
  id: string, categoria: 'controle' | 'protecao', nome: string, descricao: string, prazo: number | null,
  detalhe: string | null = null,
): EfeitoVisivel {
  return {
    id,
    categoria,
    polaridade: categoria === 'protecao' ? 'bom' : 'ruim',
    sigla: nome,
    nome,
    detalhe,
    cor: categoria === 'protecao' ? COR_PROTECAO : COR_DESCE,
    prazo,
    fontes: [],
    verbete: { titulo: nome, corpo: [descricao] },
  }
}

const vivo = (s: number | null | undefined): s is number => (s ?? 0) > 0

function nomeDoGolpe(id: string | null | undefined): string {
  return (id && getAbility(id)?.name) || 'O golpe'
}

/** Controle (ruim): o que atrapalha e nao e condicao. Ordem = peso no combate. */
function efeitosDeControle(e: WorldEntity): EfeitoVisivel[] {
  const lista: EfeitoVisivel[] = []
  if (e.preparando && e.preparando.uid === e.poke.uid) {
    lista.push(simples('preparando', 'protecao', 'Preparando', `Vai usar ${nomeDoGolpe(e.preparando.abilityId)} no próximo turno.`, null))
  }
  if (vivo(e.presoAte)) lista.push(simples('preso', 'controle', 'Preso', 'Não pode ser trocado por outro POKE da equipe.', e.presoAte!))
  if (vivo(e.atracaoRestante)) lista.push(simples('atracao', 'controle', 'Apaixonado', '50% de chance de não agir.', e.atracaoRestante!))
  if (e.seeded) lista.push(simples('semente', 'controle', 'Semente', 'Perde HP a cada turno, e quem plantou recupera.', null))
  if (e.curseDot) lista.push(simples('maldicao', 'controle', 'Maldição', 'Perde 1/4 do HP máximo a cada turno.', null))
  if (e.nightmareDot) lista.push(simples('pesadelo', 'controle', 'Pesadelo', 'Perde 1/4 do HP máximo a cada turno enquanto dorme.', null))
  if (vivo(e.silenciadoAte)) lista.push(simples('provocado', 'controle', 'Provocado', 'Só usa golpes de dano.', e.silenciadoAte!))
  if (vivo(e.forcedAbilityUntil) && e.forcedAbilityId) {
    lista.push(simples('repetindo', 'controle', 'Repetindo', `Só pode usar ${nomeDoGolpe(e.forcedAbilityId)}.`, e.forcedAbilityUntil!))
  }
  if (vivo(e.disabledAbilityUntil) && e.disabledAbilityId) {
    lista.push(simples('bloqueado', 'controle', 'Golpe bloqueado', `${nomeDoGolpe(e.disabledAbilityId)} não pode ser usado.`, e.disabledAbilityUntil!))
  }
  if (vivo(e.tormentedUntil)) lista.push(simples('tormento', 'controle', 'Tormento', 'Não repete o mesmo golpe duas vezes seguidas.', e.tormentedUntil!))
  if (vivo(e.embargoRestante)) lista.push(simples('embargo', 'controle', 'Embargo', 'Não pode usar itens.', e.embargoRestante!))
  return lista
}

/** Protecao (bom): o que ajuda e nao e atributo. */
function efeitosDeProtecao(e: WorldEntity): EfeitoVisivel[] {
  const lista: EfeitoVisivel[] = []
  const esc = e.escudos ?? {}
  if (vivo(esc.reflect)) lista.push(simples('reflect', 'protecao', 'Reflect', 'Dano físico recebido cai pela metade.', esc.reflect!, 'físico −50%'))
  if (vivo(esc.lightScreen)) lista.push(simples('lightScreen', 'protecao', 'Light Screen', 'Dano especial recebido cai pela metade.', esc.lightScreen!, 'especial −50%'))
  if (vivo(e.substitutoHp)) lista.push(simples('substituto', 'protecao', 'Substituto', 'Um boneco recebe os golpes no lugar dele.', null, `${Math.round(e.substitutoHp!)} HP`))
  if (vivo(esc.safeguard)) lista.push(simples('safeguard', 'protecao', 'Safeguard', 'Não recebe condições (veneno, sono...).', esc.safeguard!))
  if (vivo(esc.mist)) lista.push(simples('mist', 'protecao', 'Mist', 'O oponente não consegue reduzir os atributos dele.', esc.mist!))
  if (vivo(esc.luckyChant)) lista.push(simples('luckyChant', 'protecao', 'Lucky Chant', 'Não sofre golpe crítico.', esc.luckyChant!))
  if (vivo(esc.wideGuard)) lista.push(simples('wideGuard', 'protecao', 'Wide Guard', 'Bloqueia golpes em área.', esc.wideGuard!))
  if (e.enduraAtiva) lista.push(simples('endure', 'protecao', 'Aguentar', 'Sobrevive ao próximo golpe com 1 de HP.', null))
  if (vivo(e.regenPercent)) lista.push(simples('regeneracao', 'protecao', 'Regenerando', `Recupera 1/${Math.round(1 / e.regenPercent!)} do HP máximo a cada turno.`, null))
  if (e.imuneAoTipoVolatil && vivo(e.imuneAoTipoVolatil.restante)) {
    const levita = e.imuneAoTipoVolatil.tipo === 'GROUND'
    lista.push(simples('imuneAoTipo', 'protecao', levita ? 'Levitando' : 'Imune',
      levita ? 'Imune a golpes de Terra.' : `Imune a golpes do tipo ${e.imuneAoTipoVolatil.tipo}.`,
      e.imuneAoTipoVolatil.restante))
  }
  if (vivo(e.estagioDeCritico)) lista.push(simples('foco', 'protecao', 'Foco', 'Chance de golpe crítico maior até o fim da luta.', null))
  if (e.flashFireAtivo) lista.push(simples('flashFire', 'protecao', 'Flash Fire', 'Golpes de Fogo dele causam +50% de dano.', null))
  return lista
}

/**
 * Todos os efeitos visiveis da entidade, na ordem de importancia do plano (3.3):
 * condicao -> atributos (pela ordem fixa) -> controle -> protecao.
 *
 * A ordem e a mesma no HUD e no campo de proposito: a etiqueta que esta na
 * frente no corpo e a que esta na frente na faixa.
 */
export function efeitosVisiveis(entidade: WorldEntity | null | undefined): EfeitoVisivel[] {
  if (!entidade) return []
  const lista: EfeitoVisivel[] = []
  for (const status of [entidade.poke.status, entidade.statusVolatil]) {
    if (status) lista.push(efeitoDeStatus(status))
  }
  for (const stat of ORDEM_DOS_ESTAGIOS) {
    const valor = entidade.estagios?.[stat] ?? 0
    if (valor !== 0) lista.push(efeitoDeEstagio(entidade, stat, valor))
  }
  lista.push(...efeitosDeControle(entidade), ...efeitosDeProtecao(entidade))
  return lista
}

/** No maximo quantas etiquetas a fileira sob a barra de HP desenha, contando o `+N`. */
export const ETIQUETAS_NO_CAMPO = 4

export interface FileiraNoCampo {
  /** As etiquetas com texto: condicoes e atributos, na ordem. */
  etiquetas: EfeitoVisivel[]
  /** O resto, contado: controle, protecao e o que estourou o limite. */
  resto: { quantos: number; polaridade: Polaridade } | null
}

/**
 * O recorte da lista que vai pro campo (plano 3.3).
 *
 * So condicao e atributo ganham etiqueta com texto: sao os que tem sigla curta
 * que o jogador ja conhece (`PAR`, `AtkF▲`). Controle e protecao viram o `+N` —
 * o nome deles nao cabe em 11px, e um icone novo seria vocabulario a decorar (a
 * licao da PH-493). O nome por extenso esta a um toque, no HUD.
 */
export function fileiraNoCampo(lista: EfeitoVisivel[], limite = ETIQUETAS_NO_CAMPO): FileiraNoCampo {
  const comTexto = lista.filter((e) => e.categoria === 'condicao' || e.categoria === 'atributo')
  const outros = lista.filter((e) => e.categoria !== 'condicao' && e.categoria !== 'atributo')
  const precisaDeResto = outros.length > 0 || comTexto.length > limite
  const cabem = precisaDeResto ? Math.min(comTexto.length, limite - 1) : comTexto.length
  const etiquetas = comTexto.slice(0, cabem)
  const sobra = [...comTexto.slice(cabem), ...outros]
  if (sobra.length === 0) return { etiquetas, resto: null }
  const ruins = sobra.filter((e) => e.polaridade === 'ruim').length
  return {
    etiquetas,
    resto: { quantos: sobra.length, polaridade: ruins >= sobra.length - ruins ? 'ruim' : 'bom' },
  }
}

/** Dois ultimos turnos: a etiqueta pisca e o HUD passa a escrever os segundos. */
export const PRAZO_ACABANDO_SEGUNDOS = 2 * TURNO_SEGUNDOS

export function estaAcabando(efeito: Pick<EfeitoVisivel, 'prazo'>): boolean {
  return efeito.prazo != null && efeito.prazo <= PRAZO_ACABANDO_SEGUNDOS
}
