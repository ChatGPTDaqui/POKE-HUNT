// Sem mesa aberta: convidar por nome, por amigo online, e rever as últimas trocas.
import { useState } from 'react'
import { ArrowsLeftRight } from '@phosphor-icons/react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { GameButton, GameInput, SectionLabel } from '@/components/game/controls'
import { IconeDeItemNaGrade } from '@/components/shared/IconeDeItemNaGrade'
import { PokeSwatch } from '@/components/shared/PokeSwatch'
import { ITEMS } from '@/data/items'
import { SPECIES, type PokeInstance } from '@/data/pokes'
import { rarityOf } from '@/data/rarity'
import { buscarTreinadorPorNick } from '@/data/remote/pvpRpc'
import { social } from '@/data/remote/socialRealtime'
import * as trocaRpc from '@/data/remote/trocaRpc'
import type { ItemDoHistorico } from '@/data/remote/trocaRpc'
import { useAuthStore } from '@/stores/authStore'
import { useToastStore } from '@/stores/toastStore'
import { useConvidarTroca } from './useConvidarTroca'

function Coisa({ c }: { c: ItemDoHistorico }) {
  const especie = c.speciesId ? SPECIES[c.speciesId] : null
  if (especie) {
    const raridade = rarityOf({ rarity: c.raridade })
    return (
      <span title={`${especie.name} Lv${c.nivel ?? '?'} · ${raridade.label} · IV ${c.ivPercent ?? '?'}%`} className="inline-flex items-center gap-[.35em]">
        <PokeSwatch species={especie} isShiny={c.shiny} poke={{ rarity: raridade.key } as PokeInstance} size={2} semDica />
        <span>{especie.name} <small className="text-menu-muted">Lv {c.nivel}</small></span>
      </span>
    )
  }
  if (c.itemId) {
    const nome = ITEMS[c.itemId]?.name ?? c.itemId
    return <span className="inline-flex items-center gap-[.35em]"><IconeDeItemNaGrade itemId={c.itemId} nome={nome} tamanho="1.6em" /><span>{c.quantidade}x {nome}</span></span>
  }
  return <span>1 POKE</span>
}

function LadoDoHistorico({ titulo, coisas }: { titulo: string; coisas: ItemDoHistorico[] }) {
  return (
    <div className="troca-feita-lado">
      <span>{titulo}</span>
      {coisas.length === 0 ? <em>nada</em> : <div className="flex flex-col gap-[.25em]">{coisas.map((c, i) => <Coisa key={i} c={c} />)}</div>}
    </div>
  )
}

function UltimasTrocas({ meuId }: { meuId: string }) {
  const { data } = useQuery({ queryKey: ['minhas-trocas', meuId], queryFn: () => trocaRpc.minhasTrocas(meuId), staleTime: 0 })
  if (!data?.length) return null
  return (
    <section className="troca-historico">
      <SectionLabel>Últimas trocas</SectionLabel>
      {data.map((t) => (
        <article key={t.id} className="troca-feita">
          <div className="troca-feita-topo">
            <b data-sem-traducao>{t.outroNome}</b>
            <small className="text-menu-muted">{new Date(t.quando).toLocaleString(undefined, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</small>
          </div>
          <LadoDoHistorico titulo="Você entregou" coisas={t.dei} />
          <LadoDoHistorico titulo="Você recebeu" coisas={t.recebi} />
        </article>
      ))}
    </section>
  )
}

function AmigosOnline() {
  const convite = useConvidarTroca()
  const { data } = useQuery({ queryKey: ['social'], queryFn: () => social(), staleTime: 30000 })
  const online = (data?.amigos ?? []).filter((a) => a.online)
  if (online.length === 0) return null
  return (
    <section className="flex flex-col gap-[.35em]">
      <SectionLabel>Amigos online</SectionLabel>
      <div className="flex flex-wrap gap-[.35em]">
        {online.map((a) => (
          <GameButton key={a.userId} disabled={convite.enviando} onClick={() => convite.convidar(a.userId)}>
            <ArrowsLeftRight aria-hidden /> <span data-sem-traducao>{a.nome}</span>
          </GameButton>
        ))}
      </div>
    </section>
  )
}

export function SemMesa() {
  const meuId = useAuthStore((s) => s.user?.id ?? null)
  const convite = useConvidarTroca()
  const [nick, setNick] = useState('')
  const busca = useMutation({
    mutationFn: (nome: string) => buscarTreinadorPorNick(nome),
    onSuccess: (achado) => {
      if (achado) convite.convidar(achado.userId)
      else useToastStore.getState().pushToast('Nenhum treinador com esse nome.', 'error', 'world')
    },
    onError: () => useToastStore.getState().pushToast('Não foi possível procurar o treinador.', 'error', 'world'),
  })
  return (
    <div className="troca">
      <div className="flex items-center gap-[.6em]">
        <ArrowsLeftRight className="shrink-0 text-[1.8em] text-menu-muted" aria-hidden />
        <span className="text-[.9em]">
          <b className="block">Você não está em nenhuma troca.</b>
          <span className="text-menu-muted">Convide um treinador. Os dois põem o que oferecem na mesa, e nada muda de dono até os dois confirmarem.</span>
        </span>
      </div>
      <form
        className="flex gap-[.4em]"
        onSubmit={(e) => { e.preventDefault(); if (nick.trim()) busca.mutate(nick) }}
      >
        <GameInput className="min-w-0 flex-1" value={nick} onChange={(e) => setNick(e.target.value)} placeholder="Nome do treinador" aria-label="Nome do treinador" />
        <GameButton type="submit" variant="primary" disabled={!nick.trim()} carregando={busca.isPending || convite.enviando}>Convidar</GameButton>
      </form>
      <AmigosOnline />
      {meuId ? <UltimasTrocas meuId={meuId} /> : null}
    </div>
  )
}
