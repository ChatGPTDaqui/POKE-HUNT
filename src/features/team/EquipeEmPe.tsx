// Equipe no celular em pé: os seis na tela inteira, cada um com vida e tipos à
// vista, e uma barra fixa que age sobre o escolhido. Tocar de novo abre a ficha.
import { useState } from 'react'
import { FlagPennant, IdentificationCard, Sword, UserMinus } from '@phosphor-icons/react'
import { SPECIES } from '@/data/pokes'
import { semGolpeDeDano } from '@/data/activeAbilities'
import { rarityOf, molduraDaRaridade } from '@/data/rarity'
import { gen5SpriteUrl } from '@/data/gen5Sprites'
import { stoneName } from '@/data/stones'
import { canEvolve, evolutionStoneRequirement, opcoesDisponiveis } from '@/engine/systems/progressionSystem'
import { controller } from '@/engine/controller'
import { useAcaoPendente } from '@/hooks/useAcaoPendente'
import { useGameStateStore } from '@/stores/gameStateStore'
import { usePokeProfileStore } from '@/stores/pokeProfileStore'
import { EscolhaDeEvolucao } from '@/components/modals/EscolhaDeEvolucao'
import { PokeNameTag } from '@/components/shared/PokeNameTag'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { TypeChip } from '@/components/shared/TypeChip'
import { GameButton } from '@/components/game/controls'
import { ListaDeOvos } from '@/features/ovos/CartaoDoOvo'

export function EquipeEmPe({ motivoPreso }: { motivoPreso: string | null }) {
  const team = useGameStateStore((s) => s.team)
  const activeIndex = useGameStateStore((s) => s.activeIndex)
  const showProfile = usePokeProfileStore((s) => s.showProfile)
  const acao = useAcaoPendente()
  const [uid, setUid] = useState<string | null>(null)
  const [evoluindo, setEvoluindo] = useState(false)

  const validos = team.filter((p) => SPECIES[p.speciesId])
  const poke = validos.find((p) => p.uid === uid) ?? validos.find((p) => p.uid === team[activeIndex]?.uid) ?? validos[0]
  if (!poke) return null
  const species = SPECIES[poke.speciesId]
  const emCampo = team[activeIndex]?.uid === poke.uid
  const opcoes = canEvolve(poke, species) ? opcoesDisponiveis(poke, species) : []
  const pedra = opcoes.length === 1 ? evolutionStoneRequirement(species, opcoes[0]) : null
  const ocupado = acao.pendingKey != null
  const evoluir = (alvo?: string) => {
    setEvoluindo(false)
    void acao.run(`evo:${poke.uid}`, () => controller.evolvePoke(poke.uid, alvo))
  }

  return (
    <div data-encaixe="" className="equipe-em-pe">
      <div className="equipe-lista">
        <div role="group" aria-label="Integrantes da equipe" className="equipe-linhas">
          {validos.map((p) => {
            const s = SPECIES[p.speciesId]
            const pct = Math.max(0, Math.min(100, (p.hp / p.stats.hp) * 100))
            const escolhido = p.uid === poke.uid
            return (
              <button key={p.uid} type="button" className="equipe-linha" aria-label={`Selecionar ${s.name}`} aria-pressed={escolhido}
                onClick={() => (escolhido && uid ? showProfile(p, s, undefined, validos) : setUid(p.uid))}>
                <span {...molduraDaRaridade(p, 'var(--color-menu-card)')} className="moldura-raridade equipe-retrato [--mr-largura:3px]">
                  <span data-raridade={rarityOf(p).key} className="fundo-raridade">
                    <img src={gen5SpriteUrl(p.speciesId, p.isShiny)} alt="" onError={(e) => e.currentTarget.remove()} />
                  </span>
                </span>
                <span className="equipe-dados">
                  <span className="equipe-nome">
                    <PokeNameTag poke={p} species={s} />
                    <b>Lv{p.level}</b>
                  </span>
                  <span className="equipe-selos">
                    <TypeChip type={s.type} />{s.type2 && <TypeChip type={s.type2} />}
                    <StatusBadge status={p.status} dentroDeBotao />
                    {team[activeIndex]?.uid === p.uid && <span className="equipe-selo" data-campo="">Em campo</span>}
                    {canEvolve(p, s) && <span className="equipe-selo" data-evolui="">Pode evoluir</span>}
                    {semGolpeDeDano(p, s, false) && <span className="equipe-selo" data-alerta="">Sem golpe de dano</span>}
                  </span>
                  <span className="equipe-vida">
                    <span><i data-baixa={pct < 30 || undefined} style={{ width: `${pct}%` }} /></span>
                    <span>{Math.floor(p.hp)}/{p.stats.hp}</span>
                  </span>
                </span>
              </button>
            )
          })}
        </div>
        <ListaDeOvos onde="equipe" titulo="Ovos chocando" />
      </div>

      <div className="trilha-barra equipe-barra" role="group" aria-label={`Ações de ${species.name}`}>
        {semGolpeDeDano(poke, species, false) && (
          <p className="equipe-dica">Ensine um golpe de dano com um TM: sem ele, o POKE usa o que tem até acabar o PP e depois luta com Struggle, que machuca a si mesmo.</p>
        )}
        {motivoPreso && !emCampo && <p className="equipe-dica">{motivoPreso}</p>}
        {opcoes.length > 0 && (
          <GameButton variant="accent" className="equipe-evoluir" disabled={ocupado}
            onClick={() => (opcoes.length > 1 ? setEvoluindo(true) : evoluir())}>
            {opcoes.length > 1 ? 'Evoluir…' : pedra ? `Evoluir (${pedra.count}x ${stoneName(pedra.type)})` : 'Evoluir'}
          </GameButton>
        )}
        <div className="equipe-comandos">
          <button type="button" className="celular-comando" onClick={() => showProfile(poke, species, undefined, validos)}>
            <IdentificationCard aria-hidden /><span>Ver ficha</span>
          </button>
          <button type="button" className="celular-comando" onClick={() => showProfile(poke, species, 'golpes', validos)}>
            <Sword aria-hidden /><span>Golpes</span>
          </button>
          <button type="button" className="celular-comando" data-principal="" disabled={emCampo || ocupado || motivoPreso != null}
            onClick={() => void acao.run(`field:${poke.uid}`, () => controller.setActiveTeamIndex(team.indexOf(poke)))}>
            <FlagPennant aria-hidden weight="fill" /><span>{emCampo ? 'Em campo' : 'Pôr em campo'}</span>
          </button>
          <button type="button" className="celular-comando" disabled={team.length < 2 || ocupado}
            onClick={() => void acao.run(`rm:${poke.uid}`, () => controller.removeFromTeam(poke.uid))}>
            <UserMinus aria-hidden /><span>Retirar</span>
          </button>
        </div>
      </div>

      {evoluindo && opcoes.length > 1 && (
        <EscolhaDeEvolucao poke={poke} opcoes={opcoes} requisito={(o) => evolutionStoneRequirement(species, o)}
          onEscolher={evoluir} onCancelar={() => setEvoluindo(false)} />
      )}
    </div>
  )
}
