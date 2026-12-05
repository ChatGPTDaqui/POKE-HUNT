// O Primeiro Passo atual, numa linha, logo acima da doca.
//
// FTUE (05/12/2026). O cartão completo mora na aba Objetivos da janela Missões
// desde a 8.32, e no campo não sobrava nada dizendo o que fazer: o passo ficava
// atrás da bandeira, numa segunda aba. Nos dados de dezembro, um novato fez 22
// abates na Rota 46 e saiu sem saber que o Passo 1 estava pronto para coletar.
//
// Esta faixa mostra o passo, a barra e, quando enche, o botão Coletar ali
// mesmo. Some quando a cadeia acaba e quando um painel de gestão está aberto.
import { useEffect, useState } from 'react'
import { Gift } from '@phosphor-icons/react'
import { PRIMEIROS_PASSOS } from '@/data/primeirosPassos'
import { usePassosStore } from '@/stores/passosStore'
import { useWorldStore } from '@/stores/worldStore'
import { Meter } from '@/components/game/controls'
import { cn } from '@/lib/utils'
import { servidorAtivo } from '@/data/remote/servidor'
import { abrirDestino, coletar, textoDaRecompensa, useSituacao } from './CartaoDoPasso'

export function FaixaDoPasso() {
  const carregado = usePassosStore((s) => s.carregado)
  const { atual, indice, progresso, pronto } = useSituacao()
  const emCampo = useWorldStore((s) => s.mapDef != null)
  const [coletando, setColetando] = useState(false)
  // Antes só o cartão da aba Objetivos carregava o que já foi coletado. Sem isto
  // a faixa esperaria o jogador abrir Missões para aparecer.
  useEffect(() => {
    if (carregado) return
    if (servidorAtivo()) void usePassosStore.getState().carregar()
    else usePassosStore.setState({ carregado: true })
  }, [carregado])
  if (!carregado || !atual) return null

  const dica = (emCampo && atual.dicaEmCampo) || atual.dica
  return (
    <div
      data-faixa-do-passo
      className={cn(
        'pointer-events-auto flex w-full items-center gap-[.45em] rounded-[.6em] border bg-menu-card/92 px-[.55em] py-[.3em] text-[.78em]',
        pronto ? 'border-ok/70' : 'border-menu-line',
      )}
    >
      <button
        type="button"
        onClick={() => abrirDestino(atual)}
        className="min-w-0 flex-1 text-left"
        aria-label={`Passo ${indice + 1} de ${PRIMEIROS_PASSOS.length}: ${atual.titulo}, ${progresso} de ${atual.alvo}. ${pronto ? 'Pronto para coletar.' : dica}`}
      >
        <div className="flex items-baseline gap-[.4em]">
          <span className="shrink-0 font-bold text-menu-brand">Passo {indice + 1}</span>
          <span className="truncate font-medium text-menu-ink">{atual.titulo}</span>
          <span className="ml-auto shrink-0 tabular-nums text-menu-ink">{progresso}/{atual.alvo}</span>
        </div>
        <Meter pct={progresso / atual.alvo * 100} height=".24em" color={pronto ? 'var(--color-ok)' : 'var(--color-primary)'} className="mt-[.2em]" />
        <div className="mt-[.15em] flex items-center gap-[.3em] text-[.88em] text-menu-muted">
          {pronto
            ? <><Gift weight="fill" className="shrink-0 text-warn" aria-hidden /><span className="truncate">{textoDaRecompensa(atual.recompensa)}</span></>
            : <span className="truncate">{dica}</span>}
        </div>
      </button>
      {pronto && (
        <button
          type="button"
          disabled={coletando}
          onClick={async () => { setColetando(true); try { await coletar(atual) } finally { setColetando(false) } }}
          className="jogo-botao shrink-0 rounded-[.5em] bg-ok px-[.7em] py-[.4em] font-bold text-n950 disabled:opacity-60"
        >
          {coletando ? '...' : 'Coletar'}
        </button>
      )}
    </div>
  )
}
