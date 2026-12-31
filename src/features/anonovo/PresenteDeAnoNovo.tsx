// O presente de Ano Novo chegando: caixa que cai, balança e é aberta. Ao abrir, o
// ovo choca na cena de sempre (features/cenas).
import { useEffect } from 'react'
import { GameButton } from '@/components/game/controls'
import { itemIconUrl } from '@/data/sprites'
import { abrirPresenteDeAnoNovo, temPresenteDeAnoNovo } from '@/data/remote/anoNovoRpc'
import { OvoArte } from '@/features/ovos/OvoArte'
import { useCenaStore } from '@/stores/cenaStore'
import { usePresenteStore } from '@/stores/presenteStore'
import { useToastStore } from '@/stores/toastStore'
import './presente.css'

const CONFETES = Array.from({ length: 28 }, (_, i) => ({
  left: `${(i * 37) % 100}%`,
  animationDelay: `${(i % 9) * 0.22}s`,
  background: ['#ffd84d', '#ff5d8f', '#4dabf7', '#69db7c', '#b197fc'][i % 5],
}))

function abrir() {
  usePresenteStore.getState().abriu()
  const resultado = abrirPresenteDeAnoNovo().then((nascimento) => {
    useToastStore.getState().pushToast('Você também ganhou 1 Estrela de Natal e 1 Menta da Natureza!', 'success', 'world')
    return nascimento
  })
  useCenaStore.getState().iniciar({
    tipo: 'ovo',
    ovo: { id: 'ano-novo', speciesId: '', raridade: 'ultra', shiny: true, abatesRestantes: 0, naEquipe: false },
    resultado,
  })
}

export function PresenteDeAnoNovo({ hasStarter }: { hasStarter: boolean }) {
  const aberto = usePresenteStore((s) => s.aberto)
  const fechar = usePresenteStore((s) => s.fechar)

  useEffect(() => {
    if (!hasStarter) return
    let vivo = true
    usePresenteStore.setState({ verificando: true })
    // Falhou (sem rede, banco antigo): tenta de novo na próxima entrada.
    temPresenteDeAnoNovo().then((p) => { if (vivo) usePresenteStore.getState().definirPendente(p) }, () => { usePresenteStore.setState({ verificando: false }) })
    return () => { vivo = false }
  }, [hasStarter])

  if (!aberto) return null
  return (
    <div className="presente-fundo" role="dialog" aria-modal="true" aria-label="Presente de Ano Novo">
      {CONFETES.map((estilo, i) => <span key={i} aria-hidden className="presente-confete" style={estilo} />)}
      <div className="presente-cartao">
        <div className="presente-rotulo">Chegou para você</div>
        <h2>Presente de Ano Novo</h2>
        <div className="presente-itens">
          <figure><OvoArte raridade="ultra" shiny tamanho={4} /><figcaption>Ovo Shiny Raro secreto</figcaption></figure>
          <figure><img src={itemIconUrl('estrela_de_natal') ?? ''} alt="" /><figcaption>Estrela de Natal</figcaption></figure>
          <figure><img src={itemIconUrl('menta_da_natureza') ?? ''} alt="" /><figcaption>Menta da Natureza</figcaption></figure>
        </div>
        <p>Vida nova, hábitos novos, IVs novos e Natureza nova.</p>
        <GameButton autoFocus variant="primary" block onClick={abrir}>Abrir presente</GameButton>
        <GameButton variant="ghost" block onClick={fechar}>Abrir depois</GameButton>
      </div>
    </div>
  )
}
