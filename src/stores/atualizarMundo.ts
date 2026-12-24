// O "produce" do mundo da caçada: mesma semantica do immer (o estado publicado
// nunca muda, parte igual mantem a referencia), sem Proxy no caminho.
//
// O immer entrega um Proxy, e a simulacao le milhares de campos por tick: era ali
// que ia a maior parte da CPU (24/12/2026). Aqui a receita recebe uma COPIA comum,
// escreve nela a vontade, e depois a copia e comparada com o estado anterior: o
// que ficou igual volta a ser o objeto antigo, para os seletores do React nao
// redesenharem a toa.
//
// So serve para arvore de dados puros e pequena, como `WorldState`. O mapa
// (`mapDef`) e catalogo: entra por referencia, e a receita o TROCA, nunca o edita.
type Objeto = Record<string, unknown>

const POR_REFERENCIA = 'mapDef'

function copiar(valor: unknown): unknown {
  if (typeof valor !== 'object' || valor === null) return valor
  if (Array.isArray(valor)) {
    const lista = new Array<unknown>(valor.length)
    for (let i = 0; i < valor.length; i++) lista[i] = copiar(valor[i])
    return lista
  }
  const copia: Objeto = {}
  for (const chave in valor) copia[chave] = copiar((valor as Objeto)[chave])
  return copia
}

/** Devolve `antes` se nada mudou; senao `depois`, com as partes iguais trocadas pelas de `antes`. */
function reaproveitar(antes: unknown, depois: unknown): unknown {
  if (Object.is(antes, depois)) return antes
  if (typeof antes !== 'object' || typeof depois !== 'object' || antes === null || depois === null) return depois
  // Objeto congelado veio de fora (ex.: POKE do gameStateStore): nao se mexe nele.
  if (Object.isFrozen(depois)) return depois
  if (Array.isArray(depois)) {
    if (!Array.isArray(antes)) return depois
    let igual = antes.length === depois.length
    for (let i = 0; i < depois.length; i++) {
      if (i >= antes.length) break
      const filho = reaproveitar(antes[i], depois[i])
      if (!Object.is(filho, antes[i])) igual = false
      depois[i] = filho
    }
    return igual ? antes : depois
  }
  if (Array.isArray(antes)) return depois
  let igual = true
  let chaves = 0
  const a = antes as Objeto
  const d = depois as Objeto
  for (const chave in d) {
    chaves++
    const novo = d[chave]
    const filho = reaproveitar(a[chave], novo)
    if (!Object.is(filho, novo)) d[chave] = filho
    if (igual && (!Object.is(filho, a[chave]) || (filho === undefined && !(chave in a)))) igual = false
  }
  if (igual) for (const _ in a) chaves--
  return igual && chaves === 0 ? antes : depois
}

/** So em desenvolvimento e teste: escrever no estado publicado estoura, como no immer. */
function congelar(valor: unknown): void {
  if (typeof valor !== 'object' || valor === null || Object.isFrozen(valor)) return
  Object.freeze(valor)
  for (const filho of Object.values(valor)) congelar(filho)
}

export function atualizarMundo<T extends object>(
  atual: T, receita: (rascunho: T) => void, congela: boolean = import.meta.env?.DEV ?? false,
): T {
  const a = atual as Objeto
  const rascunho: Objeto = {}
  for (const chave in a) rascunho[chave] = chave === POR_REFERENCIA ? a[chave] : copiar(a[chave])
  receita(rascunho as T)
  let mudou = false
  for (const chave in rascunho) {
    if (chave !== POR_REFERENCIA) rascunho[chave] = reaproveitar(a[chave], rascunho[chave])
    if (!Object.is(rascunho[chave], a[chave]) || !(chave in a)) mudou = true
  }
  if (!mudou) for (const chave in a) if (!(chave in rascunho)) mudou = true
  if (!mudou) return atual
  if (congela) congelar(rascunho)
  return rascunho as T
}
