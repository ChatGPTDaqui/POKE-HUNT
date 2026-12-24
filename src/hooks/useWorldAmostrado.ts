// Le o mundo a 10 Hz em vez de a cada tick. O `player` troca de identidade 60x
// por segundo durante a cacada, e um componente que o assina inteiro renderiza
// junto. Pra HUD que so mostra contagem regressiva, 10 leituras por segundo sao
// indistinguiveis. Mudanca de `chave` (ex.: outro POKE em campo) passa na hora.
import { useRef, useSyncExternalStore } from 'react'
import { useWorldStore, type WorldStore } from '@/stores/worldStore'

export const INTERVALO_DE_AMOSTRA_MS = 100

export function useWorldAmostrado<T>(
  seletor: (s: WorldStore) => T,
  chave: (valor: T) => unknown = () => null,
): T {
  const refs = useRef({ seletor, chave })
  refs.current = { seletor, chave }
  const amostra = useRef<{ valor: T } | null>(null)
  amostra.current ??= { valor: seletor(useWorldStore.getState()) }

  const assinar = useRef((avisar: () => void) => {
    let timer: ReturnType<typeof setTimeout> | null = null
    let ultima = 0
    const publicar = () => {
      if (timer != null) clearTimeout(timer)
      timer = null
      ultima = performance.now()
      const valor = refs.current.seletor(useWorldStore.getState())
      if (Object.is(valor, amostra.current!.valor)) return
      amostra.current = { valor }
      avisar()
    }
    const parar = useWorldStore.subscribe((s) => {
      const valor = refs.current.seletor(s)
      const atual = amostra.current!.valor
      if (Object.is(valor, atual)) return
      const falta = INTERVALO_DE_AMOSTRA_MS - (performance.now() - ultima)
      if (falta <= 0 || refs.current.chave(valor) !== refs.current.chave(atual)) publicar()
      else timer ??= setTimeout(publicar, falta)
    })
    // O mundo pode ter mudado entre o render e esta assinatura.
    publicar()
    return () => {
      parar()
      if (timer != null) clearTimeout(timer)
    }
  }).current

  return useSyncExternalStore(assinar, () => amostra.current!.valor)
}
