// Porta de entrada do VFX procedural pro laco de desenho (render/sprites.ts).
//
// Contrato com `drawImpactBurst` / `drawAoeRing`: devolve `true` quando o efeito
// PERTENCE ao procedural — mesmo que neste quadro nao haja nada a desenhar
// (antes do `delay` ou depois do fim da coreografia). Devolver `false` nesses
// quadros faria a tira PNG antiga aparecer no rabo de um efeito anime.
//
// So LE o efeito. Nada aqui escreve em `WorldEffect` — trancado em
// soVisual.test.ts, que congela o objeto e desenha por cima.
import { getAbility } from '@/data/abilities'
import type { WorldEffect } from '@/engine/types'
import { hashTexto, rngSemeado } from './aleatorio'
import { orcamentoDoQuadro, type Orcamento } from './orcamento'
import { PELES, paletaDaPele } from './paletas'
import { desenharPixelizado, type Retangulo } from './pixelizador'
import { recortarNaJanela, telaEstreita } from './janelaVisivel'
import { desenharLuz } from './luz'
import { movimentoReduzidoNoVfx } from './movimentoReduzido'
import { resolverVfx, type VfxResolvido } from './resolverVfx'
import type { EntradaDeCoreografia, Ponto } from './tipos'

/** Duracao quando a coreografia nao declarou o tier pedido: a do maior tier declarado abaixo dele. */
export function duracaoDoTier(r: VfxResolvido): number {
  for (let t = r.tier; t >= 1; t--) {
    const d = r.entrada.duracao[t as keyof typeof r.entrada.duracao]
    if (d) return d
  }
  return 900
}

/** Ate quando ha o que desenhar: a coreografia e a cauda dela. */
export const vidaDoDesenho = (r: VfxResolvido): number => duracaoDoTier(r) + (r.entrada.cauda ?? 0)

/** Folga lateral da area alem do raio: chamas e brasas passam um pouco da borda. */
const FOLGA_DA_AREA = 20

export function retanguloDoEfeito(
  origem: Ponto, alvo: Ponto, alcance: number, raio: number, margem?: EntradaDeCoreografia['margem'],
): Retangulo {
  if (raio > 0) {
    // AREA: o chao da camera 3/4 e uma ELIPSE achatada (0,45 na altura), nao
    // um circulo. Tratar como circulo fazia o pixelizador varrer um quadrado de
    // 690x690 quase vazio no Eruption — 3 ms so de getImageData. Aqui a altura
    // e o que o efeito sobe acima do peito (`alcance`) + o chao ate a borda da
    // elipse. O topo tambem cobre a borda DE TRAS da elipse (acima do peito
    // quando o raio e grande): sem isso a metade de tras do alcance era cortada.
    //
    // `margem` em area e a folga ALEM da elipse por lado (padrao FOLGA_DA_AREA
    // nos tres) — pra coreografia que passa da borda e saia cortada (03/10).
    const { cima, baixo, lados } = margem ?? { cima: FOLGA_DA_AREA, baixo: FOLGA_DA_AREA, lados: FOLGA_DA_AREA }
    const x0 = alvo.x - raio - lados, x1 = alvo.x + raio + lados
    const y0 = Math.min(alvo.y - alcance, alvo.y + 12 - raio * 0.45 - cima)
    const y1 = alvo.y + 12 + raio * 0.45 + baixo
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
  }
  const { cima, baixo, lados } = margem ?? { cima: alcance, baixo: alcance, lados: alcance }
  const x0 = Math.min(origem.x, alvo.x) - lados, y0 = Math.min(origem.y, alvo.y) - cima
  const x1 = Math.max(origem.x, alvo.x) + lados, y1 = Math.max(origem.y, alvo.y) + baixo
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}

/**
 * Quanto (ms) o numero de dano de um golpe deve esperar pra aparecer junto do
 * PRIMEIRO impacto da coreografia. 0 quando o golpe nao tem coreografia nova —
 * o numero continua saindo no instante do hit, como sempre.
 */
export function atrasoDoNumeroDeDano(abilityId: string | undefined, critico?: boolean): number {
  if (!abilityId) return 0
  const area = getAbility(abilityId)?.target === 'aoe'
  // Em area o efeito e UM so pro cast inteiro (o anel nasce antes dos acertos
  // por alvo) e nao sobe de tier no critico — o numero de um alvo critico nao
  // pode esperar um impacto que nao vai ser desenhado.
  const r = resolverVfx({ abilityId, area, critico: critico && !area })
  return r?.entrada.impactos?.[r.tier]?.[0] ?? 0
}

const coreografiasQuebradas = new Set<string>()
/** Um aviso por golpe, nao um por quadro. */
export function avisarCoreografiaQuebrada(chave: string, erro: unknown): void {
  if (coreografiasQuebradas.has(chave)) return
  coreografiasQuebradas.add(chave)
  console.warn(`[vfx] coreografia de ${chave} falhou e foi pulada`, erro)
}

export interface OpcoesDeDesenho {
  orcamento?: Orcamento
  /** Troca o pixelizador — testes passam um que so chama `pintar`. */
  pixelizar?: typeof desenharPixelizado
}

export function desenharVfxDeGolpe(
  ctx: CanvasRenderingContext2D, effect: Readonly<WorldEffect>, opcoes: OpcoesDeDesenho = {},
): boolean {
  const r = resolverVfx({
    abilityId: effect.abilityId, elementType: effect.elementType, area: !!effect.isAoe, critico: effect.isCrit,
  })
  if (!r) return false

  const msReal = (effect.age - effect.delay) * 1000
  const duracao = vidaDoDesenho(r)
  if (msReal < 0 || msReal > duracao) return true
  const ms = passoDaCoreografia(msReal, effect.id)

  const alvo = { x: effect.targetX ?? effect.x, y: effect.targetY ?? effect.y }
  const origem = r.noCorpo ? alvo : effect.origemX !== undefined && effect.origemY !== undefined
    ? { x: effect.origemX, y: effect.origemY }
    : alvo
  const raio = r.area ? (effect.worldSize ?? 0) / 2 : 0
  const pele = r.entrada.pele ?? PELES[r.tipo]
  const orcamento = opcoes.orcamento ?? orcamentoDoQuadro()
  const pixelizar = opcoes.pixelizar ?? desenharPixelizado

  const angulo = effect.anguloDeAtaque ?? 0
  // O quadro guardado vale ate o PROXIMO PASSO da coreografia. Posicao e
  // angulo ficam de fora de proposito: o efeito acompanha quem se move
  // (`seguirId`) e o angulo segue o alvo todo quadro — com eles na versao,
  // nenhum quadro era reaproveitado (medido: 27%). No passo seguinte o desenho
  // pega posicao e angulo de agora; no meio, o bitmap e carimbado no retangulo
  // de agora (o pixelizador repinta se o TAMANHO dele mudar).
  const visto = recortarNaJanela(retanguloDoEfeito(origem, alvo, r.entrada.alcance, raio, r.entrada.margem))
  if (!visto) return true
  const { ret } = visto
  const versaoEm = (quando: number) => `${quando}|${raio}|${r.tier}${visto.corte}`
  const contexto = (c: CanvasRenderingContext2D, quando = ms) => ({
    ctx: c, ms: quando, duracao, origem, alvo, angulo,
    acertos: effect.acertosVisuais,
    raio, tier: r.tier, pele,
    // Semente nova a cada quadro, mesma sequencia: e isso que torna a
    // coreografia funcao pura de `ms` (ver aleatorio.ts).
    rng: rngSemeado(hashTexto(effect.id)),
    pedir: orcamento.pedir,
    reduzido: movimentoReduzidoNoVfx(),
  })
  pixelizar(ctx, ret, paletaDaPele(pele), c => {
    // Uma coreografia que lanca (raio negativo num `ellipse`, achado no Aqua
    // Tail em 23/11/2026) nao pode derrubar o QUADRO inteiro: sem isto o resto
    // da cena — corpos, numeros, barras — deixava de ser desenhado. O golpe
    // perde aquele passo; o jogo segue.
    try {
      r.entrada.desenhar(contexto(c))
    } catch (erro) {
      avisarCoreografiaQuebrada(effect.abilityId ?? r.tipo, erro)
    }
  }, { id: effect.id, versao: versaoEm(ms) })
  // Luz aditiva (Effekseer) por cima do corpo pixelizado — ver luz.ts.
  // Movimento reduzido: o golpe com palco fica so no corpo, sem os claroes da luz.
  const luz = r.entrada.palco && movimentoReduzidoNoVfx() ? undefined : r.entrada.luz
  if (luz) {
    // No celular a luz de um golpe com palco repinta no quadro em que o corpo descansa.
    const msDaLuz = r.entrada.palco && telaEstreita() ? passoDaCoreografia(msReal, effect.id, true) : ms
    desenharLuz(ctx, ret, c => {
      try { luz(contexto(c, msDaLuz)) } catch (erro) { avisarCoreografiaQuebrada(effect.abilityId ?? r.tipo, erro) }
    }, { id: `${effect.id}:luz`, versao: versaoEm(msDaLuz) })
  }
  return true
}

/**
 * Quadros por segundo da COREOGRAFIA, independente do monitor (02/10).
 *
 * Antes o efeito era repintado e repixelizado a cada quadro de tela — 60 Hz,
 * ou 144 num monitor rapido — e os golpes de area grandes (Heat Wave, Petal
 * Blizzard, Surf) custavam 2 a 6 ms CADA quadro. A 30 passos por segundo o
 * pixelizador reaproveita o bitmap no quadro do meio (`desenharPixelizado` com
 * guarda), e o custo cai pela metade a 60 Hz. E a cadencia comum de efeito em
 * pixel art; o sprite PMD anda a menos que isso.
 */
export const CADENCIA_DO_VFX = 30
const PASSO_MS = 1000 / CADENCIA_DO_VFX

/**
 * `ms` arredondado pro passo da coreografia. Metade dos efeitos anda com o
 * passo deslocado de meio passo (pela paridade do id): dois golpes na tela nao
 * repintam no MESMO quadro, e o custo se espalha em vez de empilhar.
 */
export function passoDaCoreografia(ms: number, id: string, oposta = false): number {
  const fase = ((hashTexto(id) & 1) ^ (oposta ? 1 : 0)) * (PASSO_MS / 2)
  return Math.max(0, Math.floor((ms - fase) / PASSO_MS) * PASSO_MS + fase)
}
