// Porta de entrada pro renderer: junta estado, vagas, entrada/saida e o
// pixelizador. Ver tipos.ts pro que esta camada e.
//
// CUSTO: cada corpo repinta a ~11 quadros por segundo (`PASSO_MS`) e entre um
// passo e outro carimba o bitmap guardado (vfx/pixelizador.ts). Corpo sem
// efeito nenhum nao desenha nem aloca bitmap.
import type { ElementType } from '@/data/generated/types'
import type { WorldEntity, WorldState } from '@/engine/types'
import { NEUTROS, PELES } from '../vfx/paletas'
import { desenharPixelizado } from '../vfx/pixelizador'
import type { Pele } from '../vfx/tipos'
import { campoNaLotacao, DESENHOS_DO_CAMPO, RAIO_DO_CAMPO } from './campo'
import { DESENHOS } from './desenhos'
import { cenaDoMundo, contextoDoEfeito, desejoACaminho, efeitosDoCampo, estadosVisuais, naLotacao, type Cena } from './estados'
import { carimbarSigilo } from './sigilos'
import { desenharContorno } from './silhueta'
import type { Corpo, EstadoVisual } from './tipos'

type Ctx = CanvasRenderingContext2D
export type Camada = 'tras' | 'frente'

export const PASSO_MS = 90
const ENTRA_MS = 320
const SAI_MS = 380
/** Folgado: aba coberta desenha 1 quadro por segundo, e recomecar a entrada a cada um esconderia tudo. */
const SUMIU_MS = 5000
/** A presenca da habilidade: um segundo a cada cinco e pouco. */
const CICLO_DA_PRESENCA_MS = 5400
const DURA_A_PRESENCA_MS = 1080
/** Folga em volta do corpo pro bitmap: orbita, linguas e ondas cabem nela. */
const FOLGA = 20

/**
 * Uma paleta so pra todos: assim ha UMA tabela de encaixe no pixelizador (cada
 * uma pesa 128 KB), e nao uma por combinacao de efeitos.
 */
const PALETA = [...new Set([
  ...Object.values(PELES).flatMap((p) => [p.contorno, p.base, p.meio, p.nucleo]),
  '#4b5a78', '#6d7fa3', '#ff6b6b', '#7d6a66', '#b0a6a2', '#2a2224', '#1e1a22', '#5e5766', '#8b8494', ...NEUTROS,
])]

const pele = (cor: ElementType): Pele => PELES[cor]

interface Aceso { s: EstadoVisual; desde: number; ate: number | null }
interface Memoria { uid: string; acesos: Map<string, Aceso>; visto: number; quadro: number; desenhar: Aceso[] }

/** Fase estavel por entidade: dois POKES com o mesmo buff nao pulsam juntos. */
function faseDe(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return h % 5000
}

/** Tamanho em degraus de 4 px: a pose muda a altura do quadro, e o bitmap nao deve repintar por 1 px. */
function corpoEmDegraus(alt: number, meia: number): Corpo {
  return { alt: Math.max(16, Math.round(alt / 4) * 4), meia: Math.min(42, Math.max(9, Math.round(meia / 2) * 2)) }
}

export interface PosicaoDoCorpo { x: number; pe: number; alt: number; meia: number }

export class EfeitosPersistentes {
  private memorias = new Map<string, Memoria>()
  private cena: Cena = { clima: null, banco: [], mirados: new Set(), gas: false, bastao: false }
  private completos = new Set<string>()
  private agora = 0
  private quadro = 0
  private reduzido = false

  /** Uma vez por quadro, antes dos corpos. `completos`: o POKE do jogador e o alvo dele. */
  iniciarQuadro(world: WorldState, completos: readonly (string | null | undefined)[], agora: number, reduzido: boolean): void {
    this.agora = agora
    this.quadro++
    this.reduzido = reduzido
    this.cena = cenaDoMundo(world)
    this.completos = new Set(completos.filter((id): id is string => !!id))
    if (this.memorias.size > 24) for (const [id, m] of this.memorias) if (agora - m.visto > SUMIU_MS) this.memorias.delete(id)
  }

  /** O POKE do jogador e o alvo dele: os dois que ganham etiqueta, coluna e placa. */
  get emFoco(): ReadonlySet<string> { return this.completos }

  /** Pra fileira de etiquetas contar os mesmos efeitos que o corpo mostra. */
  contexto(e: WorldEntity) { return contextoDoEfeito(e, this.cena) }

  private memoria(e: WorldEntity): Memoria {
    let m = this.memorias.get(e.id)
    if (m?.quadro === this.quadro) return m
    // POKE trocado na mesma entidade (o do jogador), ou de volta depois de sumir:
    // comeca limpo, sem a saida animada dos efeitos do anterior.
    if (!m || m.uid !== e.poke.uid || this.agora - m.visto > SUMIU_MS) {
      m = { uid: e.poke.uid, acesos: new Map(), visto: 0, quadro: 0, desenhar: [] }
      this.memorias.set(e.id, m)
    }
    const vivos = naLotacao(estadosVisuais(e, this.cena), this.completos.has(e.id))
    const ids = new Set(vivos.map((s) => s.id))
    for (const s of vivos) {
      const a = m.acesos.get(s.id)
      if (a) { a.s = s; if (a.ate !== null) { a.ate = null; a.desde = this.agora } }
      else m.acesos.set(s.id, { s, desde: this.agora, ate: null })
    }
    for (const [id, a] of m.acesos) {
      if (ids.has(id)) continue
      a.ate ??= this.agora
      if (this.reduzido || a.s.vaga === 'presenca' || this.agora - a.ate > SAI_MS) m.acesos.delete(id)
    }
    m.visto = this.agora
    m.quadro = this.quadro
    m.desenhar = [...m.acesos.values()]
    return m
  }

  /** Quanto do efeito aparece: cresce ao entrar, encolhe ao sair, falha no fim do prazo. */
  private presente(a: Aceso, passo: number): { k: number; alfa: number } {
    if (this.reduzido) return { k: 1, alfa: 1 }
    const entra = Math.min(1, (this.agora - a.desde) / ENTRA_MS)
    const sai = a.ate === null ? 1 : Math.max(0, 1 - (this.agora - a.ate) / SAI_MS)
    const k = entra * (2 - entra) * sai
    return { k: Math.max(0.05, k), alfa: k * (a.s.acabando ? (passo % 6 < 3 ? 1 : 0.45) : 1) }
  }

  desenhar(ctx: Ctx, e: WorldEntity, onde: PosicaoDoCorpo, camada: Camada): void {
    // Preparando golpe de dois turnos o corpo some ou ganha desenho proprio.
    if (e.preparando && e.preparando.uid === e.poke.uid) return
    const m = this.memoria(e)
    if (m.desenhar.length === 0) return
    const fase = faseDe(e.id)
    const relogio = this.reduzido ? 400 : this.agora + fase
    const passo = Math.floor(relogio / PASSO_MS)
    const naPresenca = (passo * PASSO_MS) % CICLO_DA_PRESENCA_MS
    const presencaAcesa = !this.reduzido && naPresenca < DURA_A_PRESENCA_MS
    const itens = m.desenhar.filter((a) => a.s.vaga !== 'presenca' || presencaAcesa)
    if (itens.length === 0) return

    const c = corpoEmDegraus(onde.alt, onde.meia)
    const frente = camada === 'frente'
    if (!frente) this.contornar(ctx, e, itens, passo)
    const t = (passo * PASSO_MS) / 1000
    const versao = `${passo}|${c.alt}|${c.meia}|${itens.map((a) => `${a.s.id}${a.s.desenho}${a.s.cor}${a.s.forca}${a.s.acabando ? '!' : ''}`).join()}`
    const w = c.meia + FOLGA, x = Math.round(onde.x), pe = Math.round(onde.pe)
    desenharPixelizado(ctx, { x: x - w, y: pe - c.alt - FOLGA, w: w * 2, h: c.alt + FOLGA * 2 }, PALETA, (p) => {
      p.translate(x, pe)
      for (const a of itens) {
        const { s } = a
        const { k, alfa } = this.presente(a, passo)
        if (s.vaga === 'orbita') continue
        const desenho = DESENHOS[s.vaga][s.desenho]
        if (!desenho) continue
        p.save()
        p.globalAlpha = alfa
        desenho(p, { c, t: s.vaga === 'presenca' ? naPresenca / DURA_A_PRESENCA_MS : t, f: s.forca, k, pele: pele(s.cor), frente })
        p.restore()
      }
    }, { id: `persistente:${e.id}:${camada}`, versao })
  }

  /** Linha fina em volta de quem esta fortalecido: cor da habilidade, ou verde de atributo. */
  private contornar(ctx: Ctx, e: WorldEntity, itens: readonly Aceso[], passo: number): void {
    const forte = itens.find((a) => a.s.vaga === 'aura') ?? itens.find((a) => a.s.vaga === 'setas' && a.s.desenho === 'sobe')
    if (!forte) return
    const pulso = this.reduzido ? 0.8 : 0.72 + 0.28 * Math.sin(passo * 0.42)
    desenharContorno(ctx, e, pele(forte.s.cor).meio, this.presente(forte, passo).alfa * pulso, forte.s.vaga === 'aura' || forte.s.forca >= 2)
  }

  /** O lugar: salas, terrenos e armadilhas, no chao em volta do POKE do jogador. */
  desenharCampo(ctx: Ctx, world: WorldState, centro: { x: number; y: number }): void {
    const lista = campoNaLotacao(efeitosDoCampo(world))
    if (lista.length === 0) return
    const passo = Math.floor((this.reduzido ? 400 : this.agora) / PASSO_MS)
    const x = Math.round(centro.x), y = Math.round(centro.y), r = RAIO_DO_CAMPO + 10
    desenharPixelizado(ctx, { x: x - r, y: y - r * 0.6, w: r * 2, h: r * 1.15 }, PALETA, (p) => {
      p.translate(x, y)
      for (const e of lista) {
        p.save()
        p.globalAlpha = e.acabando && !this.reduzido && passo % 6 >= 3 ? 0.45 : 0.9
        DESENHOS_DO_CAMPO[e.id]?.(p, (passo * PASSO_MS) / 1000, pele(e.cor), e.forca)
        p.restore()
      }
    }, { id: 'persistente:campo', versao: `${passo}|${lista.map((e) => `${e.id}${e.forca}${e.acabando}`).join()}` })
  }

  /** Wish: a estrela que desce sobre quem pediu, ate a cura cair. */
  desenharDesejo(ctx: Ctx, world: WorldState, e: WorldEntity, onde: PosicaoDoCorpo): void {
    const perto = desejoACaminho(world, e.id)
    if (perto === null) return
    const p = PELES.ELECTRIC
    const balanco = this.reduzido ? 0 : Math.sin(this.agora / 300) * 3
    carimbarSigilo(ctx, 'estrela', onde.x + onde.meia + 10 + balanco, onde.pe - onde.alt - 26 + 26 * perto, [p.contorno, p.base, p.meio, p.nucleo])
  }
}
