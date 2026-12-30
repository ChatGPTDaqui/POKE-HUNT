// Profissoes (29/12/2026): tres arvores de talentos compradas com ouro. Decisoes
// em docs/planos/2026-12-29-profissoes-brainstorm.md.
//
// Este arquivo e a fonte dos NUMEROS. O servidor repete catalogo, precos e provas
// na migration `profissoes`; `profissoes.test.ts` compara os dois lados.
//
// Nenhum talento da forca de combate: PvP e ginasio nunca leem isto.

export type ArvoreId = 'mentor' | 'criador' | 'pesquisador'
export type Camada = 1 | 2 | 3

export interface Talento {
  id: string
  nome: string
  camada: Camada
  max: number
  /** Marco (35%, 60%, 100%): um nivel so, muda uma regra. */
  marco?: true
  /** O que o talento da no nivel `n`. */
  efeito: (n: number) => string
}

export interface Prova { texto: string; alvo: number }

export interface Arvore {
  id: ArvoreId
  nome: string
  lema: string
  talentos: readonly Talento[]
  /** Uma por camada; libera o marco dela. */
  provas: readonly [Prova, Prova, Prova]
  /** Um por marco. */
  titulos: readonly [string, string, string]
}

const t = (id: string, nome: string, camada: Camada, max: number, efeito: Talento['efeito']): Talento => ({ id, nome, camada, max, efeito })
const marco = (id: string, nome: string, camada: Camada, texto: string): Talento => ({ id, nome, camada, max: 1, marco: true, efeito: () => texto })

/** Dias de prova diaria antes do ultimo marco. */
export const DIAS_DA_PROVA_FINAL = 7

export const ARVORES: readonly Arvore[] = [
  {
    id: 'mentor', nome: 'Mentor', lema: 'Um segundo POKE aprende só de assistir.',
    talentos: [
      t('m_licao', 'Lição', 1, 8, (n) => `O aprendiz recebe ${4 + n}% da EXP de cada vitória.`),
      t('m_caderno', 'Caderno de campo', 1, 6, (n) => `O aprendiz recebe ${n * 15}% da parte dele no baú offline.`),
      t('m_exemplo', 'Exemplo', 1, 6, (n) => `+${n}% de EXP para o POKE em campo.`),
      marco('m_pratica', 'Aula prática', 1, 'As vitórias também contam para o Domínio da família do aprendiz.'),
      t('m_licao2', 'Lição avançada', 2, 7, (n) => `+${n}% da EXP para o aprendiz.`),
      t('m_tutoria', 'Tutoria', 2, 7, (n) => `+${n * 2}% de EXP para o Treinador.`),
      marco('m_olhar', 'Olhar atento', 2, 'As vitórias também contam para os tipos do aprendiz, em Contratos de Uso e Especialidades.'),
      t('m_licao3', 'Lição de mestre', 3, 6, (n) => `+${n}% da EXP para o aprendiz.`),
      t('m_exemplo2', 'Exemplo vivo', 3, 9, (n) => `+${n}% de EXP para o POKE em campo.`),
      t('m_estudo', 'Estudo em casa', 3, 8, (n) => `+${n * 2}% de EXP no baú offline para o POKE em campo.`),
      marco('m_turma', 'Turma', 3, 'Um segundo aprendiz, com a mesma EXP do primeiro.'),
    ],
    provas: [
      { texto: 'Vença 300 batalhas com um aprendiz', alvo: 300 },
      { texto: 'Faça os aprendizes ganharem 40 níveis', alvo: 40 },
      { texto: 'Em 7 dias diferentes, vença 150 batalhas com um aprendiz', alvo: DIAS_DA_PROVA_FINAL },
    ],
    titulos: ['Monitor', 'Mentor', 'Mestre da Academia'],
  },
  {
    id: 'criador', nome: 'Criador', lema: 'Ovos melhores, mais rápidos e do seu jeito.',
    talentos: [
      t('c_ninho', 'Ninho aquecido', 1, 8, (n) => `Cada vitória adianta os ovos da equipe em mais ${n * 5}%.`),
      t('c_linhagem', 'Boa linhagem', 1, 6, (n) => `IV mínimo do POKE que nasce: ${15 + n}.`),
      t('c_oculta', 'Dom raro', 1, 6, (n) => `Chance de nascer com a habilidade oculta: ${5 + n * 3}%.`),
      marco('c_temperamento', 'Temperamento', 1, 'Você escolhe a natureza do POKE que nasce.'),
      t('c_nobreza', 'Nobreza', 2, 7, (n) => `+${n * 5}% de chance de nascer em cada raridade mais alta.`),
      t('c_sorte', 'Ovo da sorte', 2, 7, (n) => `+${n * 5}% na chance de nascer shiny.`),
      marco('c_heranca', 'Herança', 2, 'Você escolhe um IV que nasce no máximo (31).'),
      t('c_ninho2', 'Berçário', 3, 8, (n) => `Cada vitória adianta os ovos da equipe em mais ${n * 5}%.`),
      t('c_nobreza2', 'Sangue nobre', 3, 8, (n) => `+${n * 5}% de chance de nascer em cada raridade mais alta.`),
      t('c_sorte2', 'Estrela da sorte', 3, 7, (n) => `+${n * 5}% na chance de nascer shiny.`),
      marco('c_pura', 'Linhagem pura', 3, 'O primeiro ovo de cada dia nasce com três IVs no máximo (31).'),
    ],
    provas: [
      { texto: 'Choque 1 ovo', alvo: 1 },
      { texto: 'Choque 5 ovos', alvo: 5 },
      { texto: 'Em 7 dias diferentes, vença 150 batalhas com um ovo na equipe', alvo: DIAS_DA_PROVA_FINAL },
    ],
    titulos: ['Cuidador', 'Criador', 'Guardião da Linhagem'],
  },
  {
    id: 'pesquisador', nome: 'Pesquisador', lema: 'Capture mais, encontre o que é raro.',
    talentos: [
      t('p_arremesso', 'Arremesso estudado', 1, 8, (n) => `+${n * 2}% na chance de captura.`),
      t('p_bola', 'Bola recuperada', 1, 6, (n) => `${n * 5}% de chance de recuperar a bola que falhou.`),
      t('p_coleta', 'Coleta de campo', 1, 6, (n) => `+${n * 3}% na chance de itens caírem.`),
      marco('p_segunda', 'Segunda chance', 1, 'Se a captura falhar, joga outra bola igual na hora.'),
      t('p_faro', 'Faro', 2, 7, (n) => `+${n}% de selvagens de raridade maior.`),
      t('p_arremesso2', 'Mão firme', 2, 7, (n) => `+${n * 2}% na chance de captura.`),
      marco('p_isca', 'Isca', 2, 'Escolha uma espécie: ela aparece 3 vezes mais onde vive.'),
      t('p_faro2', 'Faro apurado', 3, 8, (n) => `+${n}% de selvagens de raridade maior.`),
      t('p_coleta2', 'Expedição', 3, 8, (n) => `+${n * 3}% na chance de itens caírem.`),
      t('p_bola2', 'Bolsa de campo', 3, 7, (n) => `+${n * 5}% de chance de recuperar a bola que falhou.`),
      marco('p_amuleto', 'Amuleto Shiny', 3, 'Selvagens têm o dobro da chance de ser shiny.'),
    ],
    provas: [
      { texto: 'Capture 40 POKEs', alvo: 40 },
      { texto: 'Capture 200 POKEs', alvo: 200 },
      { texto: 'Em 7 dias diferentes, capture 15 POKEs', alvo: DIAS_DA_PROVA_FINAL },
    ],
    titulos: ['Assistente', 'Pesquisador', 'Professor'],
  },
]

export const ARVORE_POR_ID = Object.fromEntries(ARVORES.map((a) => [a.id, a])) as Record<ArvoreId, Arvore>
const ARVORE_DO_TALENTO = new Map(ARVORES.flatMap((a) => a.talentos.map((x) => [x.id, a] as const)))
export const arvoreDoTalento = (id: string): Arvore | null => ARVORE_DO_TALENTO.get(id) ?? null

export const PONTOS_POR_ARVORE = 60
export const PORCENTO_DO_MARCO: Record<Camada, number> = { 1: 35, 2: 60, 3: 100 }

// ------------------------------------------------------------ estado do jogador

export type AtributoDeIv = 'hp' | 'atk_fis' | 'atk_esp' | 'def' | 'def_esp' | 'speed'
export const ATRIBUTOS_DE_IV: readonly AtributoDeIv[] = ['hp', 'atk_fis', 'atk_esp', 'def', 'def_esp', 'speed']

export interface EstadoDasProfissoes {
  talentos: Record<string, number>
  /** Ouro pago por arvore: e dele que saem os 70% do reset. */
  pago: Partial<Record<ArvoreId, number>>
  /** Arvores ja completadas alguma vez. Reset nao apaga. */
  concluidas: ArvoreId[]
  aprendizes: string[]
  natureza: string | null
  iv: AtributoDeIv | null
  isca: string | null
}

export function profissoesVazias(): EstadoDasProfissoes {
  return { talentos: {}, pago: {}, concluidas: [], aprendizes: [], natureza: null, iv: null, isca: null }
}

/** O jsonb do banco (qualquer formato) vira um estado que o motor pode usar sem conferir de novo. */
export function lerProfissoes(bruto: unknown): EstadoDasProfissoes {
  const v = profissoesVazias()
  if (!bruto || typeof bruto !== 'object') return v
  const b = bruto as Record<string, unknown>
  const talentos = (b.talentos ?? {}) as Record<string, unknown>
  for (const a of ARVORES) {
    for (const x of a.talentos) {
      const n = Math.floor(Number(talentos[x.id] ?? 0))
      if (n > 0) v.talentos[x.id] = Math.min(x.max, n)
    }
    const pago = Number((b.pago as Record<string, unknown> | undefined)?.[a.id] ?? 0)
    if (pago > 0) v.pago[a.id] = pago
  }
  if (Array.isArray(b.concluidas)) v.concluidas = ARVORES.map((a) => a.id).filter((id) => (b.concluidas as unknown[]).includes(id))
  if (Array.isArray(b.aprendizes)) v.aprendizes = b.aprendizes.filter((x): x is string => typeof x === 'string').slice(0, 2)
  if (typeof b.natureza === 'string') v.natureza = b.natureza
  if (ATRIBUTOS_DE_IV.includes(b.iv as AtributoDeIv)) v.iv = b.iv as AtributoDeIv
  if (typeof b.isca === 'string') v.isca = b.isca
  return v
}

// ------------------------------------------------------------------- regras

export const nivelDoTalento = (e: EstadoDasProfissoes, id: string): number => e.talentos[id] ?? 0

export function pontosNaArvore(e: EstadoDasProfissoes, arvore: ArvoreId): number {
  return ARVORE_POR_ID[arvore].talentos.reduce((s, x) => s + nivelDoTalento(e, x.id), 0)
}
export const pontosNoTotal = (e: EstadoDasProfissoes): number => ARVORES.reduce((s, a) => s + pontosNaArvore(e, a.id), 0)

/**
 * Preco do ponto numero `n`, contando as TRES arvores: e isso que encarece a
 * segunda. A primeira completa soma ~421 milhoes, tres semanas de jogo.
 */
export const precoDoPonto = (n: number): number => Math.round(37 * n ** 1.5) * 1000
export const precoDoProximoPonto = (e: EstadoDasProfissoes): number => precoDoPonto(pontosNoTotal(e) + 1)

export const FRACAO_DO_RESET = 0.7
export const reembolsoDoReset = (e: EstadoDasProfissoes, arvore: ArvoreId): number => Math.floor((e.pago[arvore] ?? 0) * FRACAO_DO_RESET)

export const marcoDaCamada = (a: Arvore, camada: Camada): Talento => a.talentos.find((x) => x.marco && x.camada === camada)!
export const talentosDaCamada = (a: Arvore, camada: Camada): Talento[] => a.talentos.filter((x) => !x.marco && x.camada === camada)

export function camadaAberta(e: EstadoDasProfissoes, a: Arvore, camada: Camada): boolean {
  return camada === 1 || nivelDoTalento(e, marcoDaCamada(a, (camada - 1) as Camada).id) > 0
}
export function camadaCheia(e: EstadoDasProfissoes, a: Arvore, camada: Camada): boolean {
  return talentosDaCamada(a, camada).every((x) => nivelDoTalento(e, x.id) >= x.max)
}

export type Impedimento = 'completo' | 'camada' | 'pontos' | 'prova' | 'ouro'

/** Por que o talento nao sobe agora (`null` = sobe). `provas` = progresso das tres provas da arvore. */
export function impedimentoDoTalento(
  e: EstadoDasProfissoes, id: string, ouro: number, provas: readonly number[] | null,
): Impedimento | null {
  const a = arvoreDoTalento(id)
  const x = a?.talentos.find((y) => y.id === id)
  if (!a || !x || nivelDoTalento(e, id) >= x.max) return 'completo'
  if (!camadaAberta(e, a, x.camada)) return 'camada'
  if (x.marco) {
    if (!camadaCheia(e, a, x.camada)) return 'pontos'
    if (provas && (provas[x.camada - 1] ?? 0) < a.provas[x.camada - 1].alvo) return 'prova'
  }
  return ouro < precoDoProximoPonto(e) ? 'ouro' : null
}

export const vagasDeAprendiz = (e: EstadoDasProfissoes): number =>
  nivelDoTalento(e, 'm_licao') === 0 ? 0 : nivelDoTalento(e, 'm_turma') > 0 ? 2 : 1

/** Titulo de profissao: `prof:<arvore>:<camada>`. Vale enquanto o marco estiver ativo. */
export const idDoTituloDeProfissao = (arvore: ArvoreId, camada: Camada) => `prof:${arvore}:${camada}`

// ------------------------------------------------------------------ efeitos

/** Os talentos ja traduzidos em numeros, do jeito que o motor consome. */
export interface EfeitosDeProfissao {
  arvores: ArvoreId[]
  aprendizes: string[]
  /** Fracao da EXP da vitoria que cada aprendiz recebe (0 a 0.25). */
  expDoAprendiz: number
  /** Quanto dessa fracao vale no bau offline (0 a 0.9). */
  aprendizNoBau: number
  aprendizNoDominio: boolean
  aprendizNosTipos: boolean
  expDoPoke: number
  expDoPokeNoBau: number
  expDoTreinador: number
  ovos: number
  captura: number
  recuperaBola: number
  itens: number
  segundaBola: boolean
  raridade: number
  isca: string | null
  shiny: number
  /** Arvores na reta final: a prova diaria conta. */
  provaDiaria: ArvoreId[]
}

export const PESO_DA_ISCA = 3

/** `null` = nenhum talento: o motor segue identico ao de antes. */
export function efeitosDasProfissoes(e: EstadoDasProfissoes | null | undefined): EfeitosDeProfissao | null {
  if (!e || pontosNoTotal(e) === 0) return null
  const n = (id: string) => nivelDoTalento(e, id)
  return {
    arvores: ARVORES.map((a) => a.id).filter((id) => pontosNaArvore(e, id) > 0),
    aprendizes: e.aprendizes.slice(0, vagasDeAprendiz(e)),
    expDoAprendiz: n('m_licao') === 0 ? 0 : (4 + n('m_licao') + n('m_licao2') + n('m_licao3')) / 100,
    aprendizNoBau: (n('m_caderno') * 15) / 100,
    aprendizNoDominio: n('m_pratica') > 0,
    aprendizNosTipos: n('m_olhar') > 0,
    expDoPoke: 1 + (n('m_exemplo') + n('m_exemplo2')) / 100,
    expDoPokeNoBau: 1 + n('m_estudo') * 0.02,
    expDoTreinador: 1 + n('m_tutoria') * 0.02,
    ovos: 1 + (n('c_ninho') + n('c_ninho2')) * 0.05,
    captura: 1 + (n('p_arremesso') + n('p_arremesso2')) * 0.02,
    recuperaBola: (n('p_bola') + n('p_bola2')) * 0.05,
    itens: 1 + (n('p_coleta') + n('p_coleta2')) * 0.03,
    segundaBola: n('p_segunda') > 0,
    raridade: 1 + (n('p_faro') + n('p_faro2')) / 100,
    isca: n('p_isca') > 0 ? e.isca : null,
    shiny: n('p_amuleto') > 0 ? 2 : 1,
    provaDiaria: ARVORES.filter((a) => camadaAberta(e, a, 3) && n(marcoDaCamada(a, 3).id) === 0).map((a) => a.id),
  }
}

/** Arredonda por sorteio, para um bonus de 5% nao sumir em janelas curtas. */
export function arredondarPorSorteio(valor: number, sorteio: number): number {
  const base = Math.floor(valor)
  return base + (sorteio < valor - base ? 1 : 0)
}


// ------------------------------------------------------------------- provas

/** Quanto um dia precisa render para valer na prova diaria. */
export const META_DO_DIA: Record<ArvoreId, number> = { mentor: 150, criador: 150, pesquisador: 15 }

export const diaDaProva = (agoraMs: number): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(agoraMs)

/**
 * O que uma janela de hunt soma nas provas (chaves de `player_contador`). So conta
 * a arvore em que o jogador ja tem ponto, entao o passado nao vale.
 */
export function contadoresDasProvas(
  p: EfeitosDeProfissao | null,
  janela: { vitorias: number; capturas: number; comAprendiz: boolean; comOvo: boolean; niveisDoAprendiz: number },
  agoraMs: number,
): Record<string, number> {
  const c: Record<string, number> = {}
  if (!p) return c
  const doDia: Record<ArvoreId, number> = {
    mentor: janela.comAprendiz ? janela.vitorias : 0,
    criador: janela.comOvo ? janela.vitorias : 0,
    pesquisador: janela.capturas,
  }
  if (p.arvores.includes('mentor')) {
    if (doDia.mentor > 0) c['prof:mentor:1'] = doDia.mentor
    if (janela.niveisDoAprendiz > 0) c['prof:mentor:2'] = janela.niveisDoAprendiz
  }
  // `prof:criador:1` soma no banco, ao chocar.
  if (p.arvores.includes('pesquisador') && doDia.pesquisador > 0) c['prof:pesquisador:1'] = doDia.pesquisador
  for (const id of p.provaDiaria) if (doDia[id] > 0) c[`prof_dia:${id}:${diaDaProva(agoraMs)}`] = doDia[id]
  return c
}
