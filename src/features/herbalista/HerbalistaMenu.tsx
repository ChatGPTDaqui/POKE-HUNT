// Melissa, a herbalista do Hospital (23/12/2026): recebe 1 Menta da Natureza e
// ouro e sorteia outra Natureza para o POKE escolhido. O servidor sorteia, cobra
// e grava de uma vez; aqui so aparece o antes e o depois.
import { useState } from 'react'
import { SPECIES, type PokeInstance } from '@/data/pokes'
import { descricaoDaNatureza, type NatureKey } from '@/data/natures'
import { CHANCE_DA_MENTA, custoDaTrocaDeNatureza, MENTA_DA_NATUREZA, MULTIPLICADOR_DO_PROTETOR_NA_MENTA } from '@/data/mentaDaNatureza'
import { CENA_HOSPITAL } from '@/data/hospital'
import { STAT_LABEL } from '@/data/statLabels'
import { itemIconUrl } from '@/data/sprites'
import { pedirAcao } from '@/data/remote/autoridade'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useAcaoPendente } from '@/hooks/useAcaoPendente'
import { useMochila } from '@/features/bag/useMochila'
import { GameButton, GameCard, GameSelect } from '@/components/game/controls'
import './herbalista.css'

const fmt = new Intl.NumberFormat('pt-BR')
const nomeDe = (p: PokeInstance) => SPECIES[p.speciesId]?.name ?? p.speciesId
const rotulo = (p: PokeInstance) => `${nomeDe(p)} · Nv. ${p.level}`
const natureza = (n: NatureKey | null | undefined) => descricaoDaNatureza(n, (s) => STAT_LABEL[s])

export function HerbalistaMenu() {
  const { carregada } = useMochila()
  const team = useGameStateStore((s) => s.team)
  const bag = useGameStateStore((s) => s.bagPokes)
  const ouro = useGameStateStore((s) => s.wallet.gold)
  const mentas = useGameStateStore((s) => s.items[MENTA_DA_NATUREZA] ?? 0)
  const trancada = useGameStateStore((s) => Boolean(s.lockedItems[MENTA_DA_NATUREZA]))
  const [uid, setUid] = useState('')
  const [troca, setTroca] = useState<{ uid: string; antes: NatureKey | undefined } | null>(null)
  const acao = useAcaoPendente()

  const poke = [...team, ...bag].find((p) => p.uid === uid)
  const custo = poke ? custoDaTrocaDeNatureza(poke.level) : 0
  const motivo = mentas < 1 ? 'Você não tem Menta da Natureza.'
    : trancada ? 'Destranque a Menta na Mochila para usar.'
      : !poke ? 'Escolha um POKE.'
        : ouro < custo ? 'Ouro insuficiente.' : null

  const trocar = async () => {
    if (!poke) return
    const antes = poke.nature
    if (await pedirAcao({ tipo: 'trocarNatureza', pokeUid: poke.uid, natureza: antes, custo }, () => false)) setTroca({ uid: poke.uid, antes })
  }
  const trocado = troca && poke?.uid === troca.uid ? troca : null

  return (
    <div className="flex flex-col gap-[.6em] text-menu-ink">
      <GameCard className="herbalista-fala">
        <span className="herbalista-retrato" style={{ backgroundImage: `url(${CENA_HOSPITAL.herbalista.imagem})` }} aria-hidden />
        <div>
          <b>Melissa</b>
          <p>{trocado
            ? 'Prontinho! Sinta só o perfume. Gostou do novo jeito dele?'
            : 'Oi! Com uma Menta da Natureza eu preparo um chá que muda o jeito de ser do seu POKE.'}</p>
        </div>
      </GameCard>

      <div className="herbalista-menta">
        <img src={itemIconUrl(MENTA_DA_NATUREZA) ?? ''} alt="" draggable={false} />
        <span><b>Menta da Natureza</b><br /><small>{`Você tem ${mentas}`}</small></span>
      </div>

      <label className="flex flex-col gap-[.2em] text-[.8em] text-menu-ink">
        Qual POKE vai tomar o chá?
        <GameSelect aria-label="POKE que vai trocar de Natureza" value={poke ? uid : ''} onChange={(e) => setUid(e.target.value)}>
          <option value="">{carregada ? 'Escolha um POKE' : 'Carregando…'}</option>
          {team.length > 0 && <optgroup label="Equipe">{team.map((p) => <option key={p.uid} value={p.uid}>{rotulo(p)}</option>)}</optgroup>}
          {bag.length > 0 && <optgroup label="Mochila">{bag.map((p) => <option key={p.uid} value={p.uid}>{rotulo(p)}</option>)}</optgroup>}
        </GameSelect>
      </label>

      {poke && (
        <GameCard className="herbalista-natureza" aria-live="polite">
          {trocado && <span><small>Antes</small><s>{natureza(trocado.antes)}</s></span>}
          <span data-nova={trocado ? '' : undefined}><small>{trocado ? 'Agora' : 'Natureza atual'}</small><b>{natureza(poke.nature)}</b></span>
        </GameCard>
      )}

      <GameButton block variant="primary" disabled={motivo != null || acao.pendingKey != null}
        carregando={acao.isPending('trocar')} onClick={() => void acao.run('trocar', trocar)}>
        Sortear outra Natureza {poke && <span className="text-gold">{fmt.format(custo)}</span>}
      </GameButton>
      {motivo && <span className="text-[.75em] text-menu-muted">{motivo}</span>}
      <p className="text-[.75em] text-menu-muted">
        Gasta 1 Menta e ouro. A Natureza nova é sempre diferente da atual, e a antiga não volta. O preço cresce com o nível do POKE.
      </p>
      <p className="text-[.75em] text-menu-muted">
        {`A Menta cai de qualquer POKE derrotado, 1 vez a cada ${fmt.format(1 / CHANCE_DA_MENTA)} em média. Guardian e Lord têm ${MULTIPLICADOR_DO_PROTETOR_NA_MENTA} vezes mais chance.`}
      </p>
    </div>
  )
}
