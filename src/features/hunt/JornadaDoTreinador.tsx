import { useMemo } from 'react'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useUiStore } from '@/stores/uiStore'
import { marcosDaJornada, proximoBioma, MARCOS_BESTIARIO, type MarcoDaJornada } from '@/data/jornada'
import { maiorEstagioLimpo } from '@/data/progressoDeBioma'
import { ESPECIALIDADE_TYPES, ESPECIALIDADE_NIVEL_MAX } from '@/data/especialidades'
import { SPECIES } from '@/data/pokes'
import { LEGENDARY_SPECIES_IDS } from '@/data/legendaries'
import { useAtualizarPremios } from '@/features/missoes/PremiosDeProgresso'
import { useMetaMaisPerto } from '@/features/missoes/MetasSemFim'
import { GameButton, Meter } from '@/components/game/controls'

export function useJornada() {
  const progresso = useGameStateStore(s => s.biomaProgress)
  const continentes = useGameStateStore(s => s.unlockedContinents)
  return useMemo(() => marcosDaJornada(progresso, continentes.includes('nightmare')), [progresso, continentes])
}

export function ProximoObjetivo() {
  const marcos = useJornada()
  const progresso = useGameStateStore(s => s.biomaProgress)
  const atual = marcos.find(m => m.atual < m.alvo)
  const bioma = atual?.estagio ? proximoBioma(progresso, atual.estagio, atual.pesadelo) : null
  useAtualizarPremios()
  const meta = useMetaMaisPerto()
  const detalhe = bioma ? `${bioma.nome} · estágio ${maiorEstagioLimpo(progresso, bioma.chave, atual?.pesadelo) + 1}` : atual?.nome
  return <button type="button" onClick={() => useUiStore.getState().openScreen(atual || !meta ? 'hunts' : meta.tela)}
    className="jogo-botao pointer-events-auto max-w-full truncate rounded-b bg-menu-card/90 px-[.6em] py-[.3em] text-[.72em] text-menu-ink"
    aria-label="Abrir jornada e próximo objetivo">
    {atual ? `Próximo objetivo: ${detalhe}` : meta ? `Próxima meta: ${meta.titulo} · ${meta.atual}/${meta.alvo}` : 'Você alcançou todas as metas'}
  </button>
}

export function JornadaDoTreinador({ onBioma, onLance }: {
  onBioma: (chave: string, pesadelo: boolean) => void
  onLance: () => void
}) {
  const marcos = useJornada()
  const progresso = useGameStateStore(s => s.biomaProgress)
  const kills = useGameStateStore(s => s.pokedexKills)
  const especialidades = useGameStateStore(s => s.especialidades)
  const ativo = useGameStateStore(s => s.team[s.activeIndex]?.speciesId)
  const especieAtiva = ativo ? SPECIES[ativo] : null
  const lanceVencido = marcos.find(m => m.id === 'lance')!.atual > 0
  const atual = marcos.find(m => m.atual < m.alvo)
  // Mesmo cadeado da doca: atalho daqui não pode furar o que a barra tranca.
  const abrir = (screen: 'tasks' | 'bestiario' | 'especialidades') => {
    useUiStore.getState().openScreen(screen)
  }
  const ovos = useGameStateStore(s => s.ovos)
  const ovosProntos = ovos.filter(o => o.abatesRestantes <= 0).length
  const pesquisa = Object.keys(SPECIES).flatMap(id => {
    if (LEGENDARY_SPECIES_IDS.includes(id)) return []
    const k = kills[id]
    const total = (k?.normal ?? 0) + (k?.shiny ?? 0)
    const alvo = MARCOS_BESTIARIO.find(a => total < a)
    return total > 0 && alvo ? [{ id, total, alvo }] : []
  }).sort((a, b) => b.total / b.alvo - a.total / a.alvo)[0]
  const tipo = ESPECIALIDADE_TYPES.filter(t => (especialidades[t]?.dano ?? 0) + (especialidades[t]?.defesa ?? 0) < ESPECIALIDADE_NIVEL_MAX * 2)
    .sort((a, b) => Number(b === especieAtiva?.type || b === especieAtiva?.type2) - Number(a === especieAtiva?.type || a === especieAtiva?.type2)
      || ((especialidades[b]?.dano ?? 0) + (especialidades[b]?.defesa ?? 0)) - ((especialidades[a]?.dano ?? 0) + (especialidades[a]?.defesa ?? 0)))[0]
  const acao = (m: MarcoDaJornada) => {
    if (m.id === 'lance') return <GameButton onClick={onLance} disabled={marcos.find(m => m.id === 'preparacao')!.atual < marcos.find(m => m.id === 'preparacao')!.alvo}>Ver Lance</GameButton>
    const bioma = proximoBioma(progresso, m.estagio!, m.pesadelo)
    if (!bioma) return null
    return <GameButton disabled={m.pesadelo && !lanceVencido} onClick={() => onBioma(bioma.chave, !!m.pesadelo)}>
      {bioma.nome} · estágio {maiorEstagioLimpo(progresso, bioma.chave, m.pesadelo) + 1}
    </GameButton>
  }
  // Pesadelo só aparece depois de Lance: antes disso são dois marcos em 0/12
  // sobre um modo que o jogador nem sabe que existe. Recolhida por padrão — o
  // "o que fazer agora" é o cartão de Primeiros Passos da HUD.
  const visiveis = marcos.filter(m => !m.pesadelo || lanceVencido)
  return <details className="rounded-[.6em] border border-menu-brand/40 bg-menu-card p-[.65em]">
    <summary className="cursor-pointer font-medium">Jornada do Treinador · {visiveis.filter(m => m.atual >= m.alvo).length}/{visiveis.length} marcos</summary>
    <p className="my-[.5em] text-[.8em] text-menu-muted">{atual ? `Seu próximo marco: ${atual.nome}.` : 'Marcos concluídos. As metas de longo prazo estão em Missões, na aba Objetivos.'} As trilhas são metas sugeridas, não novas travas.</p>
    <div className="grid gap-[.5em] [grid-template-columns:repeat(auto-fit,minmax(min(100%,15em),1fr))]">
      {visiveis.map(m => <section key={m.id} aria-label={m.nome} className="rounded border border-menu-line p-[.5em]">
        <div className="text-[.85em] font-medium">{m.atual >= m.alvo ? '✓ ' : ''}{m.nome} · {m.atual}/{m.alvo}</div>
        <Meter pct={m.atual / m.alvo * 100} height=".3em" color="var(--color-primary)" className="my-[.4em]" />
        <p className="mb-[.5em] text-[.75em] text-menu-muted">{m.retorno}</p>
        {m.atual < m.alvo && acao(m)}
      </section>)}
    </div>
    <div className="mt-[.6em] grid gap-[.5em] text-[.8em] [grid-template-columns:repeat(auto-fit,minmax(min(100%,14em),1fr))]">
      <section><h3 className="font-medium">Contratos · ovos para sua equipe</h3><p className="my-[.4em] text-menu-muted">{ovosProntos > 0 ? `${ovosProntos} ovo(s) pronto(s) para chocar.` : ovos.length > 0 ? `${ovos.length} ovo(s) guardado(s). Leve na equipe para chocar com as vitórias.` : 'Cumpra contratos do mural para ganhar ovos de POKE, com chance de raridade alta.'}</p><GameButton onClick={() => abrir('tasks')}>Ver contratos</GameButton></section>
      <section><h3 className="font-medium">Bestiário · pesquisa de espécies</h3><p className="my-[.4em] text-menu-muted">{pesquisa ? `${SPECIES[pesquisa.id]?.name}: ${pesquisa.total.toLocaleString('pt-BR')}/${pesquisa.alvo.toLocaleString('pt-BR')} vitórias para o próximo estágio.` : 'Consulte as espécies pesquisadas ou escolha uma nova espécie para estudar.'}</p><GameButton onClick={() => abrir('bestiario')}>Ver Bestiário</GameButton></section>
      <section><h3 className="font-medium">Especialidades · fortaleça seus tipos</h3><p className="my-[.4em] text-menu-muted">{tipo ? `${tipo}: dano ${especialidades[tipo]?.dano ?? 0}/${ESPECIALIDADE_NIVEL_MAX}, defesa ${especialidades[tipo]?.defesa ?? 0}/${ESPECIALIDADE_NIVEL_MAX}. Invista ouro e Stones em um tipo usado pela sua equipe.` : 'Todas as especialidades estão no máximo.'}</p><GameButton onClick={() => abrir('especialidades')}>Ver especialidades</GameButton></section>
    </div>
  </details>
}
