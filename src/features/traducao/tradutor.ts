// Tradutor de textos do jogo (português → inglês/espanhol).
//
// O jogo foi escrito em português com os textos direto no JSX e nos dados.
// Em vez de reescrever 200 telas com chaves, a tradução acontece na saída:
// cada texto visível é procurado num dicionário cuja CHAVE é o próprio texto
// em português. Sem entrada, o texto fica como está (português), então uma
// frase esquecida nunca quebra a tela; só aparece sem tradução.
//
// Regras da chave (as mesmas do script que extrai os textos):
// - espaços colapsados e aparados;
// - toda sequência numérica (12, 1.234, 3,5) vira `#`; a tradução usa `#`
//   nos mesmos lugares e recebe os números de volta, em ordem;
// - textos montados com template literal viram padrões com `{0}`, `{1}`...;
//   o trecho capturado também passa pelo tradutor (nome de item, de bioma).

export type Dicionario = Readonly<Record<string, string>>

const NUMERO = /\d+(?:[.,]\d+)*/g
const TEM_LETRA = /[A-Za-zÀ-ÿ]/

interface Padrao {
  re: RegExp
  // ordem dos grupos: índice do {n} ou -1 para `#`
  grupos: number[]
  destino: string
  ancora: string
}

export interface Tradutor {
  traduzir(texto: string): string | null
}

function escapar(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function compilarPadrao(chave: string, destino: string): Padrao | null {
  const partes = chave.split(/(\{\d+\}|#)/)
  const grupos: number[] = []
  let fonte = '^'
  let ancora = ''
  const ultima = partes.filter(Boolean).at(-1)
  let anterior = ''
  for (const p of partes) {
    if (!p) continue
    const m = /^\{(\d+)\}$/.exec(p)
    if (m) {
      grupos.push(Number(m[1]))
      // Lacuna final colada na pontuação ("{0} desmaiou!{1}") é um complemento
      // opcional: pode vir vazia.
      fonte += p === ultima && /[!.?)]$/.test(anterior) ? '(.*?)' : '(.+?)'
      anterior = p
      continue
    }
    anterior = p
    if (p === '#') { grupos.push(-1); fonte += '(\\d+(?:[.,]\\d+)*)'; continue }
    if (p.length > ancora.length) ancora = p
    fonte += escapar(p)
  }
  // Padrão só de lacunas ("{0} {1}") casaria qualquer coisa.
  if ((ancora.match(/[A-Za-zÀ-ÿ]/g)?.length ?? 0) < 2) return null
  return { re: new RegExp(fonte + '$'), grupos, destino, ancora }
}

const LIMITE_CACHE = 8000

export function criarTradutor(dic: Dicionario): Tradutor {
  const exatos = new Map<string, string>()
  const padroes: Padrao[] = []
  for (const [chave, destino] of Object.entries(dic)) {
    if (!destino) continue
    if (/\{\d+\}/.test(chave)) {
      const p = compilarPadrao(chave, destino)
      if (p) padroes.push(p)
    } else {
      exatos.set(chave, destino)
    }
  }
  // Padrões mais específicos (âncora maior) primeiro.
  padroes.sort((a, b) => b.ancora.length - a.ancora.length)

  const cache = new Map<string, string | null>()

  function nucleo(texto: string, profundidade: number): string | null {
    const numeros: string[] = []
    const chave = texto.replace(NUMERO, (n) => { numeros.push(n); return '#' })
    const exato = exatos.get(chave)
    if (exato !== undefined) {
      let i = 0
      return exato.replace(/#/g, () => numeros[i++] ?? '#')
    }
    if (profundidade > 2) return null
    for (const p of padroes) {
      if (!texto.includes(p.ancora)) continue
      const m = p.re.exec(texto)
      if (!m) continue
      const valores: Record<number, string> = {}
      const nums: string[] = []
      p.grupos.forEach((g, i) => {
        const v = m[i + 1]
        if (g === -1) nums.push(v)
        else valores[g] = traduzirInterno(v, profundidade + 1) ?? v
      })
      let n = 0
      return p.destino
        .replace(/\{(\d+)\}/g, (_, k) => valores[Number(k)] ?? '')
        .replace(/#/g, () => nums[n++] ?? '#')
    }
    return null
  }

  function traduzirInterno(texto: string, profundidade: number): string | null {
    if (!TEM_LETRA.test(texto)) return null
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(texto)!
    const meio = m[2].replace(/\s+/g, ' ')
    const r = nucleo(meio, profundidade)
    return r === null ? null : m[1] + r + m[3]
  }

  return {
    traduzir(texto) {
      const c = cache.get(texto)
      if (c !== undefined) return c
      const r = traduzirInterno(texto, 0)
      if (cache.size > LIMITE_CACHE) cache.clear()
      cache.set(texto, r)
      return r
    },
  }
}
