// Aplica o tradutor à tela: textos e atributos do DOM (React, portais) e o
// texto desenhado no Canvas. Ver tradutor.ts para o porquê da tradução na saída.
//
// DOM: um MutationObserver no body traduz cada nó de texto que o React cria ou
// altera, guardando o original. O React só ESCREVE em nós de texto (nunca lê),
// então trocar nodeValue não confunde a reconciliação: na próxima mudança ele
// sobrescreve com o português novo e o observador traduz de novo.
// Fora da tradução: inputs, código e qualquer subárvore com translate="no"
// (chat, nomes de jogadores) — texto de jogador nunca é traduzido.
//
// Canvas: fillText/strokeText/measureText passam pelo tradutor, para que a
// medida de um balão bata com o texto desenhado. Só fica instalado fora do
// português.
import { aoMudarIdioma, idiomaAtual, IDIOMAS, TEXTOS, type Idioma } from '@/features/auth/idioma'
import { criarTradutor, type Dicionario, type Tradutor } from './tradutor'

const ATRIBUTOS = ['title', 'placeholder', 'aria-label', 'alt', 'aria-description'] as const
const PULAR = 'script,style,textarea,input,code,pre,[translate="no"],[data-sem-traducao]'

const carregadores: Record<Exclude<Idioma, 'pt'>, () => Promise<Dicionario>> = {
  en: () => import('./dicionarios/en').then((m) => m.default),
  es: () => import('./dicionarios/es').then((m) => m.default),
}

// Notas antigas: 40% do dicionario, usadas por uma tela so.
const carregadoresDasNotasAntigas: typeof carregadores = {
  en: () => import('./dicionarios/enNotasAntigas').then((m) => m.default),
  es: () => import('./dicionarios/esNotasAntigas').then((m) => m.default),
}
let comNotasAntigas = false

let tradutor: Tradutor | null = null
let observador: MutationObserver | null = null

// Original em português e o último valor que NÓS escrevemos, por nó.
const originalDoTexto = new WeakMap<Text, string>()
const escritoNoTexto = new WeakMap<Text, string>()
const originalDoAtributo = new WeakMap<Element, Map<string, string>>()
const escritoNoAtributo = new WeakMap<Element, Map<string, string>>()
const tocados = new Set<WeakRef<Text | Element>>()

function marcar(alvo: Text | Element) {
  tocados.add(new WeakRef(alvo))
  if (tocados.size > 20000) for (const r of tocados) if (!r.deref()) tocados.delete(r)
}

function pular(el: Element | null): boolean {
  return !!el && !!el.closest(PULAR)
}

function traduzirNoDeTexto(no: Text) {
  if (!tradutor) return
  const atual = no.nodeValue ?? ''
  if (escritoNoTexto.get(no) === atual) return
  if (pular(no.parentElement)) return
  originalDoTexto.set(no, atual)
  const t = tradutor.traduzir(atual)
  if (t === null || t === atual) { escritoNoTexto.delete(no); return }
  escritoNoTexto.set(no, t)
  marcar(no)
  no.nodeValue = t
}

function traduzirAtributo(el: Element, nome: string) {
  if (!tradutor) return
  const atual = el.getAttribute(nome)
  if (atual === null) return
  const escritos = escritoNoAtributo.get(el) ?? new Map<string, string>()
  if (escritos.get(nome) === atual) return
  if (pular(el) && nome !== 'aria-label' && nome !== 'placeholder') return
  const originais = originalDoAtributo.get(el) ?? new Map<string, string>()
  originais.set(nome, atual)
  originalDoAtributo.set(el, originais)
  const t = tradutor.traduzir(atual)
  if (t === null || t === atual) { escritos.delete(nome); return }
  escritos.set(nome, t)
  escritoNoAtributo.set(el, escritos)
  marcar(el)
  el.setAttribute(nome, t)
}

function traduzirArvore(raiz: Node) {
  if (raiz.nodeType === Node.TEXT_NODE) { traduzirNoDeTexto(raiz as Text); return }
  if (raiz.nodeType !== Node.ELEMENT_NODE && raiz.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return
  if (raiz.nodeType === Node.ELEMENT_NODE) {
    const el = raiz as Element
    if (pular(el)) return
    for (const a of ATRIBUTOS) if (el.hasAttribute(a)) traduzirAtributo(el, a)
    el.querySelectorAll(ATRIBUTOS.map((a) => `[${a}]`).join(',')).forEach((filho) => {
      for (const a of ATRIBUTOS) if (filho.hasAttribute(a)) traduzirAtributo(filho, a)
    })
  }
  const caminhante = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT)
  for (let n = caminhante.nextNode(); n; n = caminhante.nextNode()) traduzirNoDeTexto(n as Text)
}

function aoMutar(registros: MutationRecord[]) {
  for (const r of registros) {
    if (r.type === 'characterData') traduzirNoDeTexto(r.target as Text)
    else if (r.type === 'attributes') traduzirAtributo(r.target as Element, r.attributeName!)
    else r.addedNodes.forEach(traduzirArvore)
  }
}

function restaurarTudo() {
  for (const ref of tocados) {
    const alvo = ref.deref()
    if (!alvo) continue
    if (alvo instanceof Text) {
      const original = originalDoTexto.get(alvo)
      if (original !== undefined && escritoNoTexto.get(alvo) === alvo.nodeValue) alvo.nodeValue = original
      escritoNoTexto.delete(alvo)
    } else {
      const originais = originalDoAtributo.get(alvo)
      const escritos = escritoNoAtributo.get(alvo)
      escritos?.forEach((v, nome) => {
        const o = originais?.get(nome)
        if (o !== undefined && alvo.getAttribute(nome) === v) alvo.setAttribute(nome, o)
      })
      escritoNoAtributo.delete(alvo)
    }
  }
  tocados.clear()
}

// ── Canvas ──────────────────────────────────────────────────────────────────
type MetodoTexto = 'fillText' | 'strokeText' | 'measureText'
const METODOS: MetodoTexto[] = ['fillText', 'strokeText', 'measureText']
const originaisDoCanvas = new Map<MetodoTexto, (...a: never[]) => unknown>()

function instalarNoCanvas() {
  if (typeof CanvasRenderingContext2D === 'undefined' || originaisDoCanvas.size) return
  const proto = CanvasRenderingContext2D.prototype as unknown as Record<MetodoTexto, (...a: unknown[]) => unknown>
  for (const m of METODOS) {
    const original = proto[m]
    originaisDoCanvas.set(m, original as never)
    proto[m] = function (this: CanvasRenderingContext2D, texto: unknown, ...resto: unknown[]) {
      const t = typeof texto === 'string' && tradutor ? tradutor.traduzir(texto) ?? texto : texto
      return original.call(this, t, ...resto)
    }
  }
}

function removerDoCanvas() {
  if (typeof CanvasRenderingContext2D === 'undefined') return
  const proto = CanvasRenderingContext2D.prototype as unknown as Record<MetodoTexto, unknown>
  originaisDoCanvas.forEach((f, m) => { proto[m] = f })
  originaisDoCanvas.clear()
}

// ── Ciclo ──────────────────────────────────────────────────────────────────
let pedido = 0

async function aplicar(idioma: Idioma) {
  const meu = ++pedido
  document.documentElement.lang = IDIOMAS.find((i) => i.id === idioma)?.lang ?? 'en'
  document.title = TEXTOS[idioma].tituloDaPagina
  if (idioma === 'pt') {
    observador?.disconnect()
    observador = null
    tradutor = null
    restaurarTudo()
    removerDoCanvas()
    return
  }
  let dic: Dicionario
  try {
    const [principal, notas] = await Promise.all([
      carregadores[idioma](),
      // Sem elas o resto da tela continua traduzido.
      comNotasAntigas ? carregadoresDasNotasAntigas[idioma]().catch(() => ({})) : null,
    ])
    dic = notas ? { ...principal, ...notas } : principal
  } catch {
    return // sem rede para o pedaço do dicionário: segue em português
  }
  if (meu !== pedido) return
  observador?.disconnect()
  restaurarTudo()
  tradutor = criarTradutor(dic)
  instalarNoCanvas()
  observador = new MutationObserver(aoMutar)
  observador.observe(document.body, {
    subtree: true, childList: true, characterData: true,
    attributes: true, attributeFilter: [...ATRIBUTOS],
  })
  traduzirArvore(document.body)
}

/** A tela de Patch notes chama antes de mostrar as antigas. */
export async function traduzirNotasAntigas(): Promise<void> {
  if (comNotasAntigas) return
  comNotasAntigas = true
  if (iniciado) await aplicar(idiomaAtual())
}

/** Tradução de um texto avulso (ex.: document.title, alert). */
export function traduzirTexto(texto: string): string {
  return tradutor?.traduzir(texto) ?? texto
}

let iniciado = false
export function iniciarTraducao() {
  if (iniciado || typeof document === 'undefined') return
  iniciado = true
  void aplicar(idiomaAtual())
  aoMudarIdioma(() => { void aplicar(idiomaAtual()) })
}
