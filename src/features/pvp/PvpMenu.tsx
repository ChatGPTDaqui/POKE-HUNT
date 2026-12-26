import { useState } from 'react'
import { MenuScene } from '@/components/game/MenuScene'
import { AvatarDoTreinador } from '@/components/shared/AvatarDoTreinador'
import { Clock, Sword } from '@phosphor-icons/react'
import { useQuery } from '@tanstack/react-query'
import { Carregando, GameButton, GameInput, SectionLabel, SegmentedTabs } from '@/components/game/controls'
import * as rankingRpc from '@/data/remote/rankingRpc'
import { useAuthStore } from '@/stores/authStore'
import { usePvp } from './usePvp'
import { PvpBuildTab } from './PvpBuildTab'
import { PvpRankedTab } from './PvpRankedTab'
import { AjudaDoPvp } from './AjudaDoPvp'

type AbaPvp = 'arena' | 'build' | 'amistoso'

function useNick(userId: string | null): string {
  const { data } = useQuery({
    queryKey: ['perfil-publico', userId],
    queryFn: () => rankingRpc.perfilPublico(userId as string),
    enabled: !!userId,
    staleTime: 300000,
  })
  return data?.nome ?? 'treinador'
}

function formatarData(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))
}

export function PvpMenu() {
  return (
    <MenuScene tone="arena">
      <PvpConteudo />
    </MenuScene>
  )
}

function PvpConteudo() {
  const [aba, setAba] = useState<AbaPvp>('arena')
  const pvp = usePvp()
  const [nick, setNick] = useState('')
  const meuId = useAuthStore((s) => s.user?.id ?? null)
  const nickDoOutro = useNick(pvp.outroId)

  // O "?" fica na mesma fileira das abas: aparece igual em Arena, Equipe PvP
  // e Amistoso, sem ocupar linha propria.
  const abas = (
    <div className="mb-[.65em] flex items-center gap-[.45em]">
      <SegmentedTabs
        value={aba}
        onChange={setAba}
        options={[
          { value: 'arena', label: 'Arena' },
          { value: 'build', label: 'Equipe PvP' },
          { value: 'amistoso', label: 'Amistoso' },
        ]}
        className="min-w-0 flex-1"
      />
      <AjudaDoPvp />
    </div>
  )

  if (aba === 'build') return <div className="flex flex-col gap-[.75em]">{abas}<PvpBuildTab /></div>
  if (aba === 'arena') return <div className="flex flex-col gap-[.75em]">{abas}<PvpRankedTab /></div>

  if (pvp.carregando) return <div className="flex flex-col gap-[.75em]">{abas}<Carregando texto="Procurando convites PvP..." /></div>

  const souConvidado = pvp.papel === 'convidado'
  const podeEnviar = nick.trim().length >= 2 && !pvp.sessao

  return (
    <div className="flex flex-col gap-[.75em]">
      {abas}
      <div className="arena-surface">
        <div className="mb-[.45em] flex items-center gap-[.35em]">
          <Sword className="text-[1.1em] text-menu-ink" />
          <SectionLabel>CONVITE</SectionLabel>
        </div>

        {!pvp.sessao ? (
          <div className="flex gap-[.4em]">
            <GameInput
              className="flex-1"
              placeholder="Nick do treinador"
              aria-label="Nick do treinador"
              value={nick}
              onChange={(e) => setNick(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && podeEnviar) void pvp.convidarPorNick(nick)
              }}
            />
            <GameButton
              variant="primary"
              carregando={pvp.ocupado}
              disabled={!podeEnviar}
              onClick={() => { void pvp.convidarPorNick(nick) }}
            >
              Convidar
            </GameButton>
          </div>
        ) : pvp.sessao.estado === 'convidada' ? (
          <div className="flex flex-col gap-[.45em]">
            <span className="flex items-center gap-[.4em] text-[.9em]">
              {/* PH-548: a foto de quem esta do outro lado do convite. */}
              <AvatarDoTreinador userId={pvp.outroId} tamanho={1.8} />
              <span>
                {souConvidado
                  ? <><strong>{nickDoOutro}</strong> te chamou para um duelo.</>
                  : <>Convite enviado para <strong>{nickDoOutro}</strong>.</>}
              </span>
            </span>
            <span className="flex items-center gap-[.25em] text-[.78em] text-menu-muted">
              <Clock /> aguardando aceite
            </span>
            {souConvidado ? (
              <div className="flex flex-col gap-[.3em]">
                <span className="text-[.78em] text-menu-muted">Duelo automático — escolha qual time leva pra luta:</span>
                <div className="flex gap-[.4em]">
                  <GameButton variant="primary" block carregando={pvp.ocupado} onClick={() => { void pvp.aceitar(false) }}>
                    Time atual
                  </GameButton>
                  <GameButton variant="primary" block carregando={pvp.ocupado} onClick={() => { void pvp.aceitar(true) }}>
                    Time de PvP salvo
                  </GameButton>
                </div>
              </div>
            ) : null}
            <GameButton variant="danger" block carregando={pvp.ocupado} onClick={() => { void pvp.recusarOuCancelar() }}>
              {souConvidado ? 'Recusar' : 'Cancelar'}
            </GameButton>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-[.4em] py-[.5em]">
            <Carregando texto={`Resolvendo o duelo contra ${nickDoOutro}...`} />
          </div>
        )}
      </div>

      <div className="arena-surface">
        <SectionLabel>HISTÓRICO PVP</SectionLabel>
        <div className="pvp-historico mt-[.45em] flex max-h-[15em] flex-col gap-[.3em] overflow-y-auto">
          {pvp.historico.length === 0 ? (
            <span className="text-[.82em] text-menu-muted">Nenhum duelo registrado ainda.</span>
          ) : pvp.historico.map((h) => {
            const euVenci = h.vencedorId != null && h.vencedorId === meuId
            const empate = h.vencedorId == null
            // PH-565: no ranqueado o convidado e a DEFESA salva sendo atacada.
            const defendi = h.modo === 'ranqueado' && h.convidadoId === meuId
            const delta = h.anfitriaoId === meuId ? h.pdlDeltaAnfitriao : h.pdlDeltaConvidado
            const outro = h.anfitriaoId === meuId ? h.convidadoId : h.anfitriaoId
            return (
              <div key={h.id} className="flex items-center gap-[.45em] rounded-[.45em] border border-menu-line px-[.45em] py-[.35em]">
                <AvatarDoTreinador userId={outro} tamanho={1.5} style={{ borderRadius: '50%' }} />
                <span className={euVenci ? 'text-green-400' : empate ? 'text-menu-muted' : 'text-bad'}>
                  {empate ? 'Encerrado' : defendi ? (euVenci ? 'Defendeu' : 'Defesa caiu') : euVenci ? 'Vitória' : 'Derrota'}
                </span>
                <span className="min-w-0 flex-1 truncate text-[.82em] text-menu-muted">
                  {h.modo === 'ranqueado' ? (defendi ? 'ataque sofrido' : 'ranqueado') : h.modo === 'ranqueado_bot' ? 'treino contra bot' : 'amistoso'}
                  {delta != null && delta !== 0 && <span className={delta > 0 ? ' text-green-400' : ' text-bad'}> {delta > 0 ? '+' : ''}{delta} PDL</span>}
                </span>
                <span className="shrink-0 text-[.75em] text-menu-muted">{formatarData(h.encerradaEm)}</span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
