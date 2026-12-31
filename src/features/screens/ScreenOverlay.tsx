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
import { useEffect } from 'react'
import { useDeviceMode, useUiStore, type ScreenName } from '@/stores/uiStore'
import { useGameStateStore, MAX_TEAM_SIZE } from '@/stores/gameStateStore'
import { Painel } from '@/components/game/Painel'
import { GameButton } from '@/components/game/controls'
import { baixarTelasAoFundo, useTela } from './telas'
import { EquipmentArt, RouteDecoration, type ArtKind } from '@/components/game/JourneyArtwork'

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
  profissoes: 'Profissões',
  herbalista: 'Herbalista',
}

// Em pé o título divide a linha com a vida do POKE; é o mesmo nome do botão no Mais.
const TITULOS_EM_PE: Partial<Record<ScreenName, string>> = { calc: 'Calculadora', tutoriais: 'Tutoriais', config: 'Ajustes' }

// Largura padrao por tela, em `em`. Nao e capricho: a aba Itens da Loja tem
// duas colunas com icone + nome + preco + quantidade + botao cada uma, e nos
// 36em do painel comum as colunas ficam apertadas em QUALQUER viewport (era o
// item 2 da auditoria). Bestiario tem grade + painel de detalhe lado a lado.
const DEFAULT_WIDTH = 36
const ART: Partial<Record<ScreenName, ArtKind>> = {
  equipe: 'team', mochila: 'bag', loja: 'shop', hunts: 'map', pokedex: 'dex', bestiario: 'dex',
  especialidades: 'dex', profissoes: 'guide', tasks: 'guide', wiki: 'guide', tutoriais: 'guide', calc: 'guide',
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
  // Dois lados frente a frente, com a mochila embaixo.
  troca: 50,
  bestiario: 56,
  calc: 46,
  social: 48,
  // Linha de ranking: posicao + icone + nome + treinador + nivel + valor. Em
  // 36em o nome do POKE e o do treinador brigam pelo mesmo espaco truncado.
  ranking: 46,
  // Grade de 18 tipos + painel de detalhe lado a lado, mesmo raciocinio do Bestiario.
  especialidades: 56,
  profissoes: 54,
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

  const emPe = useDeviceMode().mode === 'compacto'
  const { Tela, falhou, tentarDeNovo } = useTela(currentScreen)
  useEffect(baixarTelasAoFundo, [])

  if (!currentScreen) return null
  const conteudo = Tela ? <Tela /> : falhou
    ? (
      <div className="flex flex-col items-center gap-[.6em] p-[1.5em] text-center text-menu-muted">
        <p>Não foi possível abrir esta tela. Confira sua conexão.</p>
        <GameButton onClick={tentarDeNovo}>Tentar de novo</GameButton>
      </div>
    )
    : <p role="status" className="p-[1.5em] text-center text-menu-muted">Carregando...</p>
  // A contagem da equipe entra no titulo (e nao no corpo) porque e a informacao
  // que decide se ainda cabe alguem — vale estar visivel mesmo com a lista
  // rolada pra baixo, e a barra de titulo e a unica faixa que nao rola.
  const title = currentScreen === 'equipe'
    ? `Equipe (${teamSize}/${MAX_TEAM_SIZE})`
    : (emPe && TITULOS_EM_PE[currentScreen]) || TITLES[currentScreen]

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
      {trancaDaTela ? <VitrineTrancada passoId={trancaDaTela}>{conteudo}</VitrineTrancada> : conteudo}
    </Painel>
  )
}
