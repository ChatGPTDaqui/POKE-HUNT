// Sorteios de IV ja pagos que esperam a escolha do jogador (evento de Natal).
// Ficam no servidor: recarregar a pagina mostra o mesmo resultado.
import { supabase } from '@/lib/supabase'
import type { PokeInstance } from '@/data/pokes'

export interface SorteioDeIv {
  pokeUid: string
  ivs: PokeInstance['ivs']
}

/** A RLS so devolve os do proprio jogador. Lanca em falha de rede. */
export async function lerSorteiosDeIv(): Promise<SorteioDeIv[]> {
  const { data, error } = await supabase
    .from('iv_sorteio_pendente')
    .select('poke_id, iv_hp, iv_atk_fis, iv_atk_esp, iv_def, iv_def_esp, iv_speed')
    .order('created_at')
  if (error) throw error
  return (data ?? []).map((l) => ({
    pokeUid: l.poke_id,
    ivs: { hp: l.iv_hp, atkFis: l.iv_atk_fis, atkEsp: l.iv_atk_esp, def: l.iv_def, defEsp: l.iv_def_esp, speed: l.iv_speed },
  }))
}
