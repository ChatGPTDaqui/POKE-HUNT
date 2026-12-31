// O convite de troca em qualquer tela, e o caminho de volta para a mesa aberta.
// Sem isto o convidado só descobria se abrisse a tela Troca por conta própria.
import { ArrowsLeftRight } from '@phosphor-icons/react'
import { CAMADA_DOS_AVISOS } from '@/components/camadaDosAvisos'
import { GameButton } from '@/components/game/controls'
import { usePassoQueTranca } from '@/features/primeirosPassos/useDesbloqueio'
import { useUiStore } from '@/stores/uiStore'
import { Prazo, useNickDoOutro } from './TrocaMenu'
import { useTroca } from './useTroca'

export function AvisoDeTroca() {
  const troca = useTroca()
  const nick = useNickDoOutro(troca.outroId)
  const naTela = useUiStore((s) => s.currentScreen === 'troca')
  const abrirTela = useUiStore((s) => s.openScreen)
  const trancada = usePassoQueTranca('troca') != null
  const { sessao } = troca
  if (!sessao || naTela) return null

  if (sessao.estado === 'convidada' && troca.papel === 'convidado') {
    return (
      <div data-keep-open role="alertdialog" aria-label="Convite de troca" className="troca-aviso fixed top-[16em] left-1/2 z-[55] -translate-x-1/2">
        <span className="flex items-center gap-[.5em]">
          <ArrowsLeftRight aria-hidden className="shrink-0 text-[1.4em]" />
          <span className="min-w-0 flex-1"><strong data-sem-traducao>{nick}</strong> <span>quer trocar com você.</span></span>
          <Prazo ate={sessao.expiraEm} />
        </span>
        {trancada ? <span className="troca-nota">A Troca ainda está trancada para você. Avance na Jornada para liberar.</span> : null}
        <span className="troca-aviso-acoes">
          <GameButton carregando={troca.ocupado} onClick={() => { void troca.encerrar() }}>Recusar</GameButton>
          {trancada ? null : (
            <GameButton variant="primary" carregando={troca.ocupado} onClick={() => { void troca.aceitar().then((ok) => { if (ok) abrirTela('troca') }) }}>Aceitar</GameButton>
          )}
        </span>
      </div>
    )
  }

  return (
    <button
      type="button"
      data-keep-open
      onClick={() => abrirTela('troca')}
      className={`troca-aviso fixed top-[16em] left-1/2 ${CAMADA_DOS_AVISOS} w-auto! -translate-x-1/2 flex-row! items-center text-[.85em]`}
    >
      <ArrowsLeftRight aria-hidden />
      <span>{sessao.estado === 'convidada' ? 'Convite de troca enviado' : 'Voltar para a troca'}</span>
      <Prazo ate={sessao.expiraEm} />
    </button>
  )
}
