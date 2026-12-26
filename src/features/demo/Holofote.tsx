// A seta que mostra onde tocar.
//
// Aponta, mas NAO bloqueia: o resto da tela continua funcionando, entao um alvo
// coberto ou fora do lugar nunca prende o visitante. O alvo e um seletor de DOM
// ou um ponto pintado no canvas (`@enfermeira`, `@professor`), e e medido a cada
// quadro porque sheet e camera se movem sem avisar ninguem.
import { useEffect, useRef } from 'react'
import { HandPointing } from '@phosphor-icons/react'
import { cobertoPorJanela, type Caixa, type MedirAlvo } from './medir'
import './demo.css'

function naTela(c: Caixa | null): c is Caixa {
  return !!c && c.width > 1 && c.height > 1
    && c.top < window.innerHeight && c.left < window.innerWidth
    && c.top + c.height > 0 && c.left + c.width > 0
}

const FOLGA = 6

export function Holofote({ alvos, medir }: { alvos: readonly string[]; medir: MedirAlvo }) {
  const ref = useRef<HTMLDivElement>(null)
  const chave = alvos.join('|')

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let quadro = 0
    let ultimo = ''
    let rolado = ''
    const desenhar = () => {
      quadro = requestAnimationFrame(desenhar)
      let caixa: Caixa | null = null
      for (const alvo of alvos) {
        const c = medir(alvo)
        if (!c || c.width <= 1) continue
        // Fora da janela rolavel: traz para a vista UMA vez por alvo.
        if (!alvo.startsWith('@') && rolado !== alvo) {
          rolado = alvo
          document.querySelector(alvo)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
        }
        if (naTela(c) && !cobertoPorJanela(alvo, c)) { caixa = c; break }
      }
      if (!caixa) {
        if (ultimo !== '') { ultimo = ''; el.style.opacity = '0' }
        return
      }
      const x = Math.round(caixa.left - FOLGA), y = Math.round(caixa.top - FOLGA)
      const w = Math.round(caixa.width + FOLGA * 2), h = Math.round(caixa.height + FOLGA * 2)
      const agora = `${x},${y},${w},${h}`
      if (agora === ultimo) return
      ultimo = agora
      el.style.opacity = '1'
      el.style.transform = `translate(${x}px, ${y}px)`
      el.style.width = `${w}px`
      el.style.height = `${h}px`
      // Alvo no pe da tela: a mao vem de cima, senao sairia da janela.
      el.dataset.lado = y + h + 56 > window.innerHeight ? 'cima' : 'baixo'
    }
    quadro = requestAnimationFrame(desenhar)
    return () => { cancelAnimationFrame(quadro); el.style.opacity = '0' }
    // `chave` resume `alvos`, que nasce de novo a cada leitura do jogo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, medir])

  return (
    <div ref={ref} className="demo-holofote" aria-hidden="true" style={{ opacity: 0 }}>
      <HandPointing weight="fill" className="demo-holofote-mao" />
    </div>
  )
}
