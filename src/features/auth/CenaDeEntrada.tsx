// Cenário comum das telas de entrada, com a MESMA identidade do site de
// apresentação (site/src/styles.css): papel quente e tinta escura, molduras
// pixeladas, títulos em Pixelify Sans, texto em Atkinson Hyperlegible, botões
// cor de brasa com borda de tinta e a floresta vista de cima que abre o site.
// Quem clica "Jogar grátis" no site cai aqui e não sente troca de produto.
//
// Cada tela só põe o conteúdo do cartão; o topo (marca, idioma, música), o
// fundo e os iniciais ficam aqui.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { SpeakerHigh, SpeakerSlash } from '@phosphor-icons/react'
import '@fontsource-variable/pixelify-sans'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import { gen5SpriteUrl } from '@/data/gen5Sprites'
import { IDIOMAS, escolherIdioma, useIdioma, useTextos } from './idioma'
import { alternarMusica, montarMusicaDaEntrada, useMusicaLigada } from './musicaDaEntrada'
import './entrada.css'

// A mesma arte do topo do site (o site usa uma cópia em webp dela).
const FUNDO = 'assets/hunt-backgrounds/forest.jpg'
export const POKEBOLA = 'assets/item-icons/poke_ball.png'
const INICIAIS = ['bulbasaur', 'charmander', 'squirtle'] as const

// Folhas e brilhos caindo, em "pixel" quadrado como os efeitos do site.
// Posições fixas (não aleatórias a cada render), espalhadas pela razão áurea.
const PARTICULAS = Array.from({ length: 18 }, (_, i) => {
  const r = (i * 0.618034) % 1
  return {
    x: `${(r * 100).toFixed(1)}%`,
    dur: `${(12 + ((i * 7) % 9)).toFixed(0)}s`,
    atraso: `${(-((i * 3.7) % 16)).toFixed(1)}s`,
    deriva: `${(((i % 5) - 2) * 22).toFixed(0)}px`,
    tipo: i % 3 === 0 ? 'brilho' : 'folha',
  }
})

/** Sem matchMedia (jsdom, navegador antigo) vale "não". */
const combina = (consulta: string) => typeof window.matchMedia === 'function' && window.matchMedia(consulta).matches

/**
 * Parallax leve: o fundo segue o mouse alguns pixels. Escreve variáveis CSS
 * direto no nó (sem re-render) e só com mouse fino e sem "reduzir movimento".
 */
function useParallax() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || !combina('(pointer: fine)') || combina('(prefers-reduced-motion: reduce)')) return
    let quadro = 0
    const mover = (e: PointerEvent) => {
      cancelAnimationFrame(quadro)
      quadro = requestAnimationFrame(() => {
        el.style.setProperty('--mx', (e.clientX / innerWidth - 0.5).toFixed(3))
        el.style.setProperty('--my', (e.clientY / innerHeight - 0.5).toFixed(3))
      })
    }
    window.addEventListener('pointermove', mover)
    return () => { window.removeEventListener('pointermove', mover); cancelAnimationFrame(quadro) }
  }, [])
  return ref
}

export function CenaDeEntrada({ children, largo = false }: {
  children: ReactNode
  /** Início: moldura mais larga, como o quadro de diálogo do topo do site. */
  largo?: boolean
}) {
  const idioma = useIdioma()
  const t = useTextos()
  const musica = useMusicaLigada()
  useEffect(() => montarMusicaDaEntrada(), [])
  const cena = useParallax()
  // "Reduzir movimento" do aparelho vira atributo (e não só @media) para a
  // bancada conseguir mostrar as duas versões.
  const [calmo] = useState(() => combina('(prefers-reduced-motion: reduce)'))
  const lang = IDIOMAS.find((i) => i.id === idioma)!.lang

  return (
    <div ref={cena} data-appearance="journey" data-calmo={calmo || undefined} lang={lang} className="journey-entry entrada">
      <header className="entrada-topo">
        <Link to="/" className="entrada-marca">
          <img src={POKEBOLA} alt="" className="entrada-bola" />
          Poke Inspiration
        </Link>
        <div role="radiogroup" aria-label={t.idioma} className="entrada-idiomas">
          {IDIOMAS.map((i) => (
            <button
              key={i.id}
              type="button"
              role="radio"
              aria-checked={i.id === idioma}
              aria-label={i.nome}
              title={i.nome}
              onClick={() => escolherIdioma(i.id)}
            >
              {i.sigla}
            </button>
          ))}
        </div>
        <button
          type="button"
          data-musica
          className="entrada-musica"
          aria-pressed={musica}
          aria-label={musica ? t.musicaLigada : t.musicaDesligada}
          title={musica ? t.musicaLigada : t.musicaDesligada}
          onClick={alternarMusica}
        >
          {musica ? <SpeakerHigh weight="fill" aria-hidden /> : <SpeakerSlash weight="fill" aria-hidden />}
        </button>
      </header>

      <div className="entrada-palco">
        <div className="entrada-fundo" aria-hidden="true">
          <div className="entrada-fundo-arte" style={{ backgroundImage: `url(${FUNDO})` }} />
        </div>
        <div className="entrada-nuvens" aria-hidden="true"><i /><i /></div>
        <div className="entrada-veu" aria-hidden="true" />
        <div className="entrada-particulas" aria-hidden="true">
          {PARTICULAS.map((p, i) => (
            <i
              key={i}
              data-tipo={p.tipo}
              style={{ '--x': p.x, '--dur': p.dur, '--atraso': p.atraso, '--deriva': p.deriva } as CSSProperties}
            />
          ))}
        </div>

        <main className="entrada-centro" data-largo={largo || undefined}>
          <div className="entrada-moldura">
            {children}
            <span className="entrada-seta" aria-hidden="true" />
          </div>
        </main>

        <div className="entrada-iniciais" aria-hidden="true">
          {INICIAIS.map((id, i) => (
            <img key={id} src={gen5SpriteUrl(id)} alt="" style={{ '--i': i } as CSSProperties} />
          ))}
        </div>
      </div>
    </div>
  )
}
