// Leitura da mochila (POKEs guardados) sob demanda.
//
// Por que ela nao vem mais no `GET /estado`: numa conta grande a mochila E o
// estado. Medido em 2026-08-17 na conta de 456 POKEs, `/estado` custava 226 KB
// e 97,8% disso era mochila — o resto do jogo inteiro (time, itens, Pokedex,
// carteira, automacoes) cabe em 5 KB. Numa conta de 5 mil POKEs a conta vira
// megabytes por carregamento de pagina, e o jogador paga isso mesmo que nunca
// abra a Mochila naquela sessao.
//
// Vai DIRETO ao PostgREST, sem passar pela Edge Function, de proposito: assim a
// leitura atravessa uma perna de egress em vez de duas (o servico teria que ler
// do banco e reescrever tudo na resposta). Escrita continua proibida pro
// cliente — RLS de escrita nas tabelas de jogador segue revogada, aqui e so
// `select` das linhas do proprio usuario.
import { supabase } from '@/lib/supabase'
import { COLUNAS_DE_POKE, rowToPoke } from './playerMapper'
import { guardarMochila, lerMochilaGuardada, type LinhaGuardada } from './mochilaGuardada'
import { acrescentarIdsDaReserva } from './playerRepository'
import type { PokeInstance } from '@/data/pokes'

// O PostgREST corta em 1000 linhas por request SEM ERRO NENHUM — 200 OK com a
// lista mutilada (ver "Gotchas conhecidos" no CLAUDE.md). Duas contas reais ja
// passam disso hoje. Entao: paginar, e conferir o total que o proprio servidor
// declarou em vez de confiar no tamanho do que chegou.
const TAMANHO_DA_PAGINA = 1000
const COLUNAS_DA_MOCHILA = `${COLUNAS_DE_POKE},updated_at` as const
const FOLGA_DO_DELTA_MS = 5 * 60_000

async function lerTudo(userId: string): Promise<LinhaGuardada[]> {
  const acumulado: LinhaGuardada[] = []
  let total: number | null = null

  for (let inicio = 0; ; inicio += TAMANHO_DA_PAGINA) {
    const { data, error, count } = await supabase
      .from('pokemon_instances')
      .select(COLUNAS_DA_MOCHILA, { count: inicio === 0 ? 'exact' : undefined })
      .eq('user_id', userId)
      .eq('location', 'bag')
      // Ordem estavel entre paginas. Sem ela o Postgres nao garante posicao
      // fixa entre duas requests e uma linha pode aparecer em duas paginas (ou
      // em nenhuma) — o mesmo cuidado que `selecionarTudo` toma no servidor.
      .order('id', { ascending: true })
      .range(inicio, inicio + TAMANHO_DA_PAGINA - 1)

    if (error) throw new Error(`Falha ao carregar a mochila: ${error.message}`)
    if (inicio === 0 && typeof count === 'number') total = count

    const pagina = data ?? []
    acumulado.push(...pagina)
    if (pagina.length < TAMANHO_DA_PAGINA) break
    // Guarda contra loop infinito se o `count` vier maior que o que o banco de
    // fato entrega (linha apagada no meio da paginacao).
    if (total != null && acumulado.length >= total) break
  }

  // Falha ALTA em vez de devolver lista curta: uma mochila silenciosamente
  // truncada e indistinguivel de "o jogador vendeu tudo", e as telas que leem
  // daqui oferecem venda em lote.
  if (total != null && acumulado.length !== total) {
    throw new Error(
      `Mochila incompleta: o banco declarou ${total} POKEs e chegaram ${acumulado.length}`,
    )
  }

  return acumulado
}

/**
 * A copia do aparelho mais o que mudou desde ela. `null` = nao fecha com o banco,
 * e quem chama le tudo.
 *
 * Por que a contagem basta: toda linha que esta na mochila agora ou nao mudou (esta
 * na copia) ou mudou (veio no delta, `updated_at` e mantido por trigger). O conjunto
 * montado so pode ter linha A MAIS (vendida, solta, trocada), nunca a menos — entao
 * total igual e conjunto igual. Com linha a mais, a lista de ids diz quais saem.
 */
async function lerSoOQueMudou(userId: string, copia: LinhaGuardada[]): Promise<LinhaGuardada[] | null> {
  const ultima = copia.reduce((m, l) => Math.max(m, Date.parse(l.updated_at)), 0)
  if (!ultima) return null
  // Folga: `updated_at` e o inicio da transacao, e uma demorada aparece depois.
  const desde = new Date(ultima - FOLGA_DO_DELTA_MS).toISOString()
  const porId = new Map(copia.map((l) => [l.id, l]))

  for (let inicio = 0; ; inicio += TAMANHO_DA_PAGINA) {
    const { data, error } = await supabase
      .from('pokemon_instances')
      .select(COLUNAS_DA_MOCHILA)
      .eq('user_id', userId)
      .gte('updated_at', desde)
      .order('id', { ascending: true })
      .range(inicio, inicio + TAMANHO_DA_PAGINA - 1)
    if (error) return null
    for (const l of data ?? []) {
      if (l.location === 'bag') porId.set(l.id, l)
      else porId.delete(l.id)
    }
    if ((data ?? []).length < TAMANHO_DA_PAGINA) break
  }

  const { count, error } = await supabase
    .from('pokemon_instances')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('location', 'bag')
  if (error || typeof count !== 'number' || count > porId.size) return null
  if (count === porId.size) {
    // Mesma ordem da leitura completa.
    return [...porId.values()].sort((a, b) => (a.id < b.id ? -1 : 1))
  }

  const vivos: LinhaGuardada[] = []
  for (let inicio = 0; ; inicio += TAMANHO_DA_PAGINA) {
    const { data, error: falha } = await supabase
      .from('pokemon_instances')
      .select('id')
      .eq('user_id', userId)
      .eq('location', 'bag')
      .order('id', { ascending: true })
      .range(inicio, inicio + TAMANHO_DA_PAGINA - 1)
    if (falha) return null
    for (const { id } of data ?? []) {
      const linha = porId.get(id)
      if (!linha) return null
      vivos.push(linha)
    }
    if ((data ?? []).length < TAMANHO_DA_PAGINA) break
  }
  return vivos.length === count ? vivos : null
}

export async function carregarMochilaRemota(): Promise<PokeInstance[]> {
  const { data: sessao } = await supabase.auth.getSession()
  const userId = sessao.session?.user.id
  if (!userId) throw new Error('sem sessão — faca login de novo')

  const copia = await lerMochilaGuardada(userId)
  const linhas = (copia && await lerSoOQueMudou(userId, copia)) ?? await lerTudo(userId)
  void guardarMochila(userId, linhas)

  // A partir daqui o estado local PASSA a representar a reserva, e o diff de
  // exclusao do save pode voltar a olhar pra ela (PH-182). Registrado aqui, e
  // nao na tela, porque e aqui que os dois fatos existem juntos: o `userId` da
  // sessao e a lista exata que vai pro estado. DEPOIS da conferencia de total,
  // de proposito — registrar uma leitura truncada como se fosse completa e
  // exatamente o que faria o save seguinte apagar o que nao chegou.
  acrescentarIdsDaReserva(userId, linhas.map((l) => l.id))
  return linhas.map(rowToPoke)
}

/**
 * As N aquisicoes mais recentes, pro "Log de capturas" do Perfil.
 *
 * Consulta propria em vez de `carregarMochilaRemota()`: o log mostra DEZ linhas,
 * e puxar 5 mil POKEs pra ordenar e cortar no cliente seria pagar a mochila
 * inteira por uma listinha. O conjunto e o mesmo que a tela usava antes
 * (`team` + `bag`) — POKE anunciado no Mercado continua fora.
 */
export async function carregarCapturasRecentes(limite: number, inicio = 0): Promise<PokeInstance[]> {
  const { data: sessao } = await supabase.auth.getSession()
  const userId = sessao.session?.user.id
  if (!userId) throw new Error('sem sessão — faca login de novo')

  const { data, error } = await supabase
    .from('pokemon_instances')
    .select(COLUNAS_DE_POKE)
    .eq('user_id', userId)
    .in('location', ['team', 'bag'])
    .order('created_at', { ascending: false })
    // `range` e nao `limit`: a aba Capturas do chat pagina de 200 em 200.
    .range(inicio, inicio + limite - 1)

  if (error) throw new Error(`Falha ao carregar as capturas: ${error.message}`)
  return (data ?? []).map(rowToPoke)
}
