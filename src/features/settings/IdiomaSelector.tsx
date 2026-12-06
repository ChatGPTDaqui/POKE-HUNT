import { GameCard, SegmentedTabs } from '@/components/game/controls'
import { escolherIdioma, IDIOMAS, useIdioma } from '@/features/auth/idioma'

// Mesmo idioma das telas de entrada (salvo neste aparelho). Os nomes dos
// idiomas ficam sempre na própria língua, fora da tradução (translate="no").
const OPCOES = IDIOMAS.map((i) => ({ value: i.id, label: i.nome }))

export function IdiomaSelector() {
  const idioma = useIdioma()
  return <GameCard className="flex flex-col gap-[.4em] p-[.6em]">
    <div className="font-medium" id="idioma-label" translate="no">Idioma · Language</div>
    <div role="group" aria-labelledby="idioma-label" translate="no">
      <SegmentedTabs className="grid w-full grid-cols-3" value={idioma} onChange={escolherIdioma} options={OPCOES} />
    </div>
    <div className="text-[.8em] text-menu-muted">Traduz menus, HUD e textos do jogo. Salvo neste aparelho.</div>
  </GameCard>
}
