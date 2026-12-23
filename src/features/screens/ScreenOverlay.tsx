import { VitrineTrancada } from '@/features/primeirosPassos/VitrineTrancada'
import { usePassoQueTranca } from '@/features/primeirosPassos/useDesbloqueio'
// Hospeda a janela de menu aberta (uma por vez) dentro do GameWindow
// compartilhado.
//
// Duas coisas do vanilla que NAO precisam ser portadas:
//  - `_scrollPositions`: la o painel inteiro era destruido e recriado a cada
//    clique de filtro (`refresh()` = `overlayRoot.innerHTML = ''`), entao a
//    posicao do scroll tinha que ser salva/restaurada a mao. Aqui o painel e um
//    componente montado — ele so re-renderiza, o node de scroll continua o
//    mesmo, e a posicao se mantem sozinha.
//  - O padrao de "DOM incremental" pra nao quebrar clique: o reconciler do
//    React ja resolve isso.
import { useUiStore, type ScreenName } from '@/stores/uiStore'
import { useGameStateStore, MAX_TEAM_SIZE } from '@/stores/gameStateStore'
import { Painel } from '@/components/game/Painel'
import { EquipmentArt, RouteDecoration, type ArtKind } from '@/components/game/JourneyArtwork'
import { TeamMenu } from '@/features/team/TeamMenu'
import { BagMenu } from '@/features/bag/BagMenu'
import { ShopMenu } from '@/features/shop/ShopMenu'
import { HuntMenu } from '@/features/hunt/HuntMenu'
import { PokedexMenu } from '@/features/pokedex/PokedexMenu'
import { WikiMenu } from '@/features/wiki/WikiMenu'
import { SettingsScreen } from '@/features/settings/SettingsScreen'
import { PatchNotesScreen } from '@/features/settings/PatchNotesScreen'
import { BestiarioMenu } from '@/features/bestiario/BestiarioMenu'
import { ContratosMenu } from '@/features/contratos/ContratosMenu'
import { SocialMenu } from '@/features/social/SocialMenu'
import { CalculadoraMenu } from '@/features/calc/CalculadoraMenu'
import { MercadoMenu } from '@/features/mercado/MercadoMenu'
import { RankingMenu } from '@/features/ranking/RankingMenu'
import { TutoriaisMenu } from '@/features/tutorial/TutoriaisMenu'
import { EspecialidadesMenu } from '@/features/especialidades/EspecialidadesMenu'
import { TrocaMenu } from '@/features/troca/TrocaMenu'
import { PvpMenu } from '@/features/pvp/PvpMenu'
import { ConquistasMenu } from '@/features/conquistas/ConquistasMenu'
import { HerbalistaMenu } from '@/features/herbalista/HerbalistaMenu'
import { MissoesMenu } from '@/features/missoes/MissoesMenu'

const PANELS: Record<ScreenName, () => React.ReactElement | null> = {
  equipe: TeamMenu,
  mochila: BagMenu,
  loja: ShopMenu,
  hunts: HuntMenu,
  pokedex: PokedexMenu,
  wiki: WikiMenu,
  config: SettingsScreen,
  bestiario: BestiarioMenu,
  tasks: ContratosMenu,
  social: SocialMenu,
  calc: CalculadoraMenu,
  mercado: MercadoMenu,
  ranking: RankingMenu,
  tutoriais: TutoriaisMenu,
  especialidades: EspecialidadesMenu,
  troca: TrocaMenu,
  pvp: PvpMenu,
  conquistas: ConquistasMenu,
  missoes: MissoesMenu,
  patch: PatchNotesScreen,
  herbalista: HerbalistaMenu,
}

const TITLES: Record<ScreenName, string> = {
  equipe: 'Equipe',
  mochila: 'Mochila',
  loja: 'Loja',
  hunts: 'Hunt',
  pokedex: 'Pokédex',
  wiki: 'Wiki',
  config: 'Configurações',
  bestiario: 'Bestiário',
  tasks: 'Contratos',
  social: 'Social',
  calc: 'Calculadora de Força',
  mercado: 'Mercado',
  ranking: 'Ranking',
  tutoriais: 'Repetir Tutoriais',
  especialidades: 'Especialidades',
  troca: 'Troca',
  pvp: 'PvP',
  conquistas: 'Conquistas',
  missoes: 'Missões',
  patch: 'Patch notes',
  herbalista: 'Herbalista',
}

// Largura padrao por tela, em `em`. Nao e capricho: a aba Itens da Loja tem
// duas colunas com icone + nome + preco + quantidade + botao cada uma, e nos
// 36em do painel comum as colunas ficam apertadas em QUALQUER viewport (era o
// item 2 da auditoria). Bestiario tem grade + painel de detalhe lado a lado.
const DEFAULT_WIDTH = 36
const ART: Partial<Record<ScreenName, ArtKind>> = {
  equipe: 'team', mochila: 'bag', loja: 'shop', hunts: 'map', pokedex: 'dex', bestiario: 'dex',
  especialidades: 'dex', tasks: 'guide', wiki: 'guide', tutoriais: 'guide', calc: 'guide',
  social: 'guide', troca: 'team', mercado: 'market', ranking: 'team', pvp: 'team', config: 'guide', conquistas: 'guide', missoes: 'guide', patch: 'guide',
}
const WIDTHS: Partial<Record<ScreenName, number>> = {
  mochila: 48,
  equipe: 50,
  pokedex: 56,
  pvp: 48,
  loja: 52,
  // Vitrine em grade (3 a 4 cartões por linha) e a página do item/grupo com o
  // livro de ofertas em duas colunas, como a Loja.
  mercado: 52,
  bestiario: 56,
  calc: 46,
  social: 48,
  // Linha de ranking: posicao + icone + nome + treinador + nivel + valor. Em
  // 36em o nome do POKE e o do treinador brigam pelo mesmo espaco truncado.
  ranking: 46,
  // Grade de 18 tipos + painel de detalhe lado a lado, mesmo raciocinio do Bestiario.
  especialidades: 56,
  conquistas: 44,
  // Abriga Especialidades e Bestiario (grade + detalhe), os mais largos das abas.
  missoes: 56,
}

export function ScreenOverlay() {
  const currentScreen = useUiStore((s) => s.currentScreen)
  const closeScreen = useUiStore((s) => s.closeScreen)
  // Ovo na equipe ocupa vaga (20/10/2026).
  const trancaDaTela = usePassoQueTranca(currentScreen)
  const teamSize = useGameStateStore((s) => s.team.length + s.ovos.filter((ovo) => ovo.naEquipe).length)

  if (!currentScreen) return null
  const Panel = PANELS[currentScreen]
  // A contagem da equipe entra no titulo (e nao no corpo) porque e a informacao
  // que decide se ainda cabe alguem — vale estar visivel mesmo com a lista
  // rolada pra baixo, e a barra de titulo e a unica faixa que nao rola.
  const title = currentScreen === 'equipe'
    ? `Equipe (${teamSize}/${MAX_TEAM_SIZE})`
    : TITLES[currentScreen]

  return (
    // A largura em `em` so existe do lado da JANELA: num sheet ela nao
    // significa nada (ele ocupa a tela), e era ela que fazia a Loja (52em)
    // nascer colada nas duas bordas do celular.
    <Painel
      appearance="journey"
      snap="conteudo"
      winKey="panel"
      widthEm={WIDTHS[currentScreen] ?? DEFAULT_WIDTH}
      zIndex={31}
      backdropZIndex={30}
      onClose={closeScreen}
      title={<span className="journey-title"><RouteDecoration /><EquipmentArt kind={ART[currentScreen] ?? 'guide'} /><span>{title}</span></span>}
    >
      {trancaDaTela ? <VitrineTrancada passoId={trancaDaTela}><Panel /></VitrineTrancada> : <Panel />}
    </Painel>
  )
}
