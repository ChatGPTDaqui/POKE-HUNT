// XP do baú subindo NA FRENTE do jogador (12/12/2026, pedido do dono): a barra
// enche nível por nível e cada nível ganho estoura um "LEVEL UP!". Ao fechar o
// baú, os níveis viram as celebrações normais do facecard.
import { useEffect, useState } from 'react'
import { SPECIES, expNaCurvaAtual, pokeExpForLevel } from '@/data/pokes'
import { spriteUrl } from '@/data/sprites'

export interface XpAntesDepois {
  especieId: string
  isShiny: boolean
  nivelAntes: number
  expAntes: number
  nivelDepois: number
  expDepois: number
}

/** Fração da barra no nível `nivel` com exp total `exp`. */
export function fracaoDaBarra(especieId: string, nivel: number, exp: number): number {
  const curva = SPECIES[especieId]?.growthCurve
  if (!curva) return 0
  const base = pokeExpForLevel(nivel, curva)
  const prox = pokeExpForLevel(nivel + 1, curva)
  return prox > base ? Math.max(0, Math.min(1, (expNaCurvaAtual(nivel, exp, curva) - base) / (prox - base))) : 1
}

const MS_POR_NIVEL = 650

export function XpDoBau({ x }: { x: XpAntesDepois }) {
  const [nivel, setNivel] = useState(x.nivelAntes)
  const [fracao, setFracao] = useState(() => fracaoDaBarra(x.especieId, x.nivelAntes, x.expAntes))
  const [estouro, setEstouro] = useState(0)

  useEffect(() => {
    let vivo = true
    const timers: number[] = []
    const passo = (n: number, atraso: number) => {
      timers.push(window.setTimeout(() => {
        if (!vivo) return
        if (n < x.nivelDepois) {
          setFracao(1)
          timers.push(window.setTimeout(() => {
            if (!vivo) return
            setNivel(n + 1)
            setEstouro((e) => e + 1)
            setFracao(0)
            passo(n + 1, 120)
          }, MS_POR_NIVEL))
        } else {
          setFracao(fracaoDaBarra(x.especieId, n, x.expDepois))
        }
      }, atraso))
    }
    passo(x.nivelAntes, 500)
    return () => { vivo = false; timers.forEach(clearTimeout) }
  }, [x])

  const nome = SPECIES[x.especieId]?.name ?? x.especieId
  const url = spriteUrl(x.especieId, x.isShiny)
  return (
    <div className="bau-entra relative flex w-full items-center gap-[.6em] rounded-[.7em] bg-black/50 p-[.6em]" style={{ animationDelay: '450ms' }}>
      {url && <img src={url} alt="" className={`h-[3em] w-[3em] [image-rendering:pixelated] ${estouro ? 'xp-pulo' : ''}`} key={estouro} />}
      <div className="flex-1 text-left">
        <div className="flex justify-between text-[.85em]">
          <span className="font-semibold text-n100">{nome}</span>
          <span className="text-gold" data-testid="nivel-do-bau">Nv. {nivel}</span>
        </div>
        <div className="mt-[.25em] h-[.55em] overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-sky-400"
            style={{ width: `${fracao * 100}%`, transition: fracao === 0 ? 'none' : `width ${MS_POR_NIVEL}ms ease-out` }}
          />
        </div>
      </div>
      {estouro > 0 && (
        <div key={estouro} className="xp-levelup pointer-events-none absolute -top-[1.1em] right-[.4em] text-[1.1em] font-bold text-gold">
          LEVEL UP! +1
        </div>
      )}
    </div>
  )
}
