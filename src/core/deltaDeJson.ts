// Diferenca entre dois valores JSON, para o flush responder so com o que mudou
// (consumo do Supabase, 01/01/2027). O servidor calcula contra a base que o
// proprio aparelho mandou no pedido, entao aplicar na mesma base devolve
// exatamente o estado do servidor: nao ha versao guardada pra sair de sincronia.

/** `v` troca o valor; `o` muda chaves de objeto (`r` remove); `a` muda posicoes de lista. */
export type Delta =
  | { v: unknown }
  | { o: Record<string, Delta>; r?: string[] }
  | { a: Record<string, Delta> }

type Objeto = Record<string, unknown>
const ehObjeto = (x: unknown): x is Objeto => typeof x === 'object' && x !== null && !Array.isArray(x)

/** `undefined` = iguais. Os dois lados tem de ser JSON puro (sem `undefined` dentro). */
export function diferenca(base: unknown, novo: unknown): Delta | undefined {
  if (Object.is(base, novo)) return undefined
  if (Array.isArray(base) && Array.isArray(novo) && base.length === novo.length) {
    const a: Record<string, Delta> = {}
    novo.forEach((valor, i) => {
      const d = diferenca(base[i], valor)
      if (d) a[i] = d
    })
    return Object.keys(a).length ? { a } : undefined
  }
  if (ehObjeto(base) && ehObjeto(novo)) {
    const o: Record<string, Delta> = {}
    for (const [chave, valor] of Object.entries(novo)) {
      const d = Object.hasOwn(base, chave) ? diferenca(base[chave], valor) : { v: valor }
      if (d) o[chave] = d
    }
    const r = Object.keys(base).filter((chave) => !Object.hasOwn(novo, chave))
    if (r.length) return { o, r }
    return Object.keys(o).length ? { o } : undefined
  }
  return { v: novo }
}

/** Devolve um valor novo; a base nao e alterada. Delta que nao casa com a base lanca. */
export function aplicarDiferenca(base: unknown, delta: Delta | undefined): unknown {
  if (!delta) return base
  if ('v' in delta) return delta.v
  if ('a' in delta) {
    if (!Array.isArray(base)) throw new Error('delta de lista sobre outra forma')
    const lista = [...base]
    for (const [i, d] of Object.entries(delta.a)) lista[Number(i)] = aplicarDiferenca(base[Number(i)], d)
    return lista
  }
  if (!ehObjeto(base)) throw new Error('delta de objeto sobre outra forma')
  const objeto: Objeto = { ...base }
  for (const chave of delta.r ?? []) delete objeto[chave]
  for (const [chave, d] of Object.entries(delta.o)) objeto[chave] = aplicarDiferenca(base[chave], d)
  return objeto
}
