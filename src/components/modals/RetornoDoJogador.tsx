// Quem volta depois de um tempo: convite do bonus de EXP (presente do e-mail de
// retorno) e o que mudou no jogo. Mora dentro do "Bem-vindo de volta".
// Desenho: docs/planos/2026-12-26-retorno-de-jogadores.md
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useGameStateStore } from '@/stores/gameStateStore'
import { sortedPatchNotes } from '@/data/patchNotes'
import { GameButton } from '@/components/game/controls'

/** Ausencia a partir da qual vale contar as novidades, mesmo sem presente. */
export const SEGUNDOS_PARA_NOVIDADES = 7 * 24 * 3600

export interface ConviteDeRetorno { desde: string }

export function useConviteDeRetorno(): ConviteDeRetorno | null {
  const [convite, setConvite] = useState<ConviteDeRetorno | null>(null)
  useEffect(() => {
    let vivo = true
    // Sem sessao (demo) ou sem rede: nao ha convite, e a tela segue normal.
    void Promise.resolve(supabase.rpc('convite_de_retorno'))
      .then(({ data }) => { if (vivo && data) setConvite(data as unknown as ConviteDeRetorno) })
      .catch(() => {})
    return () => { vivo = false }
  }, [])
  return convite
}

export function novidadesDesde(desde: string): string[] {
  const dia = desde.slice(0, 10)
  return sortedPatchNotes().filter((n) => n.date >= dia).slice(0, 3).map((n) => n.title)
}

export function RetornoDoJogador({ convite, desde }: { convite: ConviteDeRetorno | null; desde: string | null }) {
  const [estado, setEstado] = useState<'pronto' | 'ativando' | 'ativo' | 'erro'>('pronto')
  const novidades = desde ? novidadesDesde(desde) : []

  const ativar = async () => {
    setEstado('ativando')
    const { data, error } = await supabase.rpc('ativar_bonus_retorno')
    if (error || !data) { setEstado('erro'); return }
    useGameStateStore.setState({ bonusExpAte: data as string })
    setEstado('ativo')
  }

  return (
    <>
      {convite && (
        <div className="bau-entra vidro-flutua flex w-full flex-col items-center gap-[.4em] rounded-[.7em] border border-gold p-[.7em]">
          <div className="font-semibold text-gold">Um presente por você ter voltado</div>
          {estado === 'ativo' ? (
            <div className="text-[.85em] text-ok">Bônus ativo! Boa caçada.</div>
          ) : (
            <>
              <div className="text-[.85em] text-n200">EXP ×1,5 por 25 horas, para o POKE e o Treinador. O tempo só começa quando você ativar.</div>
              {estado === 'erro' && <div className="text-[.8em] text-bad">Não deu para ativar agora. Tente de novo.</div>}
              <GameButton variant="primary" disabled={estado === 'ativando'} onClick={() => void ativar()}>Ativar bônus</GameButton>
            </>
          )}
        </div>
      )}
      {novidades.length > 0 && (
        <div className="bau-entra vidro-flutua w-full rounded-[.7em] p-[.7em] text-left text-[.85em]">
          <div className="font-semibold text-n100">Desde sua última visita</div>
          <ul className="mt-[.3em] list-disc pl-[1.2em] text-n200">
            {novidades.map((t) => <li key={t}>{t}</li>)}
          </ul>
        </div>
      )}
    </>
  )
}
