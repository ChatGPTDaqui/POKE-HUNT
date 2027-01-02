// Toasts flutuantes que somem sozinhos, empilhados sob o topo da tela. A regra
// de "canal 'combat' vai SO pro log, nunca vira toast" ja vive na store
// (toastStore#pushToast) — aqui e so renderizar a fila.
//
// `pointer-events: none` na pilha inteira: um toast que aparece bem no meio da
// tela nao pode roubar um clique do jogador.
import { useEffect } from 'react'
import { useToastStore, type ToastEntry, type ToastType } from '@/stores/toastStore'
import { useCelebracaoStore } from '@/stores/celebracaoStore'
import { useJanelaSobreOCampo } from '@/stores/janelaSobreOCampo'
import { useDeviceMode } from '@/stores/uiStore'
import { TextoComRealce } from '@/components/shared/TextoComRealce'

// 12/12/2026: 2,5s não dava para ler. Agora o tempo cresce com o texto:
// no mínimo 5s, mais 60ms por caractere, no máximo 10s.
export function duracaoDoToast(mensagem: string): number {
  return Math.min(10_000, Math.max(5_000, 2_000 + mensagem.length * 60))
}

const TYPE_COLOR: Record<ToastType, string> = {
  gold: 'var(--color-gold)',
  levelup: '#7dd3fc',
  success: 'var(--color-ok)',
  loot: 'var(--color-ok)',
  error: 'var(--color-bad)',
  'capture-success': 'var(--color-ok)',
  'capture-fail': 'var(--color-warn)',
  info: 'var(--color-n300)',
}

function useToastsVisiveis(): ToastEntry[] {
  const toasts = useToastStore((s) => s.toasts)
  const { compacto } = useDeviceMode()

  // No celular so ERRO vira toast. Todo toast tambem vira linha de chat
  // (`pushToast` escreve nos dois), e no compacto essa linha ja esta na tela o
  // tempo todo, no ticker acima da doca — o toast era a MESMA frase, uma
  // segunda vez, cobrindo o campo de batalha. Erro fica porque significa que
  // uma acao do jogador falhou: isso precisa interromper, nao esperar ele
  // olhar pro ticker.
  return compacto ? toasts.filter((t) => t.type === 'error') : toasts
}

export function ToastStack() {
  const janelaAberta = useJanelaSobreOCampo()
  const avisos = useToastsVisiveis().filter((t) => !RECOMPENSA.has(t.type))
  // O banner de celebracao ocupa a mesma faixa por 10s: o aviso desce.
  const comBanner = useCelebracaoStore((s) => s.fila.length > 0) && !janelaAberta
  return (
    <div className={`pointer-events-none absolute ${comBanner ? 'top-[15em]' : 'top-[7.5em]'} left-1/2 z-[70] flex -translate-x-1/2 flex-col items-center gap-[.4em]`}>
      {avisos.map((toast) => <Toast key={toast.id} toast={toast} />)}
    </div>
  )
}

/**
 * Recompensa de batalha sai a toda hora: na lateral ela nao cobre a luta, e fica
 * em ULTIMO plano (pedido do dono, 01/01/2027): atras do chat, dos cartoes e de
 * toda a HUD. Por isso nao tem z-index e e montada ANTES de `#camada-hud`: um z
 * qualquer aqui a poria na frente das partes da HUD que nao tem z.
 */
export function RecompensasDeCampo() {
  const recompensas = useToastsVisiveis().filter((t) => RECOMPENSA.has(t.type))
  return (
    <div data-recompensas className="pointer-events-none absolute top-[15em] left-[.5em] flex max-w-[17em] flex-col items-start gap-[.35em]">
      {recompensas.map((toast) => <Toast key={toast.id} toast={toast} lateral />)}
    </div>
  )
}

/** Baloes que vao para a lateral da tela. */
const RECOMPENSA: ReadonlySet<ToastType> = new Set(['loot', 'capture-success', 'capture-fail'])

function Toast({ toast, lateral = false }: { toast: ToastEntry; lateral?: boolean }) {
  const dismissToast = useToastStore((s) => s.dismissToast)

  useEffect(() => {
    const id = setTimeout(() => dismissToast(toast.id), duracaoDoToast(toast.message))
    return () => clearTimeout(id)
  }, [toast.id, toast.message, dismissToast])

  const color = TYPE_COLOR[toast.type] ?? TYPE_COLOR.info
  return (
    <div
      className="rounded-lg border bg-background/92 px-[.65em] py-[.5em] text-[.8em] shadow-lg backdrop-blur-sm"
      style={{ borderColor: color, color, animation: `${lateral ? 'hud-toast-lateral' : 'hud-toast-in'} .22s ease-out` }}
    >
      <TextoComRealce texto={toast.message} realce={toast.realce} />
    </div>
  )
}
