// Bancada do Hospital andável: o GameCanvas de verdade, sem conta e com a rede
// externa bloqueada. #grade pinta em vermelho o que bloqueia o passo; ?painel
// abre uma janela que fecha ao tocar fora.
// `window.bancada` expõe o renderer pra conferir posição e caminho.
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@/index.css'
import { GameCanvas } from '@/components/GameCanvas'
import { GameWindow } from '@/components/game/GameWindow'
import { bloqueadoNoHospital } from '@/data/chaoDoHospital'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useRendererStore } from '@/stores/rendererStore'

const fetchLocal = window.fetch.bind(window)
const externas: string[] = []
window.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input), location.href)
  if (url.origin !== location.origin) {
    externas.push(url.pathname)
    return Promise.reject(new Error('Bancada isolada: rede externa bloqueada.'))
  }
  return fetchLocal(input, init)
}
const parametros = new URLSearchParams(location.search)
useGameStateStore.setState((s) => ({ trainer: { ...s.trainer, name: 'Vinny' } }))

/** Grade por cima da cena, com a mesma câmera do quadro. */
function Grade() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let id = requestAnimationFrame(function pintar() {
      id = requestAnimationFrame(pintar)
      const c = ref.current, r = useRendererStore.getState().renderer
      if (!c || !r) return
      c.width = r.width; c.height = r.height
      const { escala, ox, oy } = (r as unknown as { _hospitalLayout(): { escala: number; ox: number; oy: number } })._hospitalLayout()
      const ctx = c.getContext('2d')!
      ctx.setTransform(escala, 0, 0, escala, ox, oy)
      ctx.fillStyle = 'rgba(255,0,0,.35)'
      for (let y = 0; y < 2000; y += 20) for (let x = 0; x < 2000; x += 20)
        if (bloqueadoNoHospital(x + 10, y + 10)) ctx.fillRect(x, y, 20, 20)
    })
    return () => cancelAnimationFrame(id)
  }, [])
  return <canvas ref={ref} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }} />
}

function Bancada() {
  const [painel, setPainel] = useState(parametros.has('painel'))
  return (
    <div style={{ position: 'fixed', inset: 0 }}>
      <GameCanvas />
      {location.hash === '#grade' && <Grade />}
      {painel && (
        <GameWindow winKey="bancada" widthEm={24} title="Painel" onClose={() => setPainel(false)} zIndex={31} backdrop={{ zIndex: 30 }}>
          <input aria-label="texto" />
        </GameWindow>
      )}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Bancada />)
Object.assign(window, { bancada: { externas, get renderer() { return useRendererStore.getState().renderer } } })
