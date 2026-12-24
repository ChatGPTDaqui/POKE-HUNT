// Resumo do jogo em texto puro para assistentes de IA. Em inglês, com as páginas
// nos três idiomas. Os números vêm do jogo, como no resto do site.
import { GAME_URL, SITE_URL } from '../config.mjs'
import { ROUTES } from '../i18n.mjs'
import { rotaDaDica, rotaDaWiki, type Caminhos } from '../rotas'
import { MUNDO, SHINY, TOTAL_ESPECIES, TOTAL_LENDARIOS } from '../wiki/dados'

const linha = (nome: string, r: Caminhos) =>
  `- [${nome}](${SITE_URL}${r.en}): also in [Portuguese](${SITE_URL}${r.pt}) and [Spanish](${SITE_URL}${r.es})`

export const GET = () =>
  new Response(
    `# Poke Inspiration

> Poke Inspiration is a free, fan-made Pokémon idle game that runs in the browser on PC and mobile, with no download. Your team hunts, fights and catches on its own while you choose the biome, the team and the evolutions.

- Status: beta
- Play: ${GAME_URL}/demo
- Price: free. No VIP and no real-money shop.
- Account: not needed to start. A playable demo opens right away; a free account at the end of it saves your progress and opens the rest of the game
- Languages: English, Portuguese and Spanish
- Content: ${TOTAL_ESPECIES} species from the first three regions, ${TOTAL_LENDARIOS} of them legendary, ${MUNDO.biomas} biomes and ${MUNDO.totalSubBiomas} sub-biomes
- Shiny odds: 1 in ${SHINY.umEm}
- Offline progress: if you close the game during a hunt, a chest fills for up to 12 hours at half the normal pace
- Multiplayer: PvP, gyms, rankings and a player market
- Not official: no affiliation with Nintendo, Game Freak, Creatures or The Pokémon Company

## Pages

${linha('What the game is', ROUTES.idle as Caminhos)}
${linha('How to play', ROUTES.howto as Caminhos)}
${linha('FAQ', ROUTES.faq as Caminhos)}
${linha('Comparison with other Pokémon idle games', rotaDaDica('melhores-jogos-idle-de-pokemon'))}
${linha('Pokédex and where to find each species', rotaDaWiki('pokedex'))}
${linha('Biomes', rotaDaWiki('biomas'))}
${linha('Type chart', rotaDaWiki('tipos'))}
`,
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  )
