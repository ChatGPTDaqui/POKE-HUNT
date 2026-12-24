// Os paineis de tela cheia do roteiro: o kit, a festa da primeira captura e o
// quadro do que vem pela frente.
import { useEffect, useState, type ReactNode } from 'react'
import { ArrowRight } from '@phosphor-icons/react'
import { useIdioma } from '@/features/auth/idioma'
import { itemIconUrl } from '@/data/sprites'
import { gen5SpriteUrl } from '@/data/gen5Sprites'
import { SPECIES } from '@/data/pokes'
import { KIT } from './roteiro'
import { TEXTOS_DA_DEMO } from './textos'
import { tocar } from './somDaDemo'

export function Painel({ children, rotulo, largo = false }: { children: ReactNode; rotulo: string; largo?: boolean }) {
  return (
    <div className="demo-painel-camada" data-keep-open data-sem-traducao>
      <div className="demo-quadro demo-painel" role="dialog" aria-modal="true" aria-label={rotulo} data-largo={largo || undefined}>
        {children}
      </div>
    </div>
  )
}

export function PainelDoKit({ aoPegar }: { aoPegar: () => void }) {
  const t = TEXTOS_DA_DEMO[useIdioma()].kit
  const [saindo, setSaindo] = useState(false)
  const itens = [
    { id: 'poke_ball', nome: 'Poké Ball', n: KIT.poke_ball, icone: itemIconUrl('poke_ball') },
    { id: 'potion', nome: 'Potion', n: KIT.potion, icone: itemIconUrl('potion') },
    { id: 'ouro', nome: t.ouro, n: KIT.ouro, icone: 'assets/item-icons/amulet_coin.png' },
  ]
  return (
    <Painel rotulo={t.titulo}>
      <h1>{t.titulo}</h1>
      <p className="demo-sub">{t.subtitulo}</p>
      <ul className="demo-kit" data-saindo={saindo || undefined}>
        {itens.map((i, n) => (
          <li key={i.id} style={{ '--i': n } as React.CSSProperties}>
            <img src={i.icone ?? ''} alt="" draggable={false} />
            <b>×{i.n.toLocaleString()}</b>
            <span>{i.nome}</span>
          </li>
        ))}
      </ul>
      <button
        type="button" autoFocus className="demo-botao" disabled={saindo}
        onClick={() => { setSaindo(true); tocar('passo'); window.setTimeout(aoPegar, 450) }}
      >
        {t.pegar}
      </button>
    </Painel>
  )
}

export function FestaDaCaptura({ especie, aoFechar }: { especie: string; aoFechar: () => void }) {
  const t = TEXTOS_DA_DEMO[useIdioma()].captura
  // Um respiro antes do botao: o toque que o visitante ja estava dando no campo
  // nao pode engolir a festa.
  const [pronto, setPronto] = useState(false)
  useEffect(() => {
    const id = window.setTimeout(() => setPronto(true), 900)
    return () => window.clearTimeout(id)
  }, [])
  return (
    <div className="demo-painel-camada demo-festa" data-keep-open data-sem-traducao>
      <div className="demo-festa-raios" aria-hidden="true" />
      <div className="demo-confete" aria-hidden="true">
        {Array.from({ length: 26 }, (_, i) => (
          <i key={i} style={{ '--x': `${(i * 61.8) % 100}%`, '--d': `${(i % 7) * 0.09}s`, '--c': i % 4, '--g': `${(i % 5) * 90 - 180}deg` } as React.CSSProperties} />
        ))}
      </div>
      <div className="demo-festa-centro">
        <h1>{t.titulo}</h1>
        <img className="demo-festa-poke" src={gen5SpriteUrl(especie)} alt="" draggable={false} />
        <p role="status">{t.frase(SPECIES[especie]?.name ?? especie)}</p>
        <button type="button" className="demo-botao" disabled={!pronto} onClick={aoFechar}>{t.continuar}</button>
      </div>
    </div>
  )
}

/** A silhueta da evolucao do parceiro: promessa que o jogador reconhece. */
const PROXIMA_FORMA: Record<string, string> = { charmander: 'charmeleon', squirtle: 'wartortle', bulbasaur: 'ivysaur' }

export function PainelDeMetas({ inicial, aoContinuar }: { inicial: string; aoContinuar: () => void }) {
  const t = TEXTOS_DA_DEMO[useIdioma()].metas
  const icones = [
    <img key="e" className="demo-meta-silhueta" src={gen5SpriteUrl(PROXIMA_FORMA[inicial] ?? 'charmeleon')} alt="" />,
    <img key="l" src={gen5SpriteUrl('pidgeot')} alt="" />,
    <img key="b" src={itemIconUrl('potion') ?? ''} alt="" />,
    <img key="g" src="assets/treinadores/lance.png" alt="" />,
  ]
  return (
    <Painel rotulo={t.titulo} largo>
      <h1>{t.titulo}</h1>
      <p className="demo-sub">{t.subtitulo}</p>
      <ol className="demo-metas">
        {t.itens.map((m, i) => (
          <li key={m.titulo} style={{ '--i': i } as React.CSSProperties}>
            <span className="demo-meta-arte" aria-hidden="true">{icones[i]}</span>
            <span><b>{m.titulo}</b><span>{m.texto}</span></span>
          </li>
        ))}
      </ol>
      <button type="button" autoFocus className="demo-botao" onClick={() => { tocar('passo'); aoContinuar() }}>
        {t.continuar} <ArrowRight weight="bold" aria-hidden />
      </button>
    </Painel>
  )
}
