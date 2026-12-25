// Premios de progresso prontos para coletar (biomas, Pesadelo, insignias e
// Dominio). Coleta manual, uma vez cada; quem confere e paga e o servidor.
import { useEffect, useMemo, useState } from 'react'
import { GameButton, GameSelect } from '@/components/game/controls'
import { ITENS_SEGURAVEIS, NOME_DO_DEGRAU, ORDEM_DOS_DEGRAUS } from '@/data/itensSeguraveis'
import { DEGRAUS_DA_ESCOLHA, premiosAColetar, type PremioDeProgresso } from '@/data/premiosDeProgresso'
import { liquidar } from '@/data/remote/autoridade'
import { servidorAtivo } from '@/data/remote/servidor'
import { executarAcaoRpc } from '@/data/remote/acoesRpc'
import { useGameStateStore } from '@/stores/gameStateStore'
import { usePremiosStore } from '@/stores/premiosStore'
import { useToastStore } from '@/stores/toastStore'

/** Quantos cartoes aparecem de cada vez: um veterano pode ter dezenas. */
const POR_VEZ = 6

export function usePremiosAColetar(): PremioDeProgresso[] {
  const progresso = useGameStateStore((s) => s.biomaProgress)
  const estado = usePremiosStore((s) => s.estado)
  return useMemo(() => (estado ? premiosAColetar(progresso, estado) : []), [progresso, estado])
}

/** Le o estado ao abrir a tela que usa. */
export function useAtualizarPremios(): void {
  useEffect(() => { if (servidorAtivo()) void usePremiosStore.getState().carregar() }, [])
}

function Cartao({ p }: { p: PremioDeProgresso }) {
  const [escolha, setEscolha] = useState('')
  const [ocupado, setOcupado] = useState(false)
  async function coletar() {
    setOcupado(true)
    const toast = useToastStore.getState().pushToast
    try {
      // A RPC le o save GRAVADO: liquida a cacada antes.
      await liquidar().catch(() => {})
      const r = await executarAcaoRpc({ tipo: 'coletarPremioDeProgresso', chave: p.chave, escolha: escolha || null })
      usePremiosStore.getState().marcar(p.chave)
      toast(r.mensagem ?? 'Prêmio coletado!', 'success', 'world')
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), 'error', 'world')
      void usePremiosStore.getState().carregar()
    } finally {
      setOcupado(false)
    }
  }
  return (
    <li className="flex flex-wrap items-center gap-[.5em] rounded-[.5em] border border-ok/60 bg-menu-card p-[.5em] text-[.8em]">
      <div className="min-w-[12em] flex-1">
        <div className="font-medium text-menu-ink">{p.titulo}</div>
        <div className="text-[.9em] text-menu-muted">{p.premio}</div>
      </div>
      {p.escolha && (
        <GameSelect aria-label="Item segurável" value={escolha} onChange={(e) => setEscolha(e.target.value)}>
          <option value="">Escolha o item</option>
          {ORDEM_DOS_DEGRAUS.filter((d) => DEGRAUS_DA_ESCOLHA.includes(d)).map((d) => (
            <optgroup key={d} label={NOME_DO_DEGRAU[d]}>
              {Object.values(ITENS_SEGURAVEIS).filter((i) => i.degrau === d).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </optgroup>
          ))}
        </GameSelect>
      )}
      <GameButton variant="primary" disabled={ocupado || (p.escolha && !escolha)} carregando={ocupado} onClick={coletar}>Coletar</GameButton>
    </li>
  )
}

export function PremiosDeProgresso() {
  const premios = usePremiosAColetar()
  if (premios.length === 0) return null
  return (
    <section aria-label="Prêmios de progresso" className="flex flex-col gap-[.4em]">
      <h3 className="mt-[.3em] text-[.9em] font-medium text-menu-ink">{`Prêmios de progresso (${premios.length})`}</h3>
      <ul className="flex flex-col gap-[.4em]">
        {premios.slice(0, POR_VEZ).map((p) => <Cartao key={p.chave} p={p} />)}
      </ul>
      {premios.length > POR_VEZ && <p className="text-[.75em] text-menu-muted">Os próximos aparecem conforme você coleta.</p>}
      <p className="text-[.75em] text-menu-muted">O POKE que nasce de um ovo de prêmio não pode ser vendido nem trocado.</p>
    </section>
  )
}
