// O objetivo da Jornada do Novato, em três linhas curtas, logo acima da doca.
//
// FTUE (05/12/2026). O cartão completo mora na aba Objetivos da janela Missões
// desde a 8.32, e no campo não sobrava nada dizendo o que fazer: o passo ficava
// atrás da bandeira, numa segunda aba. Nos dados de dezembro, um novato fez 22
// abates na Rota 46 e saiu sem saber que o prêmio estava pronto para coletar.
//
// 24/12/2026: capítulo, objetivo, barra e prêmio à vista, com Coletar (um pronto
// sempre passa na frente do atual) ou "Ir". Tocar no texto abre a dica; na Rota 46
// ela já vem aberta quando a hora é de sair dela, que era onde o novato encalhava.
//
// Some quando a jornada acaba e quando um painel de gestão está aberto.
import { useState } from 'react'
import { Gift } from '@phosphor-icons/react'
import { dicaDoPasso, HUNT_ROTA_46, precisaIr } from '@/data/primeirosPassos'
import { Meter } from '@/components/game/controls'
import { cn } from '@/lib/utils'
import {
  BotaoColetar, BotaoIr, rotuloDoCapitulo, textoDaRecompensa, useCarregarPassos, useMapaAtual, useSituacao,
} from './CartaoDoPasso'
import { SeloDoImpulso } from './SeloDoImpulso'

export function FaixaDoPasso() {
  const carregado = useCarregarPassos()
  const { destaque, prontos } = useSituacao()
  const mapa = useMapaAtual()
  // A escolha do jogador vale para AQUELE objetivo; o seguinte volta ao padrão.
  const [dicaDe, setDicaDe] = useState<{ id: string; aberta: boolean } | null>(null)
  if (!carregado || !destaque) return null

  const { passo, progresso, pronto, posicao, total } = destaque
  const horaDeSair = mapa === HUNT_ROTA_46 && !!passo.dicaNaRota46
  const dicaAberta = !pronto && (dicaDe?.id === passo.id ? dicaDe.aberta : horaDeSair)
  const dica = dicaDoPasso(passo, mapa)
  const premio = textoDaRecompensa(passo.recompensa)
  return (
    <div
      data-faixa-do-passo
      className={cn(
        // Compacta, encostada à esquerda (pedido de 11/12/2026): no meio da tela
        // ela cobria o campo.
        'pointer-events-auto flex max-w-[23em] items-center gap-[.4em] self-start rounded-[.55em] border bg-menu-card/90 px-[.5em] py-[.22em] text-[.7em]',
        pronto ? 'border-ok/70' : 'border-menu-line',
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-[.4em]">
          <span className="font-bold text-menu-brand">{rotuloDoCapitulo(passo.capitulo, posicao, total)}</span>
          <SeloDoImpulso curto className="text-[.85em]" />
        </div>
        <button
          type="button"
          onClick={() => setDicaDe({ id: passo.id, aberta: !dicaAberta })}
          aria-expanded={dicaAberta}
          className="block w-full text-left"
          aria-label={pronto
            ? `Objetivo pronto: ${passo.titulo}. Prêmio: ${premio}.`
            : `Objetivo: ${passo.titulo}, ${progresso} de ${passo.alvo}. ${dica}`}
        >
          <span className="flex items-baseline gap-[.4em]">
            <span className="line-clamp-2 font-medium text-menu-ink">{passo.titulo}</span>
            <span className="ml-auto shrink-0 tabular-nums text-menu-ink">{progresso}/{passo.alvo}</span>
          </span>
          <Meter pct={progresso / passo.alvo * 100} height=".18em" color={pronto ? 'var(--color-ok)' : 'var(--color-primary)'} className="my-[.15em]" />
          <span className="flex items-center gap-[.3em] text-[.92em] text-menu-muted">
            <Gift weight="fill" className="shrink-0 text-warn" aria-hidden />
            <span className="truncate">{premio}</span>
          </span>
          {dicaAberta && <span className="mt-[.15em] block text-[.92em] text-menu-ink">{dica}</span>}
        </button>
      </div>
      {pronto
        ? (
          <div className="flex shrink-0 flex-col items-center">
            <BotaoColetar passos={[passo]} className="px-[.6em] py-[.35em]" />
            {/* Quantos esperam atrás deste: some coletando, ou de uma vez na aba Objetivos. */}
            {prontos.length > 1 && <span className="font-bold tabular-nums text-menu-ink">{`+${prontos.length - 1}`}</span>}
          </div>
        )
        : precisaIr(passo, mapa) && <BotaoIr passo={passo} className="px-[.5em] py-[.35em]" />}
    </div>
  )
}
