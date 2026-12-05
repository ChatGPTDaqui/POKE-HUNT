// Cenário comum das telas de entrada: a arte do Campo Aberto ao fundo (a trilha
// que sai da vila é o convite da jornada), os iniciais na grama, a marca do jogo
// e uma barra com idioma e música. Cada tela só põe o cartão dela no meio.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { SpeakerHigh, SpeakerSlash } from '@phosphor-icons/react'
import { gen5SpriteUrl } from '@/data/gen5Sprites'
import { IDIOMAS, escolherIdioma, useIdioma, useTextos } from './idioma'
import { alternarMusica, montarMusicaDaEntrada, useMusicaLigada } from './musicaDaEntrada'
import './entrada.css'

const FUNDO = 'assets/biome-selector/campo_aberto.jpg'
const INICIAIS = ['bulbasaur', 'charmander', 'squirtle'] as const

// Pólen e pétalas subindo da grama. Posições fixas (não aleatórias a cada
// render): espalhadas pela razão áurea, cada uma com ritmo próprio.
const PARTICULAS = Array.from({ length: 30 }, (_, i) => {
  const r = (i * 0.618034) % 1
  return {
    x: `${(r * 100).toFixed(1)}%`,
    dur: `${(11 + ((i * 7) % 9)).toFixed(0)}s`,
    atraso: `${(-((i * 3.7) % 14)).toFixed(1)}s`,
    tam: `${(6 + ((i * 5) % 7)).toFixed(0)}px`,
    deriva: `${(((i % 5) - 2) * 18).toFixed(0)}px`,
    petala: i % 4 === 0,
  }
})

/** Sem matchMedia (jsdom, navegador antigo) vale "não". */
const combina = (consulta: string) => typeof window.matchMedia === 'function' && window.matchMedia(consulta).matches

/**
 * Parallax leve: o fundo e as nuvens seguem o mouse alguns pixels. Escreve
 * variáveis CSS direto no nó (sem re-render) e só com mouse fino e sem
 * "reduzir movimento".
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
        el.style.setProperty('--px', (e.clientX / innerWidth - 0.5).toFixed(3))
        el.style.setProperty('--py', (e.clientY / innerHeight - 0.5).toFixed(3))
      })
    }
    window.addEventListener('pointermove', mover)
    return () => { window.removeEventListener('pointermove', mover); cancelAnimationFrame(quadro) }
  }, [])
  return ref
}

export function CenaDeEntrada({ children, largo = false, marcaEhTitulo = false }: {
  children: ReactNode
  /** Início: cartão mais largo, para os três destaques lado a lado. */
  largo?: boolean
  /** No Início a marca é o título da página; nas outras, o cartão tem o seu. */
  marcaEhTitulo?: boolean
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
      <div className="entrada-fundo" aria-hidden="true">
        <div className="entrada-fundo-arte" style={{ backgroundImage: `url(${FUNDO})` }} />
      </div>
      <div className="entrada-raios" aria-hidden="true" />
      <div className="entrada-sol" aria-hidden="true" />
      <div className="entrada-nuvens" aria-hidden="true"><i /><i /><i /></div>
      <div className="entrada-veu" aria-hidden="true" />
      <div className="entrada-particulas" aria-hidden="true">
        {PARTICULAS.map((p, i) => (
          <i
            key={i}
            data-petala={p.petala || undefined}
            style={{ '--x': p.x, '--dur': p.dur, '--atraso': p.atraso, '--tam': p.tam, '--deriva': p.deriva } as CSSProperties}
          />
        ))}
      </div>

      <div className="entrada-barra">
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
      </div>

      <main className="entrada-centro" data-largo={largo || undefined}>
        {marcaEhTitulo
          ? <h1 className="entrada-marca" data-texto="Poke Inspiration">Poke Inspiration</h1>
          : <div className="entrada-marca" data-texto="Poke Inspiration">Poke Inspiration</div>}
        {children}
      </main>

      <div className="entrada-iniciais" aria-hidden="true">
        {INICIAIS.map((id, i) => (
          <span key={id} className="entrada-inicial" style={{ '--i': i } as CSSProperties}>
            <img src={gen5SpriteUrl(id)} alt="" />
          </span>
        ))}
      </div>
    </div>
  )
}
