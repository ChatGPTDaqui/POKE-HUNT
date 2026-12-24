// A coluna de icones ao lado do POKE: marcas, travas, escudos e protecoes que
// estao valendo. Parada no lado de FORA da luta, na mesma ordem do HUD.
//
// Ate a 9.56 eles giravam em volta do corpo: a cada instante metade estava
// escondida atras dele. Parado se le; e a barrinha embaixo diz quanto falta.
import type { WorldEntity } from '@/engine/types'
import { COR_DESCE, COR_PROTECAO, efeitosVisiveis, estaAcabando, type ContextoDoEfeito, type EfeitoVisivel } from '@/data/efeitosVisiveis'
import { desenharIcone, iconeDoEfeito } from './icones'

/** Lado da ficha, em pixel de mundo: o icone de 9 e uma borda. */
export const LADO_DA_FICHA = 11
const VAO = 2
/** Quantas fichas cabem antes de virar `+N`. */
export const FICHAS_NA_COLUNA = 4
const FONTE = 'bold 6px "Poke Digitos", "Pixelify Sans", monospace'
const PULA_MS = 420

/** Os efeitos que a coluna mostra: os que nao tem etiqueta com texto na fileira. */
export function efeitosDaColuna(e: WorldEntity, contexto?: ContextoDoEfeito): EfeitoVisivel[] {
  return efeitosVisiveis(e, contexto).filter((x) => x.categoria === 'controle' || x.categoria === 'protecao')
}

/** O maior prazo ja visto de cada efeito: a barra precisa do total, e o motor so guarda o que falta. */
export class Prazos {
  private vistos = new Map<string, { total: number; desde: number; quadro: number }>()
  private quadro = 0

  novoQuadro(): void {
    this.quadro++
    for (const [k, v] of this.vistos) if (this.quadro - v.quadro > 90) this.vistos.delete(k)
  }

  /** `fracao` 0..1 do prazo que resta (null = nao vence) e `idade` em ms desde que apareceu. */
  ler(dono: WorldEntity, efeito: EfeitoVisivel, agora: number): { fracao: number | null; idade: number } {
    const chave = `${dono.id}:${dono.poke.uid}:${efeito.id}`
    const prazo = efeito.prazo ?? 0
    let v = this.vistos.get(chave)
    // Sumiu e voltou, ou foi renovado: o total recomeca. A folga e pra troca de
    // alvo que vai e volta: sem ela a barra quase vazia aparecia cheia.
    if (!v || this.quadro - v.quadro > 90) this.vistos.set(chave, v = { total: prazo, desde: agora, quadro: 0 })
    if (prazo > v.total) v.total = prazo
    v.quadro = this.quadro
    return { fracao: efeito.prazo == null || v.total <= 0 ? null : Math.min(1, prazo / v.total), idade: agora - v.desde }
  }
}

export function desenharColuna(
  ctx: CanvasRenderingContext2D, e: WorldEntity, corpo: { x: number; pe: number; alt: number; meia: number }, lado: 1 | -1,
  prazos: Prazos, agora: number, reduzido: boolean, contexto?: ContextoDoEfeito,
): { id: string; x: number; y: number; w: number; h: number }[] {
  const lista = efeitosDaColuna(e, contexto)
  const caixas: { id: string; x: number; y: number; w: number; h: number }[] = []
  if (lista.length === 0) return caixas
  const sobra = lista.length > FICHAS_NA_COLUNA ? lista.length - (FICHAS_NA_COLUNA - 1) : 0
  const mostradas = sobra ? lista.slice(0, FICHAS_NA_COLUNA - 1) : lista
  const L = LADO_DA_FICHA
  const x = Math.round(corpo.x + lado * (corpo.meia + 13) - L / 2)
  let y = Math.round(corpo.pe - corpo.alt + 2)
  ctx.save()
  for (const efeito of mostradas) {
    const { fracao, idade } = prazos.ler(e, efeito, agora)
    const cor = efeito.polaridade === 'ruim' ? COR_DESCE : COR_PROTECAO
    const icone = iconeDoEfeito(efeito.id)
    // Entra com um pulo; nos dois ultimos turnos pisca.
    const pulo = reduzido || idade >= PULA_MS ? 0 : Math.sin((idade / PULA_MS) * Math.PI) * 3
    ctx.globalAlpha = estaAcabando(efeito) && !reduzido ? 0.5 + 0.5 * Math.abs(Math.cos(agora / 260)) : 1
    const yy = Math.round(y - pulo)
    ficha(ctx, x, yy, L, cor, efeito.polaridade !== 'ruim')
    if (icone) desenharIcone(ctx, icone, x + 5, yy + 5)
    if (fracao !== null) barra(ctx, x, yy + L, L, fracao, cor)
    caixas.push({ id: efeito.id, x: x - 1, y: y - 1, w: L + 2, h: L + 3 })
    y += L + VAO + 1
  }
  if (sobra) {
    ctx.globalAlpha = 1
    const ruins = lista.slice(FICHAS_NA_COLUNA - 1).filter((s) => s.polaridade === 'ruim').length
    ficha(ctx, x, y, L, ruins * 2 >= sobra ? COR_DESCE : COR_PROTECAO, ruins * 2 < sobra)
    ctx.font = FONTE; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillStyle = '#f1f5f9'
    ctx.fillText(`+${sobra}`, x + L / 2, y + L / 2 + 0.5)
  }
  ctx.restore()
  return caixas
}

/** Placa escura com borda. Bom = cantos cortados; ruim = canto reto: a forma tambem diz. */
function ficha(ctx: CanvasRenderingContext2D, x: number, y: number, l: number, cor: string, bom: boolean): void {
  ctx.fillStyle = cor
  if (bom) { ctx.fillRect(x + 1, y - 1, l - 2, l + 2); ctx.fillRect(x - 1, y + 1, l + 2, l - 2); ctx.fillRect(x, y, l, l) }
  else ctx.fillRect(x - 1, y - 1, l + 2, l + 2)
  ctx.fillStyle = 'rgba(12,14,20,0.94)'
  ctx.fillRect(x, y, l, l)
}

/** Quanto falta, de um pixel de altura. */
export function barra(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, fracao: number, cor: string): void {
  ctx.fillStyle = '#0c0e14'
  ctx.fillRect(x, y, w, 1)
  ctx.fillStyle = cor
  ctx.fillRect(x, y, Math.max(1, Math.round(w * fracao)), 1)
}
