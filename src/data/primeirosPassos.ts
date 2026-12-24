// "Jornada do Novato" (24/12/2026): os objetivos das primeiras horas, em 5
// capítulos. Substitui a cadeia de 10 "Primeiros Passos" (10/10/2026) e herda o
// nome interno, a tabela e as chaves `passo:<id>` dela.
//
// POR QUE MUDOU: a cadeia antiga só pagava em ordem, e a ordem não era a do
// jogo. O passo do Lord do Campo Aberto levava ~30 min e segurava prêmios que o
// jogador já tinha cumprido (9 de 27 contas pararam nele); o do estágio 2
// segurava os três últimos e o Mercado.
//
// AS REGRAS DO DESENHO:
//  - Coleta FORA DE ORDEM: qualquer objetivo cumprido paga na hora. A ordem só
//    decide o que a HUD aponta.
//  - Recompensa paga pelo SERVIDOR (`reivindicar_objetivo`). Por isso só entra
//    objetivo que o servidor consegue conferir no save: "abriu a Mochila" não
//    paga nada, porque o cliente poderia mentir.
//  - A RPC tem as MESMAS condições e recompensas escritas em SQL, e
//    `primeirosPassos.test.ts` lê a migration e reprova se divergirem.
//  - Objetivo que já existia mantém id e prêmio: conta antiga não recebe duas
//    vezes. Objetivo novo tem id novo. O `nivel_5` saiu (o inicial nasce Lv 5).
import { BIOMAS } from './biomas'
import { evolutionStage } from './evolutionStage'
import { maiorEstagioLimpo, type ProgressoPorBioma } from './progressoDeBioma'
import type { EspecialidadeNiveis } from './especialidades'
import type { PokeInstance } from './pokes'
import type { PokedexKillCount, TrainerInfo } from '@/stores/gameStateDefaults'

/** O recorte do save que a cadeia lê. */
export interface EstadoDosPassos {
  pokedexKills: Record<string, PokedexKillCount>
  team: PokeInstance[]
  bagPokes: PokeInstance[]
  biomaProgress: ProgressoPorBioma
  missoesReivindicadas: Record<string, boolean>
  contratosEntregues?: number
  especialidades: EspecialidadeNiveis
  trainer: TrainerInfo
}

export interface RecompensaDoPasso {
  ouro: number
  itens: { itemId: string; quantidade: number }[]
  /** Só o Diário paga diamantes (01/12/2026). */
  diamantes?: number
}

/** Tela que o passo pede para abrir (a seta aponta o botão dela). */
export type DestinoDoPasso = 'hunts' | 'equipe' | 'mochila' | 'tasks' | 'especialidades' | 'auto'

export type NumeroDoCapitulo = 1 | 2 | 3 | 4 | 5

export interface PassoDef {
  id: string
  capitulo: NumeroDoCapitulo
  /** O verbo que a HUD mostra: curto, uma ação. */
  titulo: string
  /** Onde e como, em uma frase. */
  dica: string
  /** A dica de quando o jogador já está caçando ("abra Hunt" não serve mais). */
  dicaEmCampo?: string
  /** A dica de quem está caçando na Rota 46 e precisa sair dela. */
  dicaNaRota46?: string
  alvo: number
  atual: (s: EstadoDosPassos) => number
  /** Lê `bagPokes`, que só vem quando alguém pede (mochilaStore). */
  contaAMochila?: true
  recompensa: RecompensaDoPasso
  destino?: DestinoDoPasso
  /** Cumpre-se em qualquer caçada: quem já está em campo não precisa ir a lugar nenhum. */
  qualquerCacada?: true
}

export interface CapituloDef {
  numero: NumeroDoCapitulo
  titulo: string
  /** O que o professor Carvalho diz ao abrir o capítulo. */
  fala: string
}

export const CAPITULOS: readonly CapituloDef[] = [
  { numero: 1, titulo: 'Primeiros Passos', fala: 'Toda grande jornada começa com a primeira vitória e a primeira captura.' },
  { numero: 2, titulo: 'Colecionador da Rota 46', fala: 'Conheça os POKEs da Rota 46. Quando eles ficarem fáceis demais, siga em frente!' },
  { numero: 3, titulo: 'O primeiro Lord', fala: 'Todo bioma termina num Lord. Treine, leve o tipo certo e desafie o seu.' },
  { numero: 4, titulo: 'Evolução', fala: 'Evoluir deixa um POKE muito mais forte. Quero ver o seu mudar de forma!' },
  { numero: 5, titulo: 'Treinador de verdade', fala: 'Equipe completa, biomas novos e desafios maiores. Mostre do que você é capaz.' },
]

/**
 * O elenco da Rota 46. Escrito aqui, e não lido de `MAPS`, para este arquivo não
 * puxar o mundo inteiro; o teste compara com a hunt e com a RPC.
 */
export const ESPECIES_DA_ROTA_46: readonly string[] = [
  'sentret', 'hoothoot', 'rattata', 'pidgey', 'caterpie', 'weedle', 'zigzagoon', 'poochyena', 'wurmple',
]
/** Id da hunt inicial (o `STARTER_HUNT_ID` de `huntSpawnOverrides`). */
export const HUNT_ROTA_46 = 'route_46'

const vitorias = (k: PokedexKillCount | undefined) => (k?.normal ?? 0) + (k?.shiny ?? 0)
const totalDeAbates = (s: EstadoDosPassos) =>
  Object.values(s.pokedexKills).reduce((n, k) => n + vitorias(k), 0)
const biomasCom = (s: EstadoDosPassos, estagio: number) =>
  BIOMAS.filter(b => maiorEstagioLimpo(s.biomaProgress, b.chave) >= estagio).length
const maiorNivelDaEquipe = (s: EstadoDosPassos) => Math.max(0, ...s.team.map(p => p.level))
const evoluiu = (p: PokeInstance) => evolutionStage(p.speciesId) >= 2

export const PRIMEIROS_PASSOS: PassoDef[] = [
  // --- Capítulo 1 -----------------------------------------------------------
  {
    id: 'primeiros_abates',
    capitulo: 1,
    titulo: 'Vença 10 selvagens',
    dica: 'Abra Hunt e entre na Rota 46: seu POKE luta sozinho.',
    dicaEmCampo: 'Deixe rodando: seu POKE procura e enfrenta os selvagens sozinho.',
    alvo: 10,
    atual: totalDeAbates,
    recompensa: { ouro: 500, itens: [{ itemId: 'poke_ball', quantidade: 50 }] },
    destino: 'hunts',
    qualquerCacada: true,
  },
  {
    id: 'primeira_captura',
    capitulo: 1,
    titulo: 'Capture um POKE',
    dica: 'O Auto-Catch joga uma bola em cada selvagem vencido. Confira no botão de robô se ele está ligado.',
    alvo: 2,
    // O inicial conta como 1: "capturou" é ter um segundo POKE em qualquer lugar.
    atual: s => s.team.length + s.bagPokes.length,
    contaAMochila: true,
    recompensa: { ouro: 0, itens: [{ itemId: 'great_ball', quantidade: 25 }] },
    destino: 'auto',
  },
  {
    id: 'equipe_de_dois',
    capitulo: 1,
    titulo: 'Coloque um 2º POKE na Equipe',
    dica: 'Abra Equipe e traga o capturado da Mochila. Quem está na reserva entra quando o da frente cai.',
    alvo: 2,
    atual: s => s.team.length,
    recompensa: { ouro: 1000, itens: [{ itemId: 'super_potion', quantidade: 10 }] },
    destino: 'equipe',
  },
  {
    id: 'treinador_5',
    capitulo: 1,
    titulo: 'Chegue ao Lv 5 de Treinador',
    dica: 'Você ganha EXP junto com o POKE em toda vitória. Deixe a caçada rodando.',
    alvo: 5,
    atual: s => s.trainer.level,
    recompensa: { ouro: 1000, itens: [{ itemId: 'super_potion', quantidade: 10 }] },
    destino: 'hunts',
    qualquerCacada: true,
  },
  // --- Capítulo 2 -----------------------------------------------------------
  {
    id: 'cinco_especies',
    capitulo: 2,
    titulo: 'Vença 5 espécies diferentes',
    dica: 'A Rota 46 tem 9 espécies. Continue caçando até enfrentar 5 delas.',
    alvo: 5,
    atual: s => Object.values(s.pokedexKills).filter(k => vitorias(k) > 0).length,
    recompensa: { ouro: 1000, itens: [{ itemId: 'great_ball', quantidade: 25 }] },
    destino: 'hunts',
    qualquerCacada: true,
  },
  {
    id: 'nivel_8',
    capitulo: 2,
    titulo: 'Leve um POKE ao Lv 8',
    dica: 'Cada vitória dá EXP. Deixe a caçada rodando.',
    alvo: 8,
    atual: maiorNivelDaEquipe,
    recompensa: { ouro: 0, itens: [{ itemId: 'super_potion', quantidade: 15 }] },
    destino: 'hunts',
    qualquerCacada: true,
  },
  {
    id: 'sair_da_rota',
    capitulo: 2,
    titulo: 'Vença 3 selvagens que não vivem na Rota 46',
    dica: 'Abra Hunt e escolha um bioma: Fogo vai bem na Mata, Água no Marinho, Planta nas Águas Interiores.',
    dicaNaRota46: 'A Rota 46 ficou pequena: aqui quase não há mais EXP. Abra Hunt e escolha um bioma: Fogo vai bem na Mata, Água no Marinho, Planta nas Águas Interiores.',
    alvo: 3,
    atual: s => Object.entries(s.pokedexKills)
      .reduce((n, [id, k]) => n + (ESPECIES_DA_ROTA_46.includes(id) ? 0 : vitorias(k)), 0),
    recompensa: { ouro: 1500, itens: [{ itemId: 'poke_ball', quantidade: 50 }] },
    destino: 'hunts',
  },
  // --- Capítulo 3 -----------------------------------------------------------
  {
    id: 'treinador_10',
    capitulo: 3,
    titulo: 'Chegue ao Lv 10 de Treinador',
    dica: 'O treinador ganha EXP junto com o POKE em toda vitória.',
    alvo: 10,
    atual: s => s.trainer.level,
    recompensa: { ouro: 0, itens: [{ itemId: 'ultra_ball', quantidade: 50 }] },
    destino: 'hunts',
    qualquerCacada: true,
  },
  {
    id: 'nivel_12',
    capitulo: 3,
    titulo: 'Leve um POKE ao Lv 12',
    dica: 'Selvagens de bioma dão mais EXP que os da Rota 46. Com Lv 12 o primeiro Lord fica ao seu alcance.',
    alvo: 12,
    atual: maiorNivelDaEquipe,
    recompensa: { ouro: 1500, itens: [{ itemId: 'revive', quantidade: 3 }] },
    destino: 'hunts',
    qualquerCacada: true,
  },
  {
    id: 'primeiro_lord',
    capitulo: 3,
    titulo: 'Vença o seu primeiro Lord',
    dica: 'Entre no estágio 1 de um bioma e limpe as salas. O último chefe é o Lord.',
    dicaNaRota46: 'A Rota 46 não tem Lord. Abra Hunt, entre no estágio 1 de um bioma e limpe as salas.',
    alvo: 1,
    // Qualquer bioma (era só o Campo Aberto): cada inicial tem o seu melhor começo.
    atual: s => Math.min(1, biomasCom(s, 1)),
    recompensa: { ouro: 2500, itens: [{ itemId: 'ultra_ball', quantidade: 25 }] },
    destino: 'hunts',
  },
  // --- Capítulo 4 -----------------------------------------------------------
  {
    id: 'equipe_de_quatro',
    capitulo: 4,
    titulo: 'Tenha 4 POKEs na Equipe',
    dica: 'Abra Equipe e traga da Mochila POKEs de tipos diferentes.',
    alvo: 4,
    atual: s => s.team.length,
    recompensa: { ouro: 2000, itens: [{ itemId: 'hyper_potion', quantidade: 10 }] },
    destino: 'equipe',
  },
  {
    id: 'primeira_evolucao',
    capitulo: 4,
    titulo: 'Evolua um POKE',
    dica: 'Na Equipe, um POKE no nível certo mostra o botão Evoluir.',
    alvo: 1,
    atual: s => (s.team.some(evoluiu) || s.bagPokes.some(evoluiu) ? 1 : 0),
    contaAMochila: true,
    recompensa: { ouro: 4000, itens: [{ itemId: 'revive', quantidade: 5 }] },
    destino: 'equipe',
  },
  {
    id: 'dois_biomas',
    capitulo: 4,
    titulo: 'Vença o 1º Lord em 2 biomas',
    dica: 'Escolha um segundo bioma em Hunt e limpe o estágio 1 dele.',
    alvo: 2,
    atual: s => biomasCom(s, 1),
    recompensa: { ouro: 3000, itens: [{ itemId: 'ultra_ball', quantidade: 25 }] },
    destino: 'hunts',
  },
  // --- Capítulo 5 -----------------------------------------------------------
  // A equipe cheia vem primeiro e o estágio 2 por último: na simulação ele é o
  // degrau mais alto da jornada, e uma equipe de seis é o que ajuda a subi-lo.
  {
    id: 'equipe_de_seis',
    capitulo: 5,
    titulo: 'Complete a Equipe com 6 POKEs',
    dica: 'Traga POKEs da Mochila até encher as 6 vagas. Quando um cai, o próximo entra.',
    alvo: 6,
    atual: s => s.team.length,
    recompensa: { ouro: 5000, itens: [{ itemId: 'max_revive', quantidade: 5 }] },
    destino: 'equipe',
  },
  {
    id: 'primeira_especialidade',
    capitulo: 5,
    titulo: 'Invista numa Especialidade',
    dica: 'Especialidades dão dano ou defesa a um tipo inteiro. Cada nível pede feitos com POKEs do tipo e custa ouro e Stones.',
    alvo: 1,
    atual: s => Object.values(s.especialidades).reduce((n, e) => n + (e?.dano ?? 0) + (e?.defesa ?? 0), 0),
    recompensa: { ouro: 2000, itens: [{ itemId: 'great_ball', quantidade: 50 }] },
    destino: 'especialidades',
  },
  {
    id: 'treinador_20',
    capitulo: 5,
    titulo: 'Chegue ao Lv 20 de Treinador',
    dica: 'O treinador ganha EXP junto com o POKE em toda vitória.',
    alvo: 20,
    atual: s => s.trainer.level,
    recompensa: { ouro: 3000, itens: [{ itemId: 'ultra_ball', quantidade: 50 }] },
    destino: 'hunts',
    qualquerCacada: true,
  },
  {
    id: 'tres_biomas',
    capitulo: 5,
    titulo: 'Vença o 1º Lord em 3 biomas',
    dica: 'Cada bioma tem tipos diferentes de POKE. Variar monta uma equipe que cobre fraquezas.',
    alvo: 3,
    atual: s => biomasCom(s, 1),
    recompensa: { ouro: 6000, itens: [{ itemId: 'max_revive', quantidade: 5 }] },
    destino: 'hunts',
  },
  {
    id: 'estagio_2',
    capitulo: 5,
    titulo: 'Limpe o estágio 2 de um bioma',
    dica: 'Vencer um Lord abre o estágio seguinte daquele bioma.',
    alvo: 1,
    atual: s => Math.min(1, biomasCom(s, 2)),
    recompensa: { ouro: 3000, itens: [{ itemId: 'ultra_ball', quantidade: 50 }] },
    destino: 'hunts',
  },
]

/** Antes do 1º passo o lugar do jogador é a Rota 46, e não um bioma. */
export function aindaNaRota46(pokedexKills: Record<string, PokedexKillCount>): boolean {
  return totalDeAbates({ pokedexKills } as EstadoDosPassos) < PRIMEIROS_PASSOS[0].alvo
}

/** A dica que serve onde o jogador está (`mapaAtual` nulo = fora de caçada). */
export function dicaDoPasso(p: PassoDef, mapaAtual: string | null): string {
  if (mapaAtual == null) return p.dica
  return (mapaAtual === HUNT_ROTA_46 && p.dicaNaRota46) || p.dicaEmCampo || p.dica
}

/** O botão "Ir" ajuda? Não, se basta continuar a caçada que já está rodando. */
export function precisaIr(p: PassoDef, mapaAtual: string | null): boolean {
  return !!p.destino && !(p.qualquerCacada && mapaAtual != null)
}

/** Chave em `recompensa_concedida` — a mesma que a RPC grava. */
export const chaveDoPasso = (id: string) => `passo:${id}`

/** Um objetivo com o progresso e o lugar dele no capítulo. */
export interface ObjetivoAndando {
  passo: PassoDef
  progresso: number
  pronto: boolean
  coletado: boolean
  /** Posição dentro do capítulo, a partir de 1. */
  posicao: number
  /** Quantos objetivos o capítulo tem. */
  total: number
}

export interface SituacaoDosPassos {
  /** Primeiro objetivo ainda não coletado, na ordem; `null` quando a jornada acabou. */
  atual: PassoDef | null
  indice: number
  progresso: number
  pronto: boolean
  /** Cumpridos e não coletados, de qualquer capítulo. */
  prontos: PassoDef[]
  /** O que a HUD mostra: um pronto, se houver; senão, o atual. */
  destaque: ObjetivoAndando | null
}

const doCapitulo = (n: number) => PRIMEIROS_PASSOS.filter(p => p.capitulo === n)

function andamento(p: PassoDef, s: EstadoDosPassos, reivindicados: ReadonlySet<string>): ObjetivoAndando {
  const irmaos = doCapitulo(p.capitulo)
  const coletado = reivindicados.has(p.id)
  const progresso = coletado ? p.alvo : Math.min(p.alvo, p.atual(s))
  return { passo: p, progresso, coletado, pronto: !coletado && progresso >= p.alvo, posicao: irmaos.indexOf(p) + 1, total: irmaos.length }
}

/** Só o objetivo atual, sem medir os outros: é o que os botões da HUD leem a cada vitória. */
export function passoAtual(s: EstadoDosPassos, reivindicados: ReadonlySet<string>): { atual: PassoDef | null; pronto: boolean } {
  const atual = PRIMEIROS_PASSOS.find(p => !reivindicados.has(p.id)) ?? null
  return { atual, pronto: !!atual && atual.atual(s) >= atual.alvo }
}

/** Objetivos cumpridos e ainda não coletados, na ordem da jornada. */
export function objetivosProntos(s: EstadoDosPassos, reivindicados: ReadonlySet<string>): PassoDef[] {
  return PRIMEIROS_PASSOS.filter(p => !reivindicados.has(p.id) && p.atual(s) >= p.alvo)
}

export function situacaoDosPassos(s: EstadoDosPassos, reivindicados: ReadonlySet<string>): SituacaoDosPassos {
  const indice = PRIMEIROS_PASSOS.findIndex(p => !reivindicados.has(p.id))
  if (indice === -1) {
    return { atual: null, indice: PRIMEIROS_PASSOS.length, progresso: 0, pronto: false, prontos: [], destaque: null }
  }
  const atual = PRIMEIROS_PASSOS[indice]
  const { progresso, pronto } = andamento(atual, s, reivindicados)
  const prontos = objetivosProntos(s, reivindicados)
  return { atual, indice, progresso, pronto, prontos, destaque: andamento(prontos[0] ?? atual, s, reivindicados) }
}

export interface CapituloAndando {
  capitulo: CapituloDef
  objetivos: ObjetivoAndando[]
  coletados: number
  completo: boolean
}

/** Os cinco capítulos com o andamento de cada objetivo. */
export function situacaoDosCapitulos(s: EstadoDosPassos, reivindicados: ReadonlySet<string>): CapituloAndando[] {
  return CAPITULOS.map(capitulo => {
    const objetivos = doCapitulo(capitulo.numero).map(p => andamento(p, s, reivindicados))
    const coletados = objetivos.filter(o => o.coletado).length
    return { capitulo, objetivos, coletados, completo: coletados === objetivos.length }
  })
}

/** Capítulos que a coleta de `novos` fechou (nenhum deles estava completo antes). */
export function capitulosFechadosPor(novos: readonly string[], antes: ReadonlySet<string>): NumeroDoCapitulo[] {
  const depois = new Set([...antes, ...novos])
  return CAPITULOS.map(c => c.numero).filter(n => {
    const ids = doCapitulo(n).map(p => p.id)
    return ids.every(id => depois.has(id)) && !ids.every(id => antes.has(id))
  })
}

/**
 * Tudo coletado? Por id, e não por contagem: a conta antiga tem `passo:nivel_5` e
 * `passo:primeira_missao`, que não existem mais e somariam a mais.
 */
export function jornadaConcluida(reivindicados: ReadonlySet<string>): boolean {
  return PRIMEIROS_PASSOS.every(p => reivindicados.has(p.id))
}

/** O passo foi cumprido (reivindicado ou com a condição atendida no save)? */
export function passoCumprido(id: string, s: EstadoDosPassos, reivindicados: ReadonlySet<string>): boolean {
  if (reivindicados.has(id)) return true
  const p = PRIMEIROS_PASSOS.find(x => x.id === id)
  return !!p && p.atual(s) >= p.alvo
}
