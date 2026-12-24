// A demo jogavel: quem clica em Jogar no site cai aqui, sem conta nenhuma.
//
// Quem ja tem sessao vai direto para o jogo: a demo roda com o servidor
// desligado e nunca pode dividir a pagina com um save de verdade.
import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { SpeakerHigh, SpeakerSlash } from '@phosphor-icons/react'
import '@fontsource-variable/pixelify-sans'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import { useAuthStore } from '@/stores/authStore'
import { IDIOMAS, escolherIdioma, useIdioma } from '@/features/auth/idioma'
import { alternarMusica, montarMusicaDaEntrada, useMusicaLigada } from '@/features/auth/musicaDaEntrada'
import { definirDemo, demoAtiva } from '@/lib/modoDemo'
import { LabDaDemo } from './LabDaDemo'
import { TEXTOS_DA_DEMO } from './textos'
import { retomarCopia, useDemoStore, zerarDemo } from './demoStore'
import { marcarPasso } from './funil'
import './demo.css'

const baixarJogo = () => import('./JogoDaDemo').then((m) => ({ default: m.JogoDaDemo }))
const JogoDaDemo = lazy(baixarJogo)

/** Artes da primeira cena, para o Hospital e a rota nao aparecerem vazios. */
const ARTES = ['assets/hospital/centro-pokemon.jpg', 'assets/hunt-backgrounds/forest.jpg']

let montagens = 0

export function DemoPage() {
  const loading = useAuthStore((s) => s.loading)
  const session = useAuthStore((s) => s.session)
  // Decidido UMA vez: no cadastro a sessao aparece com a demo aberta, e quem
  // leva a pessoa ao jogo ali e o proprio cadastro, depois de salvar.
  const [papel, setPapel] = useState<'visitante' | 'jogador' | null>(null)
  useEffect(() => {
    if (papel || loading) return
    if (session) return setPapel('jogador')
    definirDemo(true)
    if (useDemoStore.getState().inicial == null) retomarCopia()
    marcarPasso('abriu')
    setPapel('visitante')
  }, [papel, loading, session])

  // Saiu da rota sem recarregar (botao Voltar): desliga a demo e limpa o jogo
  // local. O `setTimeout` separa a saida de verdade do remonte do StrictMode.
  useEffect(() => {
    montagens += 1
    const desligarMusica = montarMusicaDaEntrada()
    return () => {
      montagens -= 1
      desligarMusica()
      window.setTimeout(() => {
        // `demoAtiva`: quem tem sessao so passa por aqui no redirecionamento, e
        // limpar as stores nessa hora apagaria a conta de verdade da memoria.
        if (montagens > 0 || !demoAtiva()) return
        definirDemo(false)
        zerarDemo()
        // Entrou numa conta (ou voltou a demo) antes de o chunk chegar: nao mexe.
        void import('./jogoLocal').then((m) => { if (!demoAtiva() && !useAuthStore.getState().session) m.limparJogo() })
      }, 0)
    }
  }, [])

  useEffect(() => {
    if (papel !== 'visitante') return
    void baixarJogo()
    for (const src of ARTES) new Image().src = src
  }, [papel])

  if (papel === 'jogador') return <Navigate to="/jogo" replace />
  return (
    <div className="demo-raiz" data-appearance="journey">
      {papel === 'visitante' ? <Conteudo /> : <Carregando />}
    </div>
  )
}

function Conteudo() {
  const fase = useDemoStore((s) => s.fase)
  if (fase === 'jogo') return <Suspense fallback={<Carregando />}><JogoDaDemo /></Suspense>
  return <><TopoDoLab /><LabDaDemo /></>
}

function Carregando() {
  const t = TEXTOS_DA_DEMO[useIdioma()]
  return (
    <div className="demo-carregando" role="status" data-sem-traducao>
      <img src="assets/item-icons/poke_ball.png" alt="" />
      {t.carregando}
    </div>
  )
}

function TopoDoLab() {
  const idioma = useIdioma()
  const t = TEXTOS_DA_DEMO[idioma]
  const som = useMusicaLigada()
  return (
    <header className="demo-topo" data-sem-traducao>
      <div role="radiogroup" aria-label="Language" className="demo-idiomas">
        {IDIOMAS.map((i) => (
          <button key={i.id} type="button" role="radio" aria-checked={i.id === idioma} aria-label={i.nome} onClick={() => escolherIdioma(i.id)}>{i.sigla}</button>
        ))}
      </div>
      <button type="button" data-musica className="demo-icone" aria-pressed={som} aria-label={som ? t.somLigado : t.somDesligado} onClick={alternarMusica}>
        {som ? <SpeakerHigh weight="fill" aria-hidden /> : <SpeakerSlash weight="fill" aria-hidden />}
      </button>
      {/* Link de verdade, com recarga: a demo nao pode seguir ligada no login. */}
      <a className="demo-link" href="/login">{t.jaTenhoConta}</a>
    </header>
  )
}
