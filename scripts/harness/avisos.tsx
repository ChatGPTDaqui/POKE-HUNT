// Bancada do banner de avisos por cima de um mapa parado. `?lang=pt|en|es`
// escolhe o idioma (salvo como no jogo); #claro troca para o tema Papel.
import { createRoot } from 'react-dom/client'
import '@/index.css'
import { useUiStore } from '@/stores/uiStore'
import { iniciarTraducao } from '@/features/traducao/traducaoNaTela'
import { BannerDeAvisos } from '@/features/avisos/BannerDeAvisos'

if (location.hash === '#claro') document.documentElement.dataset.uiTheme = 'light'
function viewport() { useUiStore.setState({ viewportWidth: innerWidth, viewportHeight: innerHeight, coarsePointer: innerWidth < 900, footerHeight: 0 }) }
viewport()
window.addEventListener('resize', viewport)
iniciarTraducao()

createRoot(document.getElementById('root')!).render(
  <div
    className="hud-root relative h-svh w-svw overflow-hidden bg-background text-foreground"
    style={{ background: 'url(assets/biome-selector/mata.jpg) center / cover' }}
  >
    <BannerDeAvisos hasStarter bloqueado={false} />
  </div>,
)
