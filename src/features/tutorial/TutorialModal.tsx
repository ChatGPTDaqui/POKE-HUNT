// Tutorial passo a passo.
//
// Modal proprio (nao uma `ScreenName`) porque ele aparece POR CIMA de qualquer
// tela e e disparado por evento, nao por clique de menu — no primeiro boot ele
// abre sozinho.
import { useTutorialStore } from '@/stores/tutorialStore'
import { Painel } from '@/components/game/Painel'
import { GameButton } from '@/components/game/controls'
import { cn } from '@/lib/utils'

// Abaixo da barra de status do topo (~4,7em, z 59, acima do tutorial em 56).
// O padrao da janela (7,5vh) fica por baixo dela em tela de ate ~1100px de
// altura e esconde o titulo.
const TOPO = 'max(7.5vh, 6em)'

export function TutorialModal() {
  const aberto = useTutorialStore((s) => s.aberto)
  const passo = useTutorialStore((s) => s.passo)
  const fechar = useTutorialStore((s) => s.fechar)
  const proximo = useTutorialStore((s) => s.proximo)
  const anterior = useTutorialStore((s) => s.anterior)
  const compacto = useTutorialStore((s) => s.compacto)
  const expandir = useTutorialStore((s) => s.expandir)

  if (!aberto) return null
  if (compacto) {
    return (
      <Painel
        winKey="tutorial"
        widthEm={26}
        defaultTop={TOPO}
        snap="conteudo"
        zIndex={56}
        backdropZIndex={55}
        onClose={fechar}
        title={aberto.titulo}
        footer={
          <div className="flex items-center justify-end gap-[.4em]">
            {aberto.passos.length > 0 && <GameButton onClick={expandir}>Ver tudo</GameButton>}
            <GameButton variant="primary" onClick={fechar}>Entendi</GameButton>
          </div>
        }
      >
        <p className="text-[.95em] leading-[1.55] text-menu-ink">{aberto.curto}</p>
      </Painel>
    )
  }
  const atual = aberto.passos[passo]
  const ultimo = passo === aberto.passos.length - 1

  return (
    <Painel
      winKey="tutorial"
      widthEm={30}
      defaultTop={TOPO}
      // Sheet de altura de conteudo no celular: o tutorial tem tres linhas de
      // texto e um rodape, e um sheet de meia tela ficaria com metade vazia.
      snap="conteudo"
      // Acima do painel de menu (31) e do painel Auto (40): o tutorial do Bot
      // fala sobre o painel do Bot, entao os dois podem estar abertos juntos.
      zIndex={56}
      backdropZIndex={55}
      onClose={fechar}
      title={aberto.titulo}
      footer={
        <div className="flex items-center justify-between gap-[.45em]">
          <div className="flex gap-[.3em]">
            {aberto.passos.map((_, i) => (
              <span
                key={i}
                className={cn(
                  'h-[.45em] w-[.45em] rounded-full transition-colors',
                  i === passo ? 'bg-menu-brand' : 'bg-menu-card',
                )}
              />
            ))}
          </div>
          <div className="flex gap-[.4em]">
            <GameButton onClick={anterior} disabled={passo === 0}>Voltar</GameButton>
            <GameButton variant="primary" onClick={proximo}>
              {ultimo ? 'Entendi' : 'Próximo'}
            </GameButton>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-[.45em]">
        <div className="text-[.72em] tracking-[.08em] text-menu-muted uppercase">
          Passo {passo + 1} de {aberto.passos.length}
        </div>
        <h3 className="text-[1.15em] font-semibold">{atual.titulo}</h3>
        <p className="text-[.9em] leading-[1.55] text-menu-ink">{atual.corpo}</p>
      </div>
    </Painel>
  )
}
