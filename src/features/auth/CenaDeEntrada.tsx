// Cenário comum das telas de entrada: a arte do Campo Aberto ao fundo (a trilha
// que sai da vila é o convite da jornada), os iniciais na grama, a marca do jogo
// e uma barra com idioma e música. Cada tela só põe o cartão dela no meio.
import { useEffect, type ReactNode } from 'react'
import { SpeakerHigh, SpeakerSlash } from '@phosphor-icons/react'
import { gen5SpriteUrl } from '@/data/gen5Sprites'
import { IDIOMAS, escolherIdioma, useIdioma, useTextos } from './idioma'
import { alternarMusica, montarMusicaDaEntrada, useMusicaLigada } from './musicaDaEntrada'
import './entrada.css'

const FUNDO = 'assets/biome-selector/campo_aberto.jpg'
const INICIAIS = ['bulbasaur', 'charmander', 'squirtle'] as const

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
  const lang = IDIOMAS.find((i) => i.id === idioma)!.lang

  return (
    <div data-appearance="journey" lang={lang} className="journey-entry entrada">
      <div className="entrada-fundo" style={{ backgroundImage: `url(${FUNDO})` }} aria-hidden="true" />
      <div className="entrada-veu" aria-hidden="true" />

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
          ? <h1 className="entrada-marca">Poke Inspiration</h1>
          : <div className="entrada-marca">Poke Inspiration</div>}
        {children}
      </main>

      <div className="entrada-iniciais" aria-hidden="true">
        {INICIAIS.map((id) => <img key={id} src={gen5SpriteUrl(id)} alt="" />)}
      </div>
    </div>
  )
}
