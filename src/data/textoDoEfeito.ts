// As frases de um efeito em combate: prazo e origem. O HUD (StatusEffectsBar) e a
// bolha do campo (InfoDoCampo) dizem a mesma coisa do mesmo jeito.
import { getAbility } from './abilities'
import type { EfeitoVisivel } from './efeitosVisiveis'
import type { FonteDeEstagio } from './statusEffects'
import { formatarPrazoEmSegundos } from './textoDeEstagioEPrazo'
import { nomeDaTrait } from './traits'

/** "Danca das Espadas (voce)" / "Rosnado (Rattata)" / "Intimidate (Gyarados)". */
export function descreverFonte(fonte: FonteDeEstagio): string {
  const nome = fonte.tipo === 'golpe'
    ? getAbility(fonte.id)?.name ?? fonte.id
    : nomeDaTrait(fonte.id) ?? fonte.id
  const quem = fonte.proprio ? 'você' : fonte.deQuem
  const marca = fonte.tipo === 'trait' ? ' · habilidade' : ''
  return `${nome} (${quem})${marca}`
}

/** Texto curto do prazo: `9s`, ou `até curar` quando nao passa sozinho. */
export function textoDoPrazo(badge: Pick<EfeitoVisivel, 'prazo' | 'categoria'>): string {
  if (badge.prazo == null && badge.categoria === 'campo') return 'sem prazo para acabar'
  return badge.prazo == null ? 'até curar ou fim da luta' : `acaba em ${formatarPrazoEmSegundos(badge.prazo)}`
}
