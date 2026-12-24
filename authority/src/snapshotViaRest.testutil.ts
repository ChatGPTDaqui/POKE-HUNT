import { vi } from 'vitest'
// Só para testes: emula `ler_snapshot_do_flush` (migration 20261214120000)
// com os mesmos caminhos REST que o servidor pedia antes da RPC única. Assim os
// testes que mockam `selecionar`/`selecionarTudo` por caminho continuam
// verificando os mesmos filtros (`location=eq.team`, missões só no /estado...).
type Sel = (cfg: unknown, caminho: string) => Promise<unknown[]>

export async function emularSnapshotViaRest(
  cfg: unknown,
  a: { p_user: string; p_com_bag: boolean; p_com_dex: boolean; p_com_missoes: boolean; p_reivindicar: boolean },
  selecionar: Sel,
  selecionarTudo: Sel,
): Promise<Record<string, unknown>> {
  const u = a.p_user
  const [player, pokemon, items, pokedex, autoCatchRules, especialidades, missoesReivindicadas, ovos, contratos] = await Promise.all([
    selecionar(cfg, `players?user_id=eq.${u}&select=*`),
    selecionarTudo(cfg, `pokemon_instances?user_id=eq.${u}${a.p_com_bag ? '' : '&location=eq.team'}&select=*&order=id`),
    selecionarTudo(cfg, `player_items?user_id=eq.${u}&select=user_id,item_id,quantity,locked`),
    a.p_com_dex ? selecionarTudo(cfg, `player_pokedex?user_id=eq.${u}&select=user_id,species_id,normal_kills,shiny_kills`) : [],
    selecionarTudo(cfg, `player_auto_catch_rules?user_id=eq.${u}&select=user_id,species_id,ball_item_id`),
    selecionarTudo(cfg, `player_especialidades?user_id=eq.${u}&select=user_id,tipo,dano_nivel,defesa_nivel`),
    a.p_com_missoes ? selecionarTudo(cfg, `player_missoes_reivindicadas?user_id=eq.${u}&select=user_id,tipo,species_id`) : [],
    selecionarTudo(cfg, `player_ovos?user_id=eq.${u}&select=id,species_id,raridade,shiny,abates_restantes,na_equipe`),
    a.p_com_missoes ? selecionar(cfg, `player_contratos?user_id=eq.${u}&reivindicado=is.true&select=dia&limit=1`) : [],
  ])
  return {
    player: player?.[0] ?? null, pokemon: pokemon ?? [], items: items ?? [], pokedex: pokedex ?? [],
    autoCatchRules: autoCatchRules ?? [], especialidades: especialidades ?? [],
    missoesReivindicadas: missoesReivindicadas ?? [], ovos: ovos ?? [],
    contratosEntregues: (contratos ?? []).length, entregas: [],
  }
}

/**
 * Emula `gravar_estado_completo` (migration 20261214140000) com as escritas
 * REST antigas: `gravar_progresso` + apagar/inserir por tabela. Os testes de
 * diff continuam medindo QUAIS linhas sobem, que e o que importa.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function emularGravacaoViaRest(cfg: unknown, a: any, m: Record<string, any>, rpc: (...x: unknown[]) => Promise<any>) {
  const r = await rpc(cfg, 'gravar_progresso', { p_user_id: a.p_user, p_patch: a.p_patch, p_updated_at_esperado: a.p_updated_at_esperado })
  if (!r?.ok) return r
  const u = a.p_user
  const ops = a.p_ops ?? {}
  const tabelas: [string, string, string][] = [
    ['pokes', 'pokemon_instances', 'id'], ['itens', 'player_items', 'item_id'],
    ['dex', 'player_pokedex', 'species_id'], ['auto', 'player_auto_catch_rules', 'species_id'],
  ]
  for (const [chave, tabela, coluna] of tabelas) {
    const op = ops[chave]
    if (!op) continue
    if (op.remover?.length) await m.apagar?.(cfg, `${tabela}?user_id=eq.${u}&${coluna}=in.(${op.remover.join(',')})`)
    const linhas = op.gravar ?? op.somar
    if (linhas?.length) await m.inserir?.(cfg, tabela, linhas, { upsert: chave === 'pokes' ? 'id' : `user_id,${coluna}` })
  }
  return { ...r, dexSomada: ops.dex?.somar ?? [] }
}

/** Envolve o mock de `./db.js`: as RPCs novas viram as chamadas REST antigas. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function comSnapshotViaRest<T extends Record<string, any>>(m: T): T {
  const rpcOriginal = (m.chamarRpc ?? (async () => ({ ok: true }))) as (...a: unknown[]) => Promise<unknown>
  return {
    ...m,
    chamarRpc: vi.fn(async (cfg: unknown, nome: string, args: never) => {
      if (nome === 'ler_snapshot_do_flush') return emularSnapshotViaRest(cfg, args, m.selecionar, m.selecionarTudo)
      if (nome === 'gravar_estado_completo') return emularGravacaoViaRest(cfg, args, m, rpcOriginal)
      if (nome === 'abrir_janela_do_flush') {
        // O claim vira o PATCH condicional de antes; `[]` e a corrida perdida.
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const a = args as any
        const linhas = await m.atualizarRetornando(
          cfg,
          `game_sessions?id=eq.${a.p_session_id}&closed_at=is.null&last_flush_at=eq.${encodeURIComponent(a.p_ancora_lida)}`,
          { last_flush_at: a.p_nova_ancora, flushing_since: a.p_marca },
        )
        if (!linhas?.length) return null
        return emularSnapshotViaRest(cfg, { ...a, p_com_missoes: false, p_reivindicar: true }, m.selecionar, m.selecionarTudo)
      }
      if (nome === 'gravar_e_fechar_janela') {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { p_sessao, p_abates_ovos, p_contadores, p_hall, ...gravacao } = args as any
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const r: any = await emularGravacaoViaRest(cfg, gravacao, m, rpcOriginal)
        if (!r?.ok) return r
        if (p_hall) await m.inserir?.(cfg, 'hall_da_fama', { user_id: gravacao.p_user, conquista: p_hall }, { upsert: 'user_id,conquista' })
        const novas = await rpcOriginal(cfg, 'fechar_janela_do_flush', { p_user: gravacao.p_user, p_sessao, p_abates_ovos, p_contadores })
        return { ...r, novas: Array.isArray(novas) ? novas : [] }
      }
      return rpcOriginal(cfg, nome, args)
    }),
  }
}
