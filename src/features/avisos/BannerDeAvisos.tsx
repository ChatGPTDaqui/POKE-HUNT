// Banner de avisos: abre toda vez que o jogador entra no jogo, com o aviso do
// momento (data/avisos.ts) e um resumo das últimas notas de atualização, e
// leva para a aba Patch-notes das Configurações.
//
// Espera a vez: não abre por cima do relatório do farm offline, de um
// tutorial ou da tela de carregamento da hunt. Na sessão em que o jogador
// acabou de escolher o inicial ele não aparece — a primeira sessão já tem o
// próprio roteiro (tutorial de boas-vindas, Primeiros Passos).
import { useEffect, useState } from 'react'
import { Painel } from '@/components/game/Painel'
import { GameButton } from '@/components/game/controls'
import { AVISO_ATUAL, ATUALIZACOES_NO_BANNER } from '@/data/avisos'
import { sortedPatchNotes } from '@/data/patchNotes'
import { gen5SpriteUrl } from '@/data/gen5Sprites'
import { useCobreOCampo } from '@/stores/janelaSobreOCampo'
import { useTutorialStore } from '@/stores/tutorialStore'
import { useCenaStore } from '@/stores/cenaStore'
import { useCutsceneStore } from '@/stores/cutsceneStore'
import { useUiStore } from '@/stores/uiStore'
import { anoNovoAtivo } from '@/data/anoNovo'
import { usePresenteStore } from '@/stores/presenteStore'
import { BannerDeAnoNovo } from './BannerDeAnoNovo'
import './banner-de-avisos.css'

// Uma vez por carregamento da página: remontar o jogo (trocar de conta,
// voltar do login) não reabre o banner.
let jaMostrado = false
/** Só para testes. */
export function reiniciarBannerDeAvisos() {
  jaMostrado = false
}

// Endereço absoluto: `url()` dentro de variável CSS resolve relativo à folha
// de estilo onde é usada (/build/...), e não à página.
const ARTE = 'assets/biome-selector/mini/campo_aberto.webp'
const INICIAIS = ['bulbasaur', 'charmander', 'squirtle'] as const

export function BannerDeAvisos({ hasStarter, bloqueado }: { hasStarter: boolean; bloqueado: boolean }) {
  // Sem inicial no primeiro render = sessão do primeiro acesso.
  const [primeiraSessao] = useState(() => !hasStarter)
  const [aberto, setAberto] = useState(false)
  const tutorialAberto = useTutorialStore((s) => s.aberto != null)
  const emCutscene = useCutsceneStore((s) => s.cena != null)
  // O presente e o ovo chocando vêm antes do banner.
  const comPresente = usePresenteStore((s) => s.aberto)
  const verificando = usePresenteStore((s) => s.verificando)
  const emCena = useCenaStore((s) => s.fila.length > 0)
  const abrirPatchNotes = useUiStore((s) => s.abrirPatchNotes)

  const livre = hasStarter && !primeiraSessao && !bloqueado && !tutorialAberto && !emCutscene && !comPresente && !emCena
  useEffect(() => {
    // Lido na hora: o efeito do presente roda antes deste, no mesmo commit.
    if (!livre || jaMostrado || usePresenteStore.getState().verificando) return
    jaMostrado = true
    setAberto(true)
  }, [livre, verificando])

  useCobreOCampo(aberto)
  if (!aberto) return null

  const fechar = () => setAberto(false)
  const verPatchNotes = () => {
    setAberto(false)
    abrirPatchNotes()
  }
  if (anoNovoAtivo()) return <BannerDeAnoNovo fechar={fechar} verFuturo={() => { setAberto(false); abrirPatchNotes('futuro') }} />
  const notas = sortedPatchNotes().slice(0, ATUALIZACOES_NO_BANNER)

  return (
    <Painel
      winKey="avisos"
      widthEm={30}
      defaultTop="max(7vh, 5.5em)"
      zIndex={52}
      backdropZIndex={51}
      onClose={fechar}
      header={
        <div
          className="banner-avisos-arte"
          aria-hidden="true"
          style={{ '--banner-arte': `url(${new URL(ARTE, document.baseURI).href})` } as React.CSSProperties}
        >
          <span className="banner-avisos-selo">{AVISO_ATUAL.selo}</span>
          <div className="banner-avisos-time">
            {INICIAIS.map((id) => (
              <img key={id} src={gen5SpriteUrl(id)} alt="" draggable={false} />
            ))}
          </div>
        </div>
      }
      footer={
        <div className="flex items-center justify-end gap-[.4em]">
          <GameButton onClick={fechar}>Fechar</GameButton>
          <GameButton variant="primary" onClick={verPatchNotes}>Ver patch notes</GameButton>
        </div>
      }
    >
      <div className="banner-avisos flex flex-col gap-[.7em]">
        <section>
          <div className="banner-avisos-rotulo">Avisos</div>
          <h2 className="banner-avisos-titulo">{AVISO_ATUAL.titulo}</h2>
          <p className="text-[.9em] leading-[1.55] text-menu-ink">{AVISO_ATUAL.texto}</p>
        </section>

        <section>
          <div className="banner-avisos-rotulo">Últimas atualizações</div>
          <ul className="flex flex-col gap-[.4em]">
            {notas.map((n) => (
              <li key={n.version} className="banner-avisos-nota">
                <span className="banner-avisos-versao">v{n.version}</span>
                <div className="min-w-0">
                  <b className="block font-medium">{n.title}</b>
                  {n.highlights[0] && <p className="banner-avisos-resumo">{n.highlights[0]}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Painel>
  )
}
