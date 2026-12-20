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
import { AVISO_ATUAL, AVISO_DE_NATAL, ATUALIZACOES_NO_BANNER, PASSOS_DO_NATAL } from '@/data/avisos'
import { ESTRELA_DE_NATAL, natalAtivo } from '@/data/eventoDeNatal'
import { itemIconUrl } from '@/data/sprites'
import { sortedPatchNotes } from '@/data/patchNotes'
import { gen5SpriteUrl } from '@/data/gen5Sprites'
import { useTutorialStore } from '@/stores/tutorialStore'
import { useCutsceneStore } from '@/stores/cutsceneStore'
import { useUiStore } from '@/stores/uiStore'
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

const CENA_DE_NATAL = 'assets/evento-natal/cena.png'

/** O banner durante o evento de Natal: cena própria, neve caindo e os passos. */
function BannerDeNatal({ fechar, verPatchNotes }: { fechar: () => void; verPatchNotes: () => void }) {
  return (
    <Painel
      winKey="avisos"
      widthEm={30}
      defaultTop="max(5vh, 4em)"
      zIndex={52}
      backdropZIndex={51}
      onClose={fechar}
      header={
        <div
          className="banner-natal-arte"
          aria-hidden="true"
          style={{ '--banner-arte': `url(${new URL(CENA_DE_NATAL, document.baseURI).href})` } as React.CSSProperties}
        >
          <span className="banner-natal-brilho" />
          <img className="banner-natal-poke" style={{ left: '36%', height: '25%' }} src={gen5SpriteUrl('delibird')} alt="" draggable={false} />
          <img className="banner-natal-poke" style={{ left: '67%', height: '25%' }} src={gen5SpriteUrl('pikachu')} alt="" draggable={false} />
          <img className="banner-natal-poke" style={{ left: '84%', height: '20%' }} src={gen5SpriteUrl('spheal')} alt="" draggable={false} />
          <span className="banner-natal-neve" />
          <span className="banner-natal-neve banner-natal-neve-perto" />
          <span className="banner-avisos-selo banner-natal-selo">{AVISO_DE_NATAL.selo}</span>
        </div>
      }
      footer={
        <div className="flex items-center justify-end gap-[.4em]">
          <GameButton onClick={verPatchNotes}>Ver patch notes</GameButton>
          <GameButton variant="primary" onClick={fechar}>Vamos caçar!</GameButton>
        </div>
      }
    >
      <div className="banner-avisos flex flex-col gap-[.7em]">
        <section className="flex items-center gap-[.8em]">
          <img className="banner-natal-estrela" src={itemIconUrl(ESTRELA_DE_NATAL) ?? ''} alt="" draggable={false} />
          <div className="min-w-0">
            <h2 className="banner-avisos-titulo">{AVISO_DE_NATAL.titulo}</h2>
            <p className="text-[.9em] leading-[1.5] text-menu-ink">{AVISO_DE_NATAL.texto}</p>
          </div>
        </section>
        <ol className="banner-natal-passos">
          {PASSOS_DO_NATAL.map((p, i) => (
            <li key={p.titulo}>
              <span className="banner-avisos-versao">{i + 1}</span>
              <b className="font-medium">{p.titulo}</b>
              <p>{p.texto}</p>
            </li>
          ))}
        </ol>
      </div>
    </Painel>
  )
}

export function BannerDeAvisos({ hasStarter, bloqueado }: { hasStarter: boolean; bloqueado: boolean }) {
  // Sem inicial no primeiro render = sessão do primeiro acesso.
  const [primeiraSessao] = useState(() => !hasStarter)
  const [aberto, setAberto] = useState(false)
  const tutorialAberto = useTutorialStore((s) => s.aberto != null)
  const emCutscene = useCutsceneStore((s) => s.cena != null)
  const abrirPatchNotes = useUiStore((s) => s.abrirPatchNotes)

  const livre = hasStarter && !primeiraSessao && !bloqueado && !tutorialAberto && !emCutscene
  useEffect(() => {
    if (!livre || jaMostrado) return
    jaMostrado = true
    setAberto(true)
  }, [livre])

  if (!aberto) return null

  const fechar = () => setAberto(false)
  const verPatchNotes = () => {
    setAberto(false)
    abrirPatchNotes()
  }
  if (natalAtivo()) return <BannerDeNatal fechar={fechar} verPatchNotes={verPatchNotes} />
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
