// Tradução da Wiki e das Dicas no build. O texto é escrito uma vez, em
// português, e cada bloco (parágrafo, item, célula) é procurado nos dicionários
// en.ts/es.ts daqui e, depois, nos do próprio jogo (nomes de bioma, item,
// habilidade, clima...). A chave é o próprio texto: mudou o português, a
// tradução antiga deixa de casar. Bloco sem tradução sai em português e o build
// avisa; `npm run conferir` reprova (ver astro.config.mjs).
//
// Na chave, número vira `#` e as marcações que não são <b>/<i>/<code>
// viram <A>, <B>... na ordem em que aparecem (links, chips de tipo, imagens).
import JOGO_EN from '@/features/traducao/dicionarios/en'
import JOGO_ES from '@/features/traducao/dicionarios/es'
import NOTAS_EN from '@/features/traducao/dicionarios/enNotasAntigas'
import NOTAS_ES from '@/features/traducao/dicionarios/esNotasAntigas'
import { criarTradutor, type Dicionario, type Tradutor } from '@/features/traducao/tradutor'
import EN from './en'
import ES from './es'

type Outro = 'en' | 'es'

const GAME_EN = { ...JOGO_EN, ...NOTAS_EN }
const GAME_ES = { ...JOGO_ES, ...NOTAS_ES }

// Padrão curto do jogo ("{0} de {1}") casaria com qualquer frase da Wiki.
const doJogo = (dic: Dicionario): Dicionario =>
  Object.fromEntries(Object.entries(dic).filter(([k]) => !/\{\d+\}/.test(k) || k.replace(/\{\d+\}|[^A-Za-zÀ-ÿ]/g, '').length >= 25))

const tradutores: Record<Outro, [Tradutor, Tradutor]> = {
  en: [criarTradutor(EN), criarTradutor({ ...doJogo(GAME_EN), ...EN })],
  es: [criarTradutor(ES), criarTradutor({ ...doJogo(GAME_ES), ...ES })],
}

// 1.234 e 0,1 são formato brasileiro (e espanhol); em inglês trocam os sinais.
const numerosEmIngles = (s: string) =>
  s.replace(/\d{1,3}(?:\.\d{3})+(?![\d])|\d+,\d+/g, (n) => (n.includes(',') ? n.replace(',', '.') : n.replace(/\./g, ',')))

export const tradutorDe = (lang: Outro): Tradutor => ({
  traduzir(texto) {
    const [site, tudo] = tradutores[lang]
    const r = site.traduzir(texto) ?? tudo.traduzir(texto)
    return r !== null && lang === 'en' ? numerosEmIngles(r) : r
  },
})

// Faltas do build inteiro, lidas pelo astro.config.mjs no fim.
const faltas: Set<string> = ((globalThis as Record<string, unknown>).__faltasDeTraducao ??= new Set<string>()) as Set<string>

/** Nome próprio, tipo ou sigla: igual nos três idiomas. */
const IGUAIS = new Set(['Wiki', 'Poke Inspiration', 'Pokédex', 'Shiny', 'shiny', 'HP', 'PvP', 'STAB', 'Lance', 'ATK \\ DEF', 'Lv #', 'Flinch', 'Status', 'Social', 'Hospital', 'Hunt', 'Menu', 'Menus', 'ULTRA', 'LEGENDARY', 'MYTHIC', 'Lv', '#×', '~#×', 'Tundra', 'Lure', 'Endure', 'Destiny Bond', 'Light Screen', 'Lucky Chant', 'Mist', 'Reflect', 'Safeguard', 'Wide Guard', 'Protect / Detect'])
const NOMES = (((globalThis as Record<string, unknown>).__nomesProprios ??= new Set<string>()) as Set<string>)
/** Registra nomes que não se traduzem (espécies, golpes, tipos). */
export const naoTraduzir = (nomes: Iterable<string>) => { for (const n of nomes) NOMES.add(n) }

// Textos montados pelos dados: "Praia, Lago", "Mata: Selva · Urbano: Dojo",
// "Chuva 40%", "Campo Aberto 3–5", "Social:". Só vale se TODA parte for conhecida;
// senão a frase inteira conta como falta.
function porPartes(texto: string, lang: Outro): string | null {
  if (NOMES.has(texto.trim()) || IGUAIS.has(texto.trim()) || !/[A-Za-zÀ-ÿ]/.test(texto)) return texto
  const conhecido = (s: string) => tradutorDe(lang).traduzir(s) ?? porPartes(s, lang)
  for (const sep of [' · ', ', ']) {
    if (!texto.includes(sep)) continue
    const partes = texto.split(sep).map(conhecido)
    return partes.includes(null) ? null : partes.join(sep)
  }
  const m = /^([^<:\d]+(?: \d{2}(?=:))?)(: | \d+(?:%|–\d+)?$|:$)(.*)$/.exec(texto)
  if (!m) return null
  const [a, b] = [conhecido(m[1]), m[3] ? conhecido(m[3]) : '']
  return a === null || b === null ? null : a + m[2] + b
}

export function traduzirTexto(texto: string, lang: 'pt' | Outro): string {
  if (lang === 'pt') return texto
  if (!/[A-Za-zÀ-ÿ]/.test(texto)) return lang === 'en' ? numerosEmIngles(texto) : texto
  const r = tradutorDe(lang).traduzir(texto)
  if (r !== null) return r
  const composto = porPartes(texto, lang)
  if (composto !== null) return composto
  const chave = texto.trim().replace(/\s+/g, ' ').replace(/\d+(?:[.,]\d+)*/g, '#')
  if (!IGUAIS.has(chave)) faltas.add(`${lang}\t${chave}`)
  return texto
}

// ---------------- HTML ----------------
interface No { tag?: string; abre?: string; filhos?: No[]; texto?: string }
const VAZIAS = new Set(['img', 'br', 'input', 'hr', 'col'])
const LINHA = new Set(['b', 'i', 'code', 'br', 'a', 'span', 'small', 'time', 'img', 'strong', 'em'])
const NA_CHAVE = new Set(['b', 'i', 'code'])
const CRUAS = new Set(['script', 'style'])

function ler(html: string): No[] {
  const raiz: No = { filhos: [] }
  const pilha: No[] = [raiz]
  const re = /<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>|<\/([a-z0-9]+)\s*>|<([a-z0-9]+)((?:"[^"]*"|'[^']*'|[^>"'])*)>|[^<]+/gi
  for (const m of html.matchAll(re)) {
    const pai = pilha[pilha.length - 1]
    if (m[1] || m[0].startsWith('<!--')) pai.filhos!.push({ tag: 'script', abre: m[0] })
    else if (m[2]) {
      if (pilha.length < 2 || pai.tag !== m[2].toLowerCase()) throw new Error(`HTML da página mal fechado: ${m[0]} dentro de <${pai.tag}>`)
      pilha.pop()
    } else if (m[3]) {
      const no: No = { tag: m[3].toLowerCase(), abre: m[0], filhos: [] }
      pai.filhos!.push(no)
      if (!VAZIAS.has(no.tag!) && !m[0].endsWith('/>')) pilha.push(no)
    } else pai.filhos!.push({ texto: m[0] })
  }
  if (pilha.length !== 1) throw new Error(`HTML da página mal fechado: falta </${pilha[pilha.length - 1].tag}>`)
  return raiz.filhos!
}

const decodificar = (s: string) => s.replace(/&#39;/g, "'").replace(/&quot;|&#34;/g, '"').replace(/&nbsp;/g, '\u00a0')
const temLetra = (s = '') => /[A-Za-zÀ-ÿ]/.test(s.replace(/&[a-z]+;/g, ''))
const fecha = (no: No) => (VAZIAS.has(no.tag!) || no.abre!.endsWith('/>') ? '' : `</${no.tag}>`)
const textoDe = (no: No): string => no.texto ?? no.filhos!.map(textoDe).join('')
const emLinha = (no: No): boolean => no.texto !== undefined || (LINHA.has(no.tag!) && no.filhos!.every(emLinha))

export function traduzirHtml(html: string, lang: Outro, link: (href: string) => string): string {
  const abrir = (no: No) =>
    no.abre!
      .replace(/\b(aria-label|title|alt|placeholder|data-um|data-varios)="([^"]+)"/g, (_, a, v) => `${a}="${traduzirTexto(decodificar(v), lang).replace(/"/g, '&quot;')}"`)
      .replace(/\bhref="(\/[^"]*)"/g, (_, h) => `href="${link(h)}"`)

  const cru = (n: No): string => abrir(n) + lista(n.filhos!) + fecha(n)
  const solta = (s: string) => {
    const [, antes, meio, depois] = /^(\s*)([\s\S]*?)(\s*)$/.exec(decodificar(s))!
    return antes + traduzirTexto(meio, lang) + depois
  }

  function trecho(nos: No[]): string {
    // Sem texto solto entre as marcações (lista de links, chips): uma a uma.
    if (!nos.some((n) => temLetra(n.texto))) return nos.map((n) => (n.texto !== undefined ? solta(n.texto) : cru(n))).join('')
    // Bolinha de cor ou imagem na ponta não faz parte da frase.
    const solto = (n: No) => n.tag !== undefined && n.tag !== 'br' && !temLetra(textoDe(n))
    if (solto(nos[0])) return cru(nos[0]) + trecho(nos.slice(1))
    if (solto(nos[nos.length - 1])) return trecho(nos.slice(0, -1)) + cru(nos[nos.length - 1])
    const quebra = nos.findIndex((n) => n.tag === 'br')
    if (quebra >= 0) return trecho(nos.slice(0, quebra)) + cru(nos[quebra]) + trecho(nos.slice(quebra + 1))
    // "<b>Rótulo:</b> texto" e "Nome <etiqueta>": duas partes independentes.
    const partes = nos.filter((n) => temLetra(textoDe(n)))
    const rotulo = partes.length === 2 && nos[0].tag === 'b' && /:\s*$/.test(textoDe(nos[0]))
    const etiqueta = partes.length === 2 && ['span', 'small'].includes(nos[nos.length - 1].tag!) && !/class="tipo"/.test(nos[nos.length - 1].abre!)
    if (rotulo || etiqueta) return nos.map((n) => (n.texto !== undefined ? solta(n.texto) : cru(n))).join('')
    const guardados: No[] = []
    const montar = (n: No): string => {
      if (n.texto !== undefined) return decodificar(n.texto)
      const dentro = n.filhos!.map(montar).join('')
      if (NA_CHAVE.has(n.tag!)) return `<${n.tag}>${dentro}</${n.tag}>`
      const letra = String.fromCharCode(65 + guardados.length)
      guardados.push(n)
      const i = fecha(n) ? `<${letra}>${dentro}</${letra}>` : `<${letra}>`
      return i
    }
    const chave = nos.map(montar).join('')
    // `montar` guarda o filho antes do pai; a letra já ficou presa a cada nó.
    const [, antes, meio, depois] = /^(\s*)([\s\S]*?)(\s*)$/.exec(chave)!
    const r = traduzirTexto(meio, lang)
    for (let i = 0; i < guardados.length; i++) {
      const l = String.fromCharCode(65 + i)
      if (r.split(`<${l}>`).length !== 2) throw new Error(`Tradução (${lang}) perdeu a marcação <${l}>: ${r}`)
    }
    return antes + r.replace(/<(\/?)([A-Z])>/g, (_, f, l) => {
      const n = guardados[l.charCodeAt(0) - 65]
      return f ? fecha(n) : abrir(n)
    }) + depois
  }

  function lista(nos: No[]): string {
    let saida = ''
    let corrida: No[] = []
    const soltar = () => { if (corrida.length) saida += trecho(corrida); corrida = [] }
    for (const n of nos) {
      if (n.tag !== undefined && CRUAS.has(n.tag)) { soltar(); saida += n.abre }
      else if (emLinha(n)) corrida.push(n)
      else { soltar(); saida += abrir(n) + lista(n.filhos!) + fecha(n) }
    }
    soltar()
    return saida
  }
  return lista(ler(html))
}
