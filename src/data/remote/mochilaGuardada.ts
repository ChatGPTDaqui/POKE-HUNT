// Copia da mochila neste aparelho (IndexedDB), pra proxima leitura buscar so o que
// mudou. Uma conta de 22 mil POKEs baixava tudo de novo a cada abertura.
// Tudo aqui falha em silencio: sem a copia, a leitura completa de sempre resolve.
import { COLUNAS_DE_POKE, type LinhaLidaDePoke } from './playerMapper'

export type LinhaGuardada = LinhaLidaDePoke & { updated_at: string }
interface Copia { versao: string; linhas: LinhaGuardada[] }

const TABELA = 'mochila'
// Coluna nova na leitura invalida a copia: linha velha viria sem ela.
const VERSAO = COLUNAS_DE_POKE
const chaveDe = (userId: string) => `${import.meta.env.VITE_SUPABASE_SCHEMA ?? 'public'}:${userId}`

function abrir(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const pedido = indexedDB.open('poke-mochila', 1)
    pedido.onupgradeneeded = () => { pedido.result.createObjectStore(TABELA) }
    pedido.onsuccess = () => resolve(pedido.result)
    pedido.onerror = () => reject(pedido.error)
    pedido.onblocked = () => reject(new Error('mochila guardada bloqueada'))
  })
}

export async function lerMochilaGuardada(userId: string): Promise<LinhaGuardada[] | null> {
  try {
    const banco = await abrir()
    try {
      const copia = await new Promise<Copia | undefined>((resolve, reject) => {
        const pedido = banco.transaction(TABELA).objectStore(TABELA).get(chaveDe(userId))
        pedido.onsuccess = () => resolve(pedido.result as Copia | undefined)
        pedido.onerror = () => reject(pedido.error)
      })
      return copia?.versao === VERSAO && copia.linhas.length ? copia.linhas : null
    } finally { banco.close() }
  } catch { return null }
}

/** Guarda so a conta atual: a copia de outra conta neste aparelho e descartada. */
export async function guardarMochila(userId: string, linhas: LinhaGuardada[]): Promise<void> {
  try {
    const banco = await abrir()
    try {
      await new Promise<void>((resolve, reject) => {
        const t = banco.transaction(TABELA, 'readwrite')
        t.objectStore(TABELA).clear()
        t.objectStore(TABELA).put({ versao: VERSAO, linhas } satisfies Copia, chaveDe(userId))
        t.oncomplete = () => resolve()
        t.onerror = () => reject(t.error)
        t.onabort = () => reject(t.error)
      })
    } finally { banco.close() }
  } catch { /* sem espaco ou modo privado: a proxima leitura vem completa */ }
}
