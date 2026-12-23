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
import { forcaDaCura } from '@/engine/cansacoDaLuta'
import type { WorldEntity, WorldState } from '@/engine/types'
import { getAbility, TURNO_SEGUNDOS } from './abilities'
import type { ElementType } from './generated/types'
import { GLOSSARIO, verbeteDoStatus, type Verbete } from './glossario'
import { nomeDoTipo } from './nomesDosTipos'
import { SPECIES } from './pokes'
import { corDoStatus, siglaDoStatus } from './statusColors'
import { nomeDoStatus, type FonteDeEstagio, type StatDeEstagio, type StatusAtivo } from './statusEffects'
import { ROTULO_ESTAGIO, SIGLA_DE_ESTAGIO, setasDeEstagio } from './statLabels'
import { descricaoDaTrait } from './traitInfo'
import { nomeDaTrait, TRAIT_ANULADA } from './traits'
import { formatarEstagio, formatarVariacao, multiplicadorDoStat } from './textoDeEstagioEPrazo'

/**
 * `condicao`: VEN/QUE/PAR/SON/CON e a confusao — as que tem sigla e cor propria.
 * `atributo`: estagio de -6 a +6.
 * `controle`: o que atrapalha e nao e condicao (preso, provocado, semente...).
 * `campo`: vale pro lugar inteiro (salas, terrenos, armadilhas) — ver `efeitosDoLugar`.
 * `protecao`: o que ajuda e nao e atributo (escudos, substituto, regeneracao...).
 */
export type CategoriaDeEfeito = 'condicao' | 'atributo' | 'controle' | 'protecao' | 'campo'
/** `neutro`: atinge os dois lados igual (Trick Room, Gravity). */
export type Polaridade = 'bom' | 'ruim' | 'neutro'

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
export const COR_NEUTRA = '#fcd34d'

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

/** O que vale pra entidade mas mora no MUNDO, nao nela. Ver `contextoDoEfeito`. */
export interface ContextoDoEfeito {
  /** Alguem tem mira garantida nela (Lock-On, Mind Reader). */
  mirado?: boolean
  /** Baton Pass guardado, a espera da troca. */
  bastao?: boolean
  /** Neutralizing Gas em campo desligou a habilidade dela. */
  gas?: boolean
  /** Habilidade condicional que esta valendo agora (Blaze, Swift Swim). */
  habilidade?: string | null
}

const vivo = (s: number | null | undefined): s is number => (s ?? 0) > 0

function nomeDoGolpe(id: string | null | undefined): string {
  return (id && getAbility(id)?.name) || 'O golpe'
}

/** Controle (ruim): o que atrapalha e nao e condicao. Ordem = peso no combate. */
function efeitosDeControle(e: WorldEntity, ctx: ContextoDoEfeito): EfeitoVisivel[] {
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
  if (forcaDaCura(e.tempoDeLuta) < 1) lista.push(simples('cansado', 'controle', 'Cansado', 'A luta se arrastou: as curas dele perdem força até parar.', null))
  if (vivo(e.curaBloqueadaAte)) lista.push(simples('curaBloqueada', 'controle', 'Sem cura', 'Golpes de cura e de dreno não recuperam HP.', e.curaBloqueadaAte!))
  if (e.perishCountdown != null) lista.push(simples('perishSong', 'controle', 'Perish Song', 'Desmaia quando a contagem acabar.', e.perishCountdown * TURNO_SEGUNDOS))
  if (e.yawnTurnos != null) lista.push(simples('bocejo', 'controle', 'Com sono', 'Dorme quando a contagem acabar.', e.yawnTurnos * TURNO_SEGUNDOS))
  if (e.revelado) {
    lista.push(simples('revelado', 'controle', 'Revelado', e.revelado === 'ghost'
      ? 'A evasão dele não conta, e golpes Normal e Lutador acertam mesmo que seja Fantasma.'
      : 'A evasão dele não conta, e golpes Psíquicos acertam mesmo que seja Sombrio.', null))
  }
  if (ctx.mirado) lista.push(simples('mirado', 'controle', 'Na mira', 'O próximo golpe de quem mirou nele acerta com certeza.', null))
  if (e.tipoForcado) lista.push(simples('tipoForcado', 'controle', `Virou ${nomeDoTipo(e.tipoForcado)}`, 'Recebe dano como se fosse só deste tipo.', null))
  if (e.poke.trait === TRAIT_ANULADA || ctx.gas) lista.push(simples('semHabilidade', 'controle', 'Sem habilidade', 'A habilidade dele não funciona.', null))
  if (e.truantDeFolga) lista.push(simples('folga', 'controle', 'De folga', 'Perde a próxima ação por causa da habilidade Truant.', null))
  lista.push(...efeitosTemporarios(e, 'controle'))
  return lista
}

/** Prazo de "ate o fim da luta" no motor e um numero enorme: na tela, sem prazo. */
const PRAZO_SEM_FIM = 900

/**
 * O texto de cada chave de `efeitosTemporarios`. Chave nova no motor sem linha
 * aqui reprova em `efeitosVisiveis.test.ts`: o desenho no corpo sem nome no HUD
 * foi a lacuna que a 9.50 deixou.
 */
const TEXTO_DO_TEMPORARIO: Record<string, ['controle' | 'protecao', string, string]> = {
  tailwind: ['protecao', 'Tailwind', 'Velocidade em dobro.'],
  unburden: ['protecao', 'Unburden', 'Comeu a Berry: Velocidade em dobro.'],
  telekinesis: ['protecao', 'Telekinesis', 'Os golpes dele não erram.'],
  helping_hand: ['protecao', 'Helping Hand', 'O próximo golpe de dano causa 50% a mais.'],
  power_trick: ['protecao', 'Power Trick', 'Ataque e Defesa trocados entre si.'],
  follow_me: ['protecao', 'Follow Me', 'Atrai os golpes de alvo único do oponente.'],
  spotlight: ['controle', 'Spotlight', 'Recebe 20% a mais de dano.'],
  imprison: ['protecao', 'Imprison', 'O oponente não usa golpes que ele também conhece.'],
  sem_fuga: ['controle', 'Encurralado', 'Fica mais fácil de capturar.'],
  ally_switch: ['protecao', 'Ally Switch', 'O próximo golpe de alvo único passa no vazio.'],
  spiky_shield: ['protecao', 'Spiky Shield', 'Bloqueia o próximo golpe e fere quem encostar.'],
  quick_guard: ['protecao', 'Quick Guard', 'Bloqueia o próximo golpe em área.'],
  magic_coat: ['protecao', 'Magic Coat', 'Devolve o próximo golpe de status.'],
  snatch: ['protecao', 'Snatch', 'Rouba o próximo aumento de atributo do oponente.'],
  grudge: ['protecao', 'Grudge', 'Quem o derrotar fica mais tempo sem repetir o golpe usado.'],
  transformado: ['protecao', 'Transformado', 'Luta com os golpes, atributos, tipos e habilidade do oponente.'],
  forewarn: ['protecao', 'Forewarn', 'O primeiro golpe do oponente causa 25% menos.'],
  anticipation: ['protecao', 'Anticipation', 'O primeiro golpe super efetivo do oponente causa metade.'],
  unnerve: ['controle', 'Unnerve', 'Não pode comer Berry nesta luta.'],
}

function efeitosTemporarios(e: WorldEntity, categoria: 'controle' | 'protecao'): EfeitoVisivel[] {
  return Object.entries(e.efeitosTemporarios ?? {}).flatMap(([chave, s]) => {
    const texto = TEXTO_DO_TEMPORARIO[chave]
    if (!vivo(s) || texto?.[0] !== categoria) return []
    return [simples(`temp-${chave}`, categoria, texto[1], texto[2], s >= PRAZO_SEM_FIM ? null : s)]
  })
}

/** Protecao (bom): o que ajuda e nao e atributo. */
function efeitosDeProtecao(e: WorldEntity, ctx: ContextoDoEfeito): EfeitoVisivel[] {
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
      levita ? 'Imune a golpes de Terra.' : `Imune a golpes do tipo ${nomeDoTipo(e.imuneAoTipoVolatil.tipo as ElementType)}.`,
      e.imuneAoTipoVolatil.restante))
  }
  if (vivo(e.estagioDeCritico)) lista.push(simples('foco', 'protecao', 'Foco', 'Chance de golpe crítico maior até o fim da luta.', null))
  if (e.flashFireAtivo) lista.push(simples('flashFire', 'protecao', 'Flash Fire', 'Golpes de Fogo dele causam +50% de dano.', null))
  if (e.protegida) lista.push(simples('protegido', 'protecao', 'Protegido', 'Bloqueia o próximo golpe recebido.', null))
  if (e.proximoGolpeCriticoGarantido) lista.push(simples('criticoCerto', 'protecao', 'Crítico certo', 'O próximo golpe de dano sai crítico.', null))
  if (e.destinyBondAtiva) lista.push(simples('destinyBond', 'protecao', 'Destiny Bond', 'Se for derrotado, derruba junto quem o atacou.', null))
  if (ctx.bastao) lista.push(simples('bastao', 'protecao', 'Baton Pass', 'O próximo POKE da equipe entra com os atributos guardados.', null))
  // Transform ja diz tudo de uma vez: golpes, atributos, tipos e habilidade.
  if (!vivo(e.efeitosTemporarios?.transformado)) {
    const tipo = e.tiposEmBatalha?.[0]
    if (e.golpesCopiados) lista.push(simples('golpesCopiados', 'protecao', 'Golpe copiado', 'Usa um golpe copiado do oponente até o fim da luta.', null))
    if (e.razaoDeAtributos) lista.push(simples('atributosDivididos', 'protecao', 'Atributos divididos', 'Atributos na média entre ele e o oponente até o fim da luta.', null))
    if (tipo && !e.tipoForcado && tipo !== SPECIES[e.poke.speciesId]?.type) {
      lista.push(simples('tipoEmBatalha', 'protecao', `Tipo ${nomeDoTipo(tipo)}`, 'Ataca e defende com este tipo até mudar de novo ou a luta acabar.', null))
    }
    if (e.traitOriginal !== undefined && e.poke.trait !== TRAIT_ANULADA) {
      lista.push(simples('habilidadeTrocada', 'protecao', 'Habilidade trocada', 'Luta com outra habilidade até o fim da luta.', null, nomeDaTrait(e.poke.trait)))
    }
  }
  lista.push(...efeitosTemporarios(e, 'protecao'))
  if (ctx.habilidade) lista.push(simples('habilidade', 'protecao', nomeDaTrait(ctx.habilidade) ?? ctx.habilidade, descricaoDaTrait(ctx.habilidade), null))
  return lista
}

/**
 * Todos os efeitos visiveis da entidade, na ordem de importancia do plano (3.3):
 * condicao -> atributos (pela ordem fixa) -> controle -> protecao.
 *
 * A ordem e a mesma no HUD e no campo de proposito: a etiqueta que esta na
 * frente no corpo e a que esta na frente na faixa.
 */
export function efeitosVisiveis(entidade: WorldEntity | null | undefined, ctx: ContextoDoEfeito = {}): EfeitoVisivel[] {
  if (!entidade) return []
  const lista: EfeitoVisivel[] = []
  for (const status of [entidade.poke.status, entidade.statusVolatil]) {
    if (status) lista.push(efeitoDeStatus(status))
  }
  for (const stat of ORDEM_DOS_ESTAGIOS) {
    const valor = entidade.estagios?.[stat] ?? 0
    if (valor !== 0) lista.push(efeitoDeEstagio(entidade, stat, valor))
  }
  lista.push(...efeitosDeControle(entidade, ctx), ...efeitosDeProtecao(entidade, ctx))
  return lista
}

// --- o lugar --------------------------------------------------------------------

/** Salas e terrenos com prazo (`trickRoomRestante` e `world.campo`): valem pros dois lados. */
const TEXTO_DO_CAMPO: Record<string, [string, string]> = {
  trick_room: ['Trick Room', 'Quem tem menos Velocidade age primeiro.'],
  gravity: ['Gravity', 'Todos os golpes ficam bem mais precisos.'],
  magic_room: ['Magic Room', 'Nenhum item segurado funciona.'],
  wonder_room: ['Wonder Room', 'Defesa e Defesa Especial trocadas entre si, para todos.'],
  grassy_terrain: ['Grassy Terrain', 'Todos curam 1/16 do HP por turno, e golpes de Planta causam 30% a mais.'],
  electric_terrain: ['Electric Terrain', 'Ninguém adormece, e golpes Elétricos causam 30% a mais.'],
  water_sport: ['Water Sport', 'Golpes de Fogo causam metade do dano.'],
  mud_sport: ['Mud Sport', 'Golpes Elétricos causam metade do dano.'],
  ion_deluge: ['Ion Deluge', 'Golpes do tipo Normal viram Elétricos.'],
}

/** Fracao do HP por camada de Spikes: a mesma conta de `aplicarHazardsAoInimigo`. */
const DANO_DOS_SPIKES = ['', '1/8', '1/6', '1/4']

/**
 * O que esta valendo no CHAO: a terceira fileira do HUD. As armadilhas so ferem
 * o inimigo que entra (o motor nao planta do lado do jogador), entao sao boas.
 */
export function efeitosDoLugar(world: Pick<WorldState, 'campo' | 'trickRoomRestante' | 'enemyHazards'>): EfeitoVisivel[] {
  const lista: EfeitoVisivel[] = []
  const por = (id: string, nome: string, descricao: string, polaridade: Polaridade, prazo: number | null, detalhe: string | null = null) => {
    lista.push({ ...simples(`campo-${id}`, 'protecao', nome, descricao, prazo, detalhe), categoria: 'campo', polaridade, cor: polaridade === 'bom' ? COR_PROTECAO : COR_NEUTRA })
  }
  for (const [id, s] of Object.entries({ trick_room: world.trickRoomRestante, ...world.campo })) {
    const texto = TEXTO_DO_CAMPO[id]
    if (vivo(s) && texto) por(id, texto[0], texto[1], 'neutro', s)
  }
  const h = world.enemyHazards
  if (h) {
    if (h.spikes > 0) por('spikes', 'Spikes', `O próximo inimigo a entrar perde ${DANO_DOS_SPIKES[Math.min(3, h.spikes)]} do HP. Quem voa não é atingido.`, 'bom', null, `${h.spikes}/3`)
    if (h.toxicSpikes > 0) por('toxic_spikes', 'Toxic Spikes', 'O próximo inimigo a entrar fica envenenado. Quem voa não é atingido.', 'bom', null)
    if (h.stealthRock) por('stealth_rock', 'Stealth Rock', 'O próximo inimigo a entrar leva dano de Pedra. Quem voa não é atingido.', 'bom', null)
    if (h.stickyWeb) por('sticky_web', 'Sticky Web', 'O próximo inimigo a entrar fica mais lento. Quem voa não é atingido.', 'bom', null)
  }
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
