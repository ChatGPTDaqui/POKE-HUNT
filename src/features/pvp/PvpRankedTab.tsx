import { Shield, Sword } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { Carregando, ComingSoon, GameButton, SectionLabel } from '@/components/game/controls'
import { AvatarDoTreinador } from '@/components/shared/AvatarDoTreinador'
import { SPECIES } from '@/data/pokes'
import { spriteUrl } from '@/data/sprites'
import { useAuthStore } from '@/stores/authStore'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useMochilaStore } from '@/stores/mochilaStore'
import * as pvpRpc from '@/data/remote/pvpRpc'
import { CartaoDoTreinadorPvp } from './CartaoDoTreinadorPvp'
import { MoldurasPvp } from './MoldurasPvp'
import { TelaDeConfronto } from './TelaDeConfronto'
import { TopDaLigaPvp } from './TopDaLigaPvp'
import { LIMITE_DIARIO_DE_ATAQUES } from './topicosDoPvp'
import { usePvpRanked } from './usePvpRanked'
import './pvp.css'

const LIMITE_DIARIO = LIMITE_DIARIO_DE_ATAQUES

function formatarDelta(n: number | null): string {
  if (n == null || n === 0) return '±0'
  return `${n > 0 ? '+' : '−'}${Math.abs(n)}`
}

export function PvpRankedTab() {
  const pvp = usePvpRanked()
  const meuId = useAuthStore((s) => s.user?.id ?? null)
  const team = useGameStateStore((s) => s.team)
  const bagPokes = useGameStateStore((s) => s.bagPokes)
  const carregarMochila = useMochilaStore((s) => s.carregar)
  const mochilaCarregada = useMochilaStore((s) => s.carregada)
  useEffect(() => { if (!mochilaCarregada) void carregarMochila() }, [mochilaCarregada, carregarMochila])
  const [nomes, setNomes] = useState<Record<string, string>>({})
  const idsDosAtacantes = pvp.defesasRecentes.map((h) => h.anfitriaoId).filter((id) => !(id in nomes))
  useEffect(() => {
    if (idsDosAtacantes.length === 0) return
    let vivo = true
    void Promise.all(idsDosAtacantes.map(async (id) => [id, (await pvpRpc.nomeDoTreinador(id).catch(() => null)) ?? 'treinador'] as const))
      .then((pares) => { if (vivo) setNomes((n) => ({ ...n, ...Object.fromEntries(pares) })) })
    return () => { vivo = false }
  }, [idsDosAtacantes.join(',')]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!pvp.servidorConfigurado) {
    return (
      <ComingSoon icon={<Sword />} title="Ranqueado indisponível neste ambiente">
        Este ambiente não tem o servidor de autoridade configurado — a resolução do
        ranqueado é sempre server-side, sem ele não há como jogar uma partida valendo.
      </ComingSoon>
    )
  }

  if (pvp.carregando) return <Carregando texto="Carregando seu rank..." />

  const rank = pvp.rank
  const usadas = Math.min(rank?.partidasHoje ?? 0, LIMITE_DIARIO)
  const restantes = LIMITE_DIARIO - usadas
  const limiteAtingido = restantes <= 0
  const meus = new Map([...team, ...bagPokes].map((p) => [p.uid, p]))
  const validos = (p: pvpRpc.PresetPvp | null) => (p?.slots ?? []).map((s) => meus.get(s.pokemonId)).filter((x) => x != null)
  // Mesma regra de `atacar_ranqueado`: sem defesa, defende o ataque ativo.
  const usandoAtaque = validos(pvp.defesa).length === 0
  const timeQueDefende = usandoAtaque ? pvp.ataque : pvp.defesa
  const defesaValida = validos(timeQueDefende)
  const defendidas = pvp.defesasRecentes.filter((h) => h.vencedorId === h.convidadoId).length

  return (
    <div className="flex flex-col gap-[.75em]">
      {rank && <CartaoDoTreinadorPvp rank={rank} userId={meuId} temporada={pvp.temporada} />}

      <section className="arena-surface flex flex-col items-center gap-[.45em] text-center" aria-label="Atacar">
        <GameButton variant="primary" block disabled={limiteAtingido || pvp.atacando} carregando={pvp.atacando}
          onClick={() => { void pvp.atacar() }}>
          <Sword weight="fill" /> Atacar
        </GameButton>
        <div className="pvp-cargas text-[.8em] text-menu-muted" role="img" aria-label={`${restantes} de ${LIMITE_DIARIO} ataques restantes hoje`}>
          {Array.from({ length: LIMITE_DIARIO }, (_, i) => <i key={i} data-cheia={i < restantes} />)}
          <span className="ml-[.3em]" aria-hidden>{limiteAtingido ? 'Volte amanhã' : `${restantes} ataques hoje`}</span>
        </div>
        <p className="text-[.75em] text-menu-muted">
          Você enfrenta a defesa salva de um treinador da sua faixa, online ou não. Sem ninguém na faixa, entra um bot (sem PDL).
        </p>
      </section>

      {rank && <TopDaLigaPvp meuId={meuId} versao={`${rank.divisao}:${rank.pdl}`} />}

      <section className="arena-surface" aria-label="Sua defesa">
        <div className="mb-[.5em] flex items-center gap-[.35em]">
          <Shield weight="duotone" className="text-[1.3em] text-menu-ink" />
          <SectionLabel>SUA DEFESA</SectionLabel>
          {pvp.defesasRecentes.length > 0 && (
            <span className="ml-auto text-[.75em] text-menu-muted">{`defendeu ${defendidas} de ${pvp.defesasRecentes.length}`}</span>
          )}
        </div>
        {!mochilaCarregada ? (
          <p className="text-[.82em] text-menu-muted">Carregando sua defesa…</p>
        ) : defesaValida.length === 0 ? (
          <p role="note" className="text-[.82em] text-bad">Monte e ative um time na aba Equipe PvP: sem ele você não ataca nem aparece como alvo.</p>
        ) : (
          <>
            <div className="mb-[.3em] text-[.82em] text-menu-ink">{timeQueDefende?.nome.trim() || `Time ${timeQueDefende?.posicao}`}</div>
            {usandoAtaque && <p role="note" className="mb-[.35em] text-[.78em] text-menu-muted">Sem time de defesa, quem defende você é o seu time de ataque ativo. Monte uma defesa na aba Equipe PvP para escolher outro.</p>}
            <div className="pvp-defesa">
              {defesaValida.map((p) => {
                const url = spriteUrl(p.speciesId, p.isShiny)
                const nome = SPECIES[p.speciesId]?.name ?? p.speciesId
                return (
                  <span key={p.uid} title={nome}>
                    {url ? <img src={url} alt={nome} draggable={false} /> : <span className="text-[.7em]">{nome}</span>}
                  </span>
                )
              })}
            </div>
          </>
        )}
        <div className="mt-[.55em] flex flex-col gap-[.3em]">
          {pvp.defesasRecentes.length === 0 ? (
            <span className="text-[.78em] text-menu-muted">Ninguém atacou sua defesa ainda.</span>
          ) : pvp.defesasRecentes.map((h) => {
            const defendeu = h.vencedorId === h.convidadoId
            return (
              <div key={h.id} className="flex items-center gap-[.45em] rounded-[.45em] border border-menu-line px-[.45em] py-[.3em] text-[.8em]">
                <AvatarDoTreinador userId={h.anfitriaoId} tamanho={1.5} style={{ borderRadius: '50%' }} />
                <span className={defendeu ? 'text-green-400' : h.vencedorId == null ? 'text-menu-muted' : 'text-bad'}>
                  {defendeu ? 'Defendeu' : h.vencedorId == null ? 'Empate' : 'Caiu'}
                </span>
                <span className="min-w-0 flex-1 truncate text-menu-muted">contra {nomes[h.anfitriaoId] ?? '…'}</span>
                <span className="shrink-0 tabular-nums text-menu-muted">{formatarDelta(h.pdlDeltaConvidado)} PDL</span>
              </div>
            )
          })}
        </div>
      </section>
      {rank && pvp.temporada && <MoldurasPvp temporada={pvp.temporada} divisaoAtual={rank.divisao} equipar={pvp.equiparMoldura} />}
      <TelaDeConfronto confronto={pvp.confronto} />
    </div>
  )
}
