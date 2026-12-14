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

/** Envolve o mock de `./db.js`: `ler_snapshot_do_flush` vira as leituras REST antigas. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function comSnapshotViaRest<T extends Record<string, any>>(m: T): T {
  const rpcOriginal = m.chamarRpc as ((...a: unknown[]) => Promise<unknown>) | undefined
  return {
    ...m,
    chamarRpc: async (cfg: unknown, nome: string, args: never) => nome === 'ler_snapshot_do_flush'
      ? emularSnapshotViaRest(cfg, args, m.selecionar, m.selecionarTudo)
      : rpcOriginal?.(cfg, nome, args),
  }
}
