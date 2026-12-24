// A fileira de efeitos logo ABAIXO da barra de HP (plano
// docs/planos/2026-12-06-buffs-debuffs-visual.md, itens 3.1-3.5).
//
// O QUE ELA RESOLVE: ate aqui o campo so mostrava o EVENTO (a coreografia do
// golpe, o selo de 1,1s) e nunca o ESTADO. Um Pikachu com Ataque dobrado ha 10s
// era identico a um sem buff. Esta fileira diz o que vale AGORA, no proprio
// POKE: `PAR  AtkF▲▲  Vel▼  +1`.
//
// ONDE: no vao entre a barra de HP e a cabeca, que ja existe em todo POKE. Em
// cima da barra moram o nome e o nivel; a direita, a porcentagem do alvo; a
// esquerda, o selo do instante. Embaixo era o unico lugar livre que nao cruza a
// coluna dos numeros de dano (eles sobem da placa pra cima).
//
// DE QUEM: so do POKE do jogador e do alvo dele — a mesma regra da porcentagem
// de HP (PH-189). Mob de passagem ja tem a tinta de condicao no corpo, e uma
// fileira em cada um devolveria ao campo o excesso de texto que a PH-189 tirou.
//
// A LISTA vem de `data/efeitosVisiveis.ts`, a mesma do HUD.
import type { WorldEntity } from '@/engine/types'
import { barra, type Prazos } from './persistentes/coluna'
import { COR_DESCE, COR_PROTECAO, efeitosVisiveis, estaAcabando, fileiraNoCampo, type ContextoDoEfeito, type EfeitoVisivel } from '@/data/efeitosVisiveis'

/** Corpo da fonte das etiquetas, em pixel de MUNDO (o zoom da hunt multiplica). */
export const FONTE_DA_ETIQUETA = 'bold 6px "Poke Digitos", "Pixelify Sans", monospace'
/** Altura da etiqueta: o corpo da fonte e um respiro de cada lado. */
export const ALTURA_DA_ETIQUETA = 8
/** Vao entre a barra de HP e o topo da fileira. */
export const VAO_ABAIXO_DA_BARRA = 1
const VAO_ENTRE_ETIQUETAS = 2
const RESPIRO_LATERAL = 2
/** Quanto dura o pulso de quando o efeito aparece ou muda de intensidade. */
export const PULSO_MS = 360
/** Escala no pico do pulso. */
const PULSO_ESCALA = 1.3

interface Etiqueta {
  id: string
  texto: string
  cor: string
  /** Capsula (bom) ou canto reto (ruim): a forma tambem diz a polaridade. */
  bom: boolean
  /** Faixa lateral na cor: so condicao, pra ela nao ler como atributo. */
  faixa: boolean
  acabando: boolean
  efeito?: EfeitoVisivel
}

/** As etiquetas que a fileira desenha, na ordem. Puro — o teste le daqui. */
export function etiquetasDaFileira(entidade: WorldEntity, contexto?: ContextoDoEfeito): Etiqueta[] {
  const { etiquetas, resto } = fileiraNoCampo(efeitosVisiveis(entidade, contexto))
  const lista: Etiqueta[] = etiquetas.map((e: EfeitoVisivel) => ({
    id: e.id,
    texto: e.sigla,
    cor: e.cor,
    bom: e.polaridade === 'bom',
    faixa: e.categoria === 'condicao',
    acabando: estaAcabando(e),
    efeito: e,
  }))
  if (resto) {
    lista.push({
      id: 'resto',
      texto: `+${resto.quantos}`,
      cor: resto.polaridade === 'bom' ? COR_PROTECAO : COR_DESCE,
      bom: resto.polaridade === 'bom',
      faixa: false,
      acabando: false,
    })
  }
  return lista
}

/**
 * Quando cada etiqueta apareceu ou mudou de texto, por entidade. O pulso
 * liga o EVENTO (o golpe que acabou de pegar) ao ESTADO (a etiqueta que fica):
 * sem ele, a etiqueta nova surge em silencio no meio das outras.
 *
 * Estado so de desenho, fora do motor — nao muda nada da simulacao.
 */
const vistas = new Map<string, { texto: string; desde: number }>()

function inicioDoPulso(chave: string, texto: string, agora: number): number {
  const antes = vistas.get(chave)
  if (!antes || antes.texto !== texto) {
    // Primeira vez que esta entidade e vista com esta etiqueta: se o mapa esta
    // vazio pra ela (troca de cena), nao pulsa — o efeito ja estava la.
    const desde = antes || vistas.size > 0 ? agora : agora - PULSO_MS
    vistas.set(chave, { texto, desde })
    return desde
  }
  return antes.desde
}

/**
 * Esquece as etiquetas DESTA entidade que sumiram: se o efeito voltar, ele
 * pulsa de novo. Entidades que sairam de campo sao podadas quando o mapa cresce.
 */
function limparVistas(entidadeId: string, vivas: Set<string>): void {
  const prefixo = `${entidadeId}:`
  for (const k of vistas.keys()) if (k.startsWith(prefixo) && !vivas.has(k)) vistas.delete(k)
  if (vistas.size > 256) vistas.clear()
}

function caminhoDaEtiqueta(
  ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, bom: boolean,
): void {
  const r = bom ? h / 2 : 1
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Largura de uma linha: a distancia entre os dois POKES na luta (60 u), pra as fileiras nao se cruzarem. */
export const LARGURA_DA_LINHA = 62

/** Indices das etiquetas em cada linha: a que nao cabe desce. */
export function quebrarEmLinhas(larguras: readonly number[]): number[][] {
  const linhas: number[][] = []
  let usado = Infinity
  larguras.forEach((w, i) => {
    if (usado + VAO_ENTRE_ETIQUETAS + w > LARGURA_DA_LINHA) { linhas.push([i]); usado = w } else { linhas.at(-1)!.push(i); usado += VAO_ENTRE_ETIQUETAS + w }
  })
  return linhas
}

/** Largura de cada etiqueta, medida com a fonte de desenho. */
export function larguraDaEtiqueta(ctx: CanvasRenderingContext2D, e: Etiqueta): number {
  ctx.font = FONTE_DA_ETIQUETA
  return Math.ceil(ctx.measureText(e.texto).width) + RESPIRO_LATERAL * 2 + (e.faixa ? 2 : 0)
}

/**
 * Desenha a fileira centrada em `cx`, com o topo em `topo`.
 * Devolve as caixas desenhadas (o teste confere que nao invadem a barra).
 */
export function drawFileiraDeEfeitos(
  ctx: CanvasRenderingContext2D, entidade: WorldEntity, cx: number, topo: number,
  agora: number = performance.now(), contexto?: ContextoDoEfeito, prazos?: Prazos,
): { id: string; x: number; y: number; w: number; h: number }[] {
  const etiquetas = etiquetasDaFileira(entidade, contexto)
  if (etiquetas.length === 0) { limparVistas(entidade.id, new Set()); return [] }
  const larguras = etiquetas.map((e) => larguraDaEtiqueta(ctx, e))
  const linhas = quebrarEmLinhas(larguras)
  const h = ALTURA_DA_ETIQUETA
  const caixas: { id: string; x: number; y: number; w: number; h: number }[] = []
  const vivas = new Set<string>()

  ctx.save()
  ctx.font = FONTE_DA_ETIQUETA
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  let x = 0
  etiquetas.forEach((e, i) => {
    const linha = linhas.findIndex((l) => l.includes(i))
    if (linhas[linha][0] === i) {
      const total = linhas[linha].reduce((s, j) => s + larguras[j], 0) + VAO_ENTRE_ETIQUETAS * (linhas[linha].length - 1)
      x = Math.round(cx - total / 2)
    }
    const y = Math.round(topo) + linha * (ALTURA_DA_ETIQUETA + 2)
    const w = larguras[i]
    const chave = `${entidade.id}:${e.id}`
    vivas.add(chave)
    const desde = inicioDoPulso(chave, e.texto, agora)
    const t = (agora - desde) / PULSO_MS
    const escala = t >= 0 && t < 1 ? 1 + (PULSO_ESCALA - 1) * Math.sin(Math.PI * t) : 1
    // Pisca devagar nos dois ultimos turnos: o efeito esta acabando.
    const alpha = e.acabando ? 0.45 + 0.55 * Math.abs(Math.cos(agora / 260)) : 1

    ctx.save()
    ctx.globalAlpha = alpha
    ctx.translate(x + w / 2, y + h / 2)
    ctx.scale(escala, escala)
    ctx.translate(-(x + w / 2), -(y + h / 2))
    caminhoDaEtiqueta(ctx, x, y, w, h, e.bom)
    ctx.fillStyle = 'rgba(12,14,20,0.86)'
    ctx.fill()
    ctx.lineWidth = 1
    ctx.strokeStyle = e.cor
    ctx.stroke()
    // Quanto falta: a mesma barrinha da coluna de icones.
    const fracao = e.efeito && prazos ? prazos.ler(entidade, e.efeito, agora).fracao : null
    if (fracao !== null) barra(ctx, x + 1, y + h - 1, w - 2, fracao, e.cor)
    let tx = x + RESPIRO_LATERAL
    if (e.faixa) {
      ctx.fillStyle = e.cor
      ctx.fillRect(x + 1, y + 2, 1, h - 4)
      tx += 2
    }
    // Condicao escreve na propria cor (PAR amarelo, QUE laranja); atributo e o
    // resto tambem — a cor e a da polaridade, e a borda ja a repete.
    ctx.fillStyle = e.cor
    ctx.fillText(e.texto, tx, y + h / 2 + 0.5)
    ctx.restore()

    caixas.push({ id: e.id, x, y, w, h })
    x += w + VAO_ENTRE_ETIQUETAS
  })
  ctx.restore()
  limparVistas(entidade.id, vivas)
  return caixas
}
