// Bancada: os avisos da batalha com e sem menu aberto. `#menu` abre uma janela
// real do jogo por cima; sem ele, os avisos aparecem sozinhos no campo.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@/index.css'
import { Painel } from '@/components/game/Painel'
import { AnuncioDoChefe } from '@/components/modals/AnuncioDoChefe'
import { ToastStack } from '@/components/toasts/ToastStack'
import { anuncioDoChefeStore } from '@/stores/anuncioDoChefeVanilla'
import { toastStore } from '@/stores/toastStoreVanilla'
import { useUiStore } from '@/stores/uiStore'

function viewport() { useUiStore.setState({ viewportWidth: innerWidth, viewportHeight: innerHeight, coarsePointer: innerWidth < 900, footerHeight: 120, navHeight: 60, trilhoHeight: 50 }) }
viewport()
window.addEventListener('resize', viewport)
toastStore.getState().pushToast('Item encontrado: Oran Berry', 'loot', 'world')
toastStore.getState().pushToast('Ouro insuficiente.', 'error', 'world')
let id = 1
const chefe = () => anuncioDoChefeStore.setState({ atual: { id: id++, tipo: 'lord', speciesId: 'gyarados', isShiny: false } } as never)
chefe()
setInterval(chefe, 2700)

function Bancada() {
  const [menu, setMenu] = useState(location.hash === '#menu')
  return (
    <div className="hud-root relative h-svh w-svw overflow-hidden bg-background text-foreground" style={{ background: 'url(assets/biome-selector/mata.jpg) center / cover' }}>
      <div className="pointer-events-none absolute inset-0">
        <div id="camada-hud" className="hud-safe" />
        {menu && (
          <Painel appearance="journey" snap="conteudo" winKey="panel" widthEm={30} zIndex={31} backdropZIndex={30} onClose={() => setMenu(false)} title="Mochila">
            <p className="p-[1em]">{'Conteúdo do menu, que tem de ficar legível. '.repeat(30)}</p>
          </Painel>
        )}
      </div>
      <ToastStack />
      <AnuncioDoChefe />
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Bancada />)
