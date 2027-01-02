// Titulo ou skin liberado no meio da sessao vira banner (01/01/2027, pedido do
// dono). So o que NAO veio de conquista: a conquista ja tem o banner dela, que
// mostra o titulo e a skin juntos.
import { useEffect, useRef } from 'react'
import { SKINS_DO_TREINADOR } from '@/data/skinsDoTreinador'
import { tituloPorId } from '@/data/titulos'
import { celebracaoStore } from '@/stores/celebracaoStoreVanilla'
import { useAuthStore } from '@/stores/authStore'
import { useNovidades } from './novidades'

/** As chaves que entraram e pedem banner proprio. */
export function liberadosParaCelebrar(antes: readonly string[], agora: readonly string[]): { titulos: string[]; skins: string[] } {
  const tinha = new Set(antes)
  const novas = agora.filter((k) => !tinha.has(k))
  const ids = (tipo: string) => novas.filter((k) => k.startsWith(`${tipo}:`)).map((k) => k.slice(tipo.length + 1))
  return {
    titulos: ids('titulo').filter((id) => tituloPorId(id)?.origem !== 'conquista'),
    skins: ids('skin').filter((id) => SKINS_DO_TREINADOR.find((s) => s.id === id)?.desbloqueio.t === 'marco'),
  }
}

export function useCelebrarLiberados(): void {
  const uid = useAuthStore((s) => s.user?.id ?? null)
  const agora = useNovidades().liberados?.perfil ?? null
  const antes = useRef<{ uid: string; chaves: string[] } | null>(null)
  useEffect(() => {
    if (!uid || !agora) return
    const visto = antes.current
    // Une em vez de trocar: refazer a Profissao nao comemora de novo o que voltou.
    antes.current = { uid, chaves: visto?.uid === uid ? [...new Set([...visto.chaves, ...agora])] : agora }
    if (visto?.uid !== uid) return
    const l = liberadosParaCelebrar(visto.chaves, agora)
    if (l.titulos.length || l.skins.length) celebracaoStore.getState().celebrar({ tipo: 'liberado', ...l })
  }, [uid, agora])
}
