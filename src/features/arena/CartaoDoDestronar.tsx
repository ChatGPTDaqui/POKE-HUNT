// Vitoria no duelo para destronar (23/12/2026, pedido do dono): brasao, tempo
// de luta contando ate a marca, e onde ela deixou o jogador na disputa.
import { useEffect, useState, type CSSProperties } from 'react'
import { GameButton } from '@/components/game/controls'
import { FAIXAS_DE_GINASIO, tempoDeLuta } from '@/data/ginasios'
import { BrasaoDeGinasio, METAL_DA_LIGA, nomeDoGinasio } from '@/features/ginasios/BrasaoDeGinasio'
import { useGameStateStore } from '@/stores/gameStateStore'
import type { VitoriaDeDestronar } from './arena'
import './cartaoDoDestronar.css'

const DURACAO_DA_CONTAGEM_MS = 1100

const movimentoReduzido = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Sobe de 0 ate o tempo da luta; com movimento reduzido ja nasce no valor. */
function useContagem(ate: number): number {
  const [valor, setValor] = useState(() => (movimentoReduzido() ? ate : 0))
  useEffect(() => {
    if (movimentoReduzido()) return
    const inicio = performance.now()
    let quadro = requestAnimationFrame(function passo(agora) {
      const t = Math.min(1, Math.max(0, (agora - inicio) / DURACAO_DA_CONTAGEM_MS))
      setValor(ate * (1 - (1 - t) ** 3))
      if (t < 1) quadro = requestAnimationFrame(passo)
    })
    return () => cancelAnimationFrame(quadro)
  }, [ate])
  return valor
}

/** Como a marca ficou na disputa do proximo mandato. */
export function situacaoNaDisputa(v: VitoriaDeDestronar, meuNome: string): string {
  if (v.melhorAntes == null) return 'Você abriu a disputa pelo ginásio: a sua marca é a que todos têm de bater.'
  const diferenca = (Math.abs(v.melhorAntes - v.ticks) / 60).toFixed(1)
  const minha = v.melhorAntesDe === meuNome
  if (v.naFrente) {
    return minha ? `Você bateu a própria marca por ${diferenca} s e segue na frente.` : `Você tirou ${v.melhorAntesDe} da frente por ${diferenca} s.`
  }
  return minha ? `Ficou ${diferenca} s atrás da sua melhor marca, que continua valendo.` : `Faltaram ${diferenca} s para passar ${v.melhorAntesDe}, que segue na frente.`
}

function quandoAssume(iso: string): string {
  const h = Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 3_600_000))
  return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${h}h`
}

export function CartaoDoDestronar({ vitoria, lider, aoSair }: { vitoria: VitoriaDeDestronar; lider: string; aoSair: () => void }) {
  const meuNome = useGameStateStore((s) => s.trainer.name)
  const contagem = useContagem(vitoria.ticks)
  const metal = METAL_DA_LIGA[vitoria.faixa]
  const liga = FAIXAS_DE_GINASIO.find((f) => f.nivel === vitoria.faixa)?.liga ?? ''
  const lidera = vitoria.naFrente || vitoria.melhorAntesDe === meuNome
  return (
    <div data-appearance="journey" role="dialog" aria-label="Líder derrotado"
      className="destronar-cartao journey-surface mx-[1em] flex max-w-[23em] flex-col items-center gap-[.35em] rounded-xl bg-menu-paper p-[.9em] text-center shadow-xl"
      style={{ '--liga-cor': metal.cor } as CSSProperties}>
      <BrasaoDeGinasio tipo={vitoria.tipo} faixa={vitoria.faixa} className="destronar-brasao w-[6em]" />
      <div className="text-[1.35em] font-black leading-tight text-menu-ink">Líder derrotado!</div>
      <p className="text-[.8em] text-menu-muted">{nomeDoGinasio(vitoria.tipo)} · {liga}</p>
      <p className="text-[.8em] text-menu-muted">{`Você venceu a equipe de ${lider}.`}</p>
      <div className="mt-[.2em] text-[.7em] uppercase tracking-widest text-menu-muted">Tempo de luta</div>
      <div className="text-[2.4em] font-black leading-none tabular-nums text-menu-ink" aria-label={tempoDeLuta(vitoria.ticks)}>{tempoDeLuta(contagem)}</div>
      <p className={`text-[.85em] font-semibold ${vitoria.naFrente ? 'text-ok' : 'text-menu-ink'}`}>{situacaoNaDisputa(vitoria, meuNome)}</p>
      <p className="text-[.78em] text-menu-muted">{lidera
        ? `Se ninguém for mais rápido, o ginásio é seu em ${quandoAssume(vitoria.mandatoAte)}.`
        : `O mandato termina em ${quandoAssume(vitoria.mandatoAte)}. Ainda dá tempo de tentar de novo.`}</p>
      <GameButton variant="primary" onClick={aoSair}>Voltar ao Centro Pokémon</GameButton>
    </div>
  )
}
