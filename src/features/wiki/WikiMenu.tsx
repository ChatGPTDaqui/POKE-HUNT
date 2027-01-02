// Port de js/ui/panels/WikiMenu.js — guia de referencia in-game, texto
// autoral + pequenas ferramentas interativas sobre dado real do jogo
// (TYPE_CHART, RARITIES). Nenhum estado do jogador e lido aqui.
import { telasQueOCapituloAbre } from '@/data/desbloqueios'
import { CAPITULOS, PRIMEIROS_PASSOS } from '@/data/primeirosPassos'
import { MenusQueAbre } from '@/features/primeirosPassos/CapitulosDaJornada'
import { CHANCE_DA_MENTA, OURO_MINIMO_NA_TROCA, OURO_POR_NIVEL_NA_TROCA } from '@/data/mentaDaNatureza'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Backpack, BookOpen, Books, Drop, FirstAid, Fire, Gear, Lightning, MapTrifold, Moon,
  Newspaper, Question, Robot, Scales, Snowflake, Storefront, UsersThree, Flag, type Icon,
} from '@phosphor-icons/react'
import { TYPE_CHART, getEffectiveness } from '@/data/generated/typeChart.generated'
import { colorForType, TYPE_COLORS } from '@/data/typeColors'
import { fatorDePasso } from '@/engine/systems/passoDoPoke'
import { RARITIES, RARITY_ORDER, textoDaCor } from '@/data/rarity'
import type { ElementType, StatusCondition } from '@/data/generated/types'
import { GameInput, GameSelect, SegmentedTabs } from '@/components/game/controls'
import { TypeChip as SharedTypeChip } from '@/components/shared/TypeChip'
import {
  STATUS_NAO_VOLATEIS, STATUS_VOLATEIS, TURNOS_DE_IMUNIDADE_APOS_CURA,
  regraDoStatus, nomeDoStatus, poderDoAutoDano,
  DURACAO_DE_ESTAGIO_SEGUNDOS, DURACAO_DO_BUFF_PROPRIO_SEGUNDOS, GOLPES_DO_BUFF_DE_ATAQUE,
} from '@/data/statusEffects'
import { TURNO_SEGUNDOS, getAbility } from '@/data/abilities'
import { formatarPrazoEmTurnos, TEXTO_DE_RITMO_CONTINUO } from '@/data/textoDeEstagioEPrazo'
import { ITEMS, type GeneratedItem } from '@/data/items'
import { STATUS_RULES } from '@/data/generated/status.generated'
import { createFormulaEngine } from '@/core/formulaEngine'
import { FORMULAS } from '@/data/generated/formulas.generated'
import { MAX_ACTIVE_ABILITIES } from '@/data/activeAbilities'
import { TYPED_AOE_LEVEL } from '@/data/typedAoeMoves'
import { LEGENDARY_SPECIES_IDS } from '@/data/legendaries'
import { BIOMAS } from '@/data/biomas'
import { LURE_QUANTIDADE_MAX, MAX_TEAM_SIZE } from '@/stores/gameStateDefaults'
import { CHANCE_DE_TRAIT_OCULTA, nomeDaTrait } from '@/data/traits'
import { DESCRICAO_DA_TRAIT, descricaoDaTrait, motivoSemEfeito, traitEstaAtiva } from '@/data/traitInfo'
import { SHINY_CHANCE_BASE, SHINY_STAT_MULTIPLIER, SPECIES } from '@/data/pokes'
import { especieCombina, palavrasDaBusca, semAcento } from '@/data/buscaDeEspecies'
import { WikiCard } from './WikiCard'
import { MundoTab } from './abaMundo'
import { BiomasTab } from './abaBiomas'
import { ProgressoTab } from './abaProgresso'
import { JogadoresTab } from './abaJogadores'

const CHANCE_DE_SHINY = Math.round(1 / SHINY_CHANCE_BASE)

const ALL_TYPES = Object.keys(TYPE_COLORS) as ElementType[]

// A Wiki mostra o nome COMPLETO do tipo (e um guia de referencia, nao uma
// lista densa) — no resto do jogo o chip usa a abreviacao de 3 letras.
function TypeChip({ type }: { type: ElementType }) {
  return <SharedTypeChip type={type} full />
}

// Uma linha da lista "Navegando pelos menus": o MESMO icone do botao real
// (@phosphor-icons/react, a biblioteca de icones do projeto) em vez de um emoji
// aproximado do sistema operacional.
function LinhaDeMenu({ Icon, nome, children }: { Icon: Icon; nome: string; children: ReactNode }) {
  return (
    <li className="flex items-start gap-[.5em]">
      <Icon className="mt-[.15em] shrink-0 text-[1.2em] text-menu-ink" />
      <span>
        <b>{nome}</b> — {children}
      </span>
    </li>
  )
}

function ChipList({ types }: { types: ElementType[] }) {
  if (types.length === 0) return <span className="text-[.8em] text-menu-muted">Nenhum</span>
  return (
    <div className="flex flex-wrap gap-1">
      {types.map((t) => (
        <TypeChip key={t} type={t} />
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// A ABA DE ABERTURA, REESCRITA EM 04/09 (PH-507)
// ---------------------------------------------------------------------------
// A versao anterior tinha TRES afirmacoes falsas, e as tres foram conferidas
// contra o codigo antes de sair:
//
//  1. "Deixe auto-pot, auto-catch e auto-revive ligados (vem ativados por
//     padrao)". `stores/gameStateDefaults.ts` diz `autoPot: true`,
//     `autoCatch: false`, `autoRevive: false`. Dois dos tres nascem
//     DESLIGADOS, e o proprio tutorial do jogo dizia o contrario da Wiki — o
//     jogador lia os dois e nao sabia em qual acreditar.
//
//  2. "O Novo Continente (Kanto) e liberado depois de derrotar o Campeao
//     Lance". A separacao por regiao acabou; o mundo e 12 biomas, e o gate do
//     Lance virou `progressoDeBioma.ts#bloqueioDoLance` (estagio 5 nos 12
//     biomas), que e um pre-requisito PARA enfrenta-lo, e nao um premio dele.
//
//  3. "Cada hunt tem uma faixa de nivel recomendada". As faixas de 30 niveis
//     morreram na PH-425; a regua e 10 estagios de 10 niveis por bioma.
//
// O CONTEUDO DE MUNDO SAIU DAQUI e virou a aba `MundoTab`, que e onde
// progressao mora agora. Esta aba responde uma pergunta so: "acabei de entrar,
// o que eu faco?".
function ComecandoTab() {
  return (
    <div className="space-y-2">
      <WikiCard title="Bem-vindo ao Poke Inspiration">
        Este é um jogo <b>idle</b>: seu POKE em campo anda e luta sozinho contra os selvagens, e você nunca
        aperta um botão de ataque. Seu trabalho é decidir <b>onde caçar</b>, cuidar do time e gerenciar o que
        você ganha — itens, ouro e capturas.
        <br />
        <br />
        Isto é um guia de referência: use as abas acima pra achar o sistema que te interessa. Se você só quer
        começar a jogar, os três cartões seguintes bastam.
      </WikiCard>

      <WikiCard title="1. Seu inicial, e a primeira caçada">
        Na primeira vez que você abre o jogo, o Professor Carvalho recebe você em uma demo, sem cadastro, e deixa
        escolher um dos 3 iniciais clássicos (Charmander, Squirtle ou Bulbasaur). No fim dela, você cria a conta e
        leva o progresso.
        <br />
        <br />
        A primeira caçada é na <b>Rota 46 (Inicial)</b>, a única feita pro começo: seu inicial já chega no nível 5, e só aparecem POKEs de nível 1 a 3, então não existe risco de cruzar com algo
        forte logo de cara. Os biomas vêm depois, quando seu POKE tiver nível pra eles.
      </WikiCard>

      <WikiCard title="2. Como funciona o combate automático">
        Ao entrar numa caçada, seu POKE começa a andar pelo mapa procurando o selvagem vivo mais próximo. Ao
        chegar perto ele engaja e escolhe os golpes sozinho: entre os que estão fora de recarga, o de maior
        dano estimado contra aquele alvo — com preferência por golpe em área sempre que ele acertaria 2 ou mais
        inimigos ao mesmo tempo. Se preferir uma ordem sua, ligue a <b>Rotação de golpes</b> em Automações.
        Derrotado o inimigo, ele escolhe outro imediatamente. Seu POKE nunca fica parado esperando ordem.
        <br />
        <br />
        Se houver um <b>shiny</b> vivo na caçada, ele passa a ser o alvo prioritário automaticamente.
        <br />
        <br />
        Você pode <b>desligar</b> um golpe específico da rotação: no celular, toque no ícone dele e use o botão
        no fim da ficha; no computador, duplo clique no ícone na barra de habilidades. É útil pra impedir que a
        IA gaste um golpe fraco quando um mais forte está quase pronto.
      </WikiCard>

      <WikiCard title="3. As automações">
        <b>Auto-Pot</b> (usar poção) e <b>Auto-Status</b> (curar status) nascem <b>LIGADOS</b>.{' '}
        <b>Auto-Catch</b> (jogar bola) e <b>Auto-Revive</b> nascem <b>DESLIGADOS</b>, porque gastam item a cada uso.{' '}
        Ao escolher seu inicial, o jogo liga a captura para você não perder nenhum POKE da primeira caçada.
        <br />
        <br />
        Tudo isso vive no botão de <b>robô</b>, na barra de ação ao lado dos golpes, onde você também escolhe
        qual item cada automação deve gastar. Sem a captura automática nenhum POKE é capturado, porque não existe
        botão manual de jogar bola.
        <ul className="mt-[.5em] flex flex-col gap-[.3em] pl-[1.1em]" style={{ listStyleType: 'disc' }}>
          <li>
            <b>Auto-venda</b> — vende na hora as capturas das raridades que você marcar, e nunca vende shiny.
          </li>
          <li>
            <b>Rotação de golpes</b> — o POKE segue a sua ordem de golpes em vez de escolher o mais forte.
          </li>
          <li>
            <b>Tática</b> — o POKE ataca com o golpe mais forte, mas também usa e renova buffs, debuffs e status quando compensa. Também fica ao lado dos golpes. No ginásio e no PvP, escolha a Tática por POKE ao montar a equipe.
          </li>
          <li>
            <b>Lure</b> — {`reúne até ${LURE_QUANTIDADE_MAX} selvagens antes de começar a bater. Rende mais com golpe em área, mas o POKE apanha enquanto reúne.`}
          </li>
          <li>
            <b>Avançar de estágio ao concluir</b> e <b>Recuar se perder</b> — ficam na trilha do bioma, na tela Hunt.
            O segundo volta um estágio quando seu POKE é derrotado 3 vezes em 15 segundos.
          </li>
        </ul>
      </WikiCard>

      <WikiCard title="4. Navegando pelos menus">
        A barra de baixo tem <b>Equipe</b>, <b>Mochila</b>, <b>Hunt</b> (o botão do meio), <b>Loja</b> e{' '}
        <b>Mais</b>. No computador, Hospital, Pokédex, Social e Mercado também ficam na barra, e os atalhos de Missões,
        Contratos, Especialidades, Calculadora e PvP ficam no canto direito. No celular em pé, Hospital, Missões e chat
        são botões sobre o campo, e todo o resto fica dentro do Mais. Os ícones abaixo são os MESMOS que aparecem no jogo.
        <ul className="mt-[.5em] flex flex-col gap-[.4em]">
          <LinhaDeMenu Icon={UsersThree} nome="Equipe">
            seus até {MAX_TEAM_SIZE} POKEs ativos, trocar quem está em campo, evoluir, ver atributos
            completos.
          </LinhaDeMenu>
          <LinhaDeMenu Icon={Backpack} nome="Mochila">
            POKEs capturados extras, ovos e todos os seus itens: bolas, poções, revives, Pedras, TMs e itens seguráveis.
          </LinhaDeMenu>
          <LinhaDeMenu Icon={MapTrifold} nome="Hunt">
            escolher onde caçar, no mapa do mundo ou em lista: a Rota 46, os {BIOMAS.length} biomas, o Treinamento e os
            ginásios.
          </LinhaDeMenu>
          <LinhaDeMenu Icon={Storefront} nome="Loja">
            comprar itens e vender POKEs e itens por ouro.
          </LinhaDeMenu>
          <LinhaDeMenu Icon={BookOpen} nome="Pokédex">
            registro de toda espécie do jogo, mesmo as que você nunca capturou, com fraquezas,
            resistências e onde encontrar cada uma.
          </LinhaDeMenu>
          <LinhaDeMenu Icon={Scales} nome="Mercado">
            comprar e vender com outros jogadores: itens por livro de ofertas, POKEs por anúncio ou leilão.
          </LinhaDeMenu>
          <LinhaDeMenu Icon={Flag} nome="Missões">
            uma janela com abas: <b>Diário</b> (login e metas do dia), <b>Objetivos</b> (a Jornada do Novato e a
            Rota do Treinador, com o que alcançar no início, meio e fim do jogo), <b>Conquistas</b> e{' '}
            <b>Bestiário</b>. O número no atalho soma o que está pronto para
            coletar.
          </LinhaDeMenu>
          <LinhaDeMenu Icon={Books} nome="Wiki">
            este guia que você está lendo agora.
          </LinhaDeMenu>
          <LinhaDeMenu Icon={FirstAid} nome="Hospital">
            clique na enfermeira em campo pra curar seu time por completo, de graça.
          </LinhaDeMenu>
          <LinhaDeMenu Icon={Robot} nome="Automações">
            o botão de robô na barra de ação, ao lado dos golpes — liga e desliga auto-pot, auto-status,
            auto-catch, auto-revive e auto-venda, e configura qual item cada uma deve usar.
          </LinhaDeMenu>
          <LinhaDeMenu Icon={Gear} nome="Ajustes">
            idioma (português, inglês ou espanhol), tema e tamanho da interface. A engrenagem do menu do treinador
            abre a mesma tela.
          </LinhaDeMenu>
          <LinhaDeMenu Icon={Newspaper} nome="Patch notes">
            o que mudou em cada versão do jogo, dentro do Mais.
          </LinhaDeMenu>
        </ul>
        <div className="mt-[.5em]">
          {'Toda tela abre desde o começo, mas algumas só podem ser usadas depois de um objetivo da Jornada do Novato. A própria tela diz qual objetivo falta.'}
        </div>
      </WikiCard>

      <WikiCard title="A Jornada do Novato">
        {`São ${CAPITULOS.length} capítulos e ${PRIMEIROS_PASSOS.length} objetivos, cada um com um prêmio. Você pode coletar qualquer objetivo cumprido, em qualquer ordem, na faixa acima dos botões ou em Missões › Objetivos.`}
        <ul className="mt-[.5em] flex flex-col gap-[.3em] pl-[1.1em]" style={{ listStyleType: 'disc' }}>
          {CAPITULOS.map((c) => (
            <li key={c.numero}>
              <b>{`Capítulo ${c.numero}`}</b>{' · '}<span>{c.titulo}</span>
              <MenusQueAbre telas={telasQueOCapituloAbre(c.numero)} className="text-[.9em]" />
            </li>
          ))}
        </ul>
      </WikiCard>

      <WikiCard title="5. Ajustando o que você vê">
        A câmera começa afastada, para mostrar mais mapa ao redor do seu POKE. Dentro de uma caçada, as lupas <b>+</b> e <b>−</b> à esquerda
        da barra de golpes ajustam o zoom livremente, e no computador o <b>Ctrl + roda do mouse</b> faz o
        mesmo. No celular, aproxime ou afaste dois dedos sobre o campo.
      </WikiCard>

      <WikiCard title="6. Onde continuar">
        Cada aba desta Wiki é um bloco de assunto:
        <ul className="mt-[.4em] flex flex-col gap-[.3em] pl-[1.1em]" style={{ listStyleType: 'disc' }}>
          <li>
            <b>Mundo</b> — os biomas, os estágios, as salas, os chefes de sala, o clima, o Campeão Lance e o
            Modo Pesadelo. <b>Comece por aqui</b> se você não sabe pra onde ir.
          </li>
          <li><b>Combate</b> — tipos, status, como o dano é calculado, natureza e habilidade.</li>
          <li><b>Progresso</b> — captura, raridade, evolução, Especialidades, missões, farm offline e economia.</li>
          <li><b>Jogadores</b> — PvP, ginásios, Mercado, Troca, Social, chat e Ranking.</li>
        </ul>
      </WikiCard>
    </div>
  )
}

// Tabela de referencia 17x17 — linhas sao o tipo do golpe ATACANTE, colunas
// o tipo do POKE DEFENSOR, direto do mesmo TYPE_CHART usado no combate real
// (sem matematica de tipo duplo aqui — isso e o que a ferramenta interativa
// acima ja cobre; esta e a tabela-fonte crua de tipo unico).
function TypeMatrix() {
  return (
    <div className="overflow-x-auto">
      <table className="border-collapse text-[.7em]">
        <thead>
          <tr>
            <th className="border bg-muted px-1 py-0.5 text-left whitespace-nowrap">Atk \ Def</th>
            {ALL_TYPES.map((t) => (
              <th key={t} className="border px-1 py-0.5 text-white" style={{ background: colorForType(t) }}>
                {t.slice(0, 3)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ALL_TYPES.map((atk) => (
            <tr key={atk}>
              <th className="border px-1 py-0.5 text-white" style={{ background: colorForType(atk) }}>
                {atk.slice(0, 3)}
              </th>
              {ALL_TYPES.map((def) => {
                const m = TYPE_CHART[atk][def]
                const cls =
                  m === 2 ? 'bg-emerald-500/25 font-semibold'
                    : m === 0.5 ? 'bg-amber-500/20'
                      : m === 0 ? 'bg-destructive/25 font-semibold'
                        : 'text-menu-muted'
                return (
                  <td key={def} className={`border px-1 py-0.5 text-center ${cls}`}>
                    {m === 1 ? '·' : m}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function TiposTab() {
  const [selected, setSelected] = useState<ElementType>('FIRE')

  const atkRow = TYPE_CHART[selected] || {}
  const strongAtk: ElementType[] = []
  const weakAtk: ElementType[] = []
  const noEffAtk: ElementType[] = []
  for (const t of ALL_TYPES) {
    const m = atkRow[t]
    if (m === 2) strongAtk.push(t)
    else if (m === 0.5) weakAtk.push(t)
    else if (m === 0) noEffAtk.push(t)
  }

  const weaknesses: ElementType[] = []
  const resistances: ElementType[] = []
  const immunities: ElementType[] = []
  for (const t of ALL_TYPES) {
    const m = getEffectiveness(t, selected, null)
    if (m === 2) weaknesses.push(t)
    else if (m === 0.5) resistances.push(t)
    else if (m === 0) immunities.push(t)
  }

  return (
    <div className="space-y-2">
      <div className="rounded-lg border bg-menu-card p-3">
        <div className="mb-1.5 text-[.9em] font-medium">Como funciona a efetividade de tipos</div>
        <div className="text-[.8em] leading-relaxed text-menu-muted">
          Todo golpe tem um tipo elemental. Quando ele acerta um POKE, o dano é multiplicado de acordo com o
          tipo do defensor: <b>2x</b> (super eficaz), <b>0.5x</b> (pouco eficaz/resistido) ou <b>0x</b> (sem
          efeito/imune) — sem multiplicador nenhum, o golpe causa dano normal (1x). POKEs com <b>dois tipos</b>{' '}
          multiplicam os dois efeitos juntos (ex.: um golpe de Água contra um POKE Terra+Pedra seria 2x * 2x =
          4x de dano).
        </div>
        <GameSelect
          value={selected}
          onChange={(e) => setSelected(e.target.value as ElementType)}
          className="mt-[.45em] w-[11em]"
        >
          {ALL_TYPES.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </GameSelect>
      </div>

      <div className="rounded-lg border bg-menu-card p-3">
        <div className="mb-1.5 flex items-center gap-1.5 text-[.9em] font-medium">
          Atacando com golpes de <TypeChip type={selected} />
        </div>
        <div className="space-y-1.5">
          <div className="text-[.8em] text-menu-muted">Super eficaz (2x) contra:</div>
          <ChipList types={strongAtk} />
          <div className="text-[.8em] text-menu-muted">Pouco eficaz (0.5x) contra:</div>
          <ChipList types={weakAtk} />
          <div className="text-[.8em] text-menu-muted">Sem efeito (0x) contra:</div>
          <ChipList types={noEffAtk} />
        </div>
      </div>

      <div className="rounded-lg border bg-menu-card p-3">
        <div className="mb-1.5 flex items-center gap-1.5 text-[.9em] font-medium">
          Defendendo como um POKE de <TypeChip type={selected} />
        </div>
        <div className="space-y-1.5">
          <div className="text-[.8em] text-menu-muted">Fraqueza — recebe 2x de:</div>
          <ChipList types={weaknesses} />
          <div className="text-[.8em] text-menu-muted">Resistência — recebe 0.5x de:</div>
          <ChipList types={resistances} />
          <div className="text-[.8em] text-menu-muted">Imunidade — recebe 0x de:</div>
          <ChipList types={immunities} />
        </div>
      </div>

      <div className="rounded-lg border bg-menu-card p-3">
        <div className="mb-1.5 text-[.9em] font-medium">
          Tabela completa (linhas = golpe atacante, colunas = POKE defensor)
        </div>
        <div className="mb-2 text-[.8em] text-menu-muted">
          Arraste pros lados pra ver a tabela inteira. "·" = dano normal (1x).
        </div>
        <TypeMatrix />
      </div>
    </div>
  )
}

function RaridadesTab() {
  const rows = RARITY_ORDER.map((key) => RARITIES[key])
  return (
    <div className="space-y-2">
      <WikiCard title="O que é a raridade de um POKE">
        Toda vez que um POKE aparece (selvagem em campo ou capturado), ele sorteia uma <b>raridade</b> — um
        eixo totalmente independente da espécie ou da hunt de onde veio. Um Rattata comum pode nascer "Mythic"
        do mesmo jeito que um Dragonite pode nascer "Comum" — a chance de cada espécie aparecer é
        separada (veja na Pokédex). Quanto mais rara, maior
        o multiplicador de status <b>e</b> de valor de venda — POKEs raros não são só um troféu, são mais
        fortes de verdade.
      </WikiCard>

      <div className="rounded-lg border bg-menu-card p-3">
        <div className="mb-1.5 text-[.9em] font-medium">Tabela de raridades</div>
        <div className="overflow-hidden rounded-md border text-[.8em]">
          <div className="grid grid-cols-4 gap-1 border-b bg-muted/50 px-2 py-1 font-medium">
            <span>Raridade</span><span>Chance</span><span>Status</span><span>Venda</span>
          </div>
          {rows.map((r) => (
            <div key={r.key} className="grid grid-cols-4 gap-1 border-b px-2 py-1 last:border-b-0">
              <span style={textoDaCor(r.color)} className="font-semibold">{r.label}</span>
              <span>{r.weight}%</span>
              <span>{r.statMultiplier}x</span>
              <span>{r.sellMultiplier}x</span>
            </div>
          ))}
        </div>
      </div>

      <WikiCard title="Shiny — um eixo separado">
        Todo POKE selvagem de raridade Ultra, Lendário ou Mítico pode nascer <b>Shiny</b> (aparência alternativa, ✨ no nome).{' '}
        {`O sorteio é de 1 em ${CHANCE_DE_SHINY}, igual para todas as espécies, e só vale quando a raridade é Ultra ou acima. Algumas salas especiais aumentam essa chance para uma espécie.`}{' '}
        {`Um shiny tem atributos ${SHINY_STAT_MULTIPLIER}x maiores, e isso se soma à raridade.`}{' '}
        O preço na Loja não muda.
        <br />
        <br />
        Com um shiny em campo, seu POKE vai direto nele. Quando alguém captura um, o chat avisa todos os jogadores.
      </WikiCard>

      <WikiCard title="Lendários">
        Os <b>{LEGENDARY_SPECIES_IDS.length} POKEs lendários</b> do Dex não aparecem em nenhuma caçada normal —
        eles são exclusivos das <b>hunts BOSS</b> do Modo Pesadelo, uma por lendário: confronto único e fixo,
        nível bem alto, sem respawn. Eles são sempre da raridade mais alta, com todos os IVs no máximo, e não podem ser capturados.
        <br />
        <br />
        A barra de vida deles é a mesma de qualquer selvagem. A barra grande no topo é do <b>chefe de sala</b>{' '}
        (Guardião ou Lord), e não do lendário.
      </WikiCard>
    </div>
  )
}

// AS MECANICAS DE CAMPO, e nao mais "Mecanicas" solto (PH-507).
//
// A aba antiga era um balde: captura, aggro, camera, area e recarga no mesmo
// lugar, sem nada em comum a nao ser "nao cabia nas outras seis abas". Dois
// verbetes saem daqui pra onde eles pertencem — a captura vira `abaProgresso`
// (ela e sobre o que voce GANHA, e o resto da economia esta la) e o campo de
// visao vira a aba de abertura (e um controle de tela, nao uma mecanica de
// jogo). O que sobra sao as tres regras que governam o combate em campo, e o
// nivel do golpe de area agora vem de `TYPED_AOE_LEVEL`.
function MecanicasDeCampoTab() {
  return (
    <div className="space-y-2">
      <WikiCard title="Agressividade e desistência (aggro e leash)">
        Cada selvagem tem um raio de <b>agressividade</b> — a distância a partir da qual ele nota seu POKE e
        começa a se aproximar. Esse alcance é <b>moderado</b> de propósito: o selvagem persegue de uma
        distância média, nunca do mapa inteiro.
        <br />
        <br />
        Uma vez começada a perseguição, existe um raio de <b>desistência</b> mais generoso: se a distância
        entre vocês crescer demais depois do engajamento, ele desiste e volta a vagar perto de onde nasceu, em
        vez de te seguir pra sempre.
        <br />
        <br />
        Do seu lado, seu POKE foca o inimigo vivo <b>mais próximo do mapa inteiro</b> — ou o <b>shiny</b> mais
        próximo, se houver algum vivo, que tem prioridade automática sobre qualquer outro alvo — e reescolhe o
        alvo a cada vitória. Ele caça ativamente pelo mapa em vez de esperar os selvagens vierem.
      </WikiCard>

      <WikiCard title="Golpes em área (AoE)">
        Alguns golpes — marcados com uma bolinha verde no ícone da barra de habilidades — atingem{' '}
        <b>todos os alvos</b> dentro de um raio ao redor de quem usou, em vez de um alvo só. O anel que se
        expande em campo é desenhado <b>exatamente do tamanho real</b> da área, então dá pra ver quem vai ser
        atingido antes de acontecer.
        <br />
        <br />
        Sempre que um golpe em área disponível acertaria <b>2 ou mais</b> inimigos ao mesmo tempo, a IA o
        escolhe direto — mesmo que exista um golpe de alvo único pronto e mais forte.
        <br />
        <br />
        Todo POKE, ao atingir o <b>Nível {TYPED_AOE_LEVEL}</b>, aprende automaticamente um golpe em área
        exclusivo, tematizado pelo próprio tipo elemental primário. A categoria de dano dele{' '}
        <b>não é fixa</b>: é decidida na hora, comparando o Ataque Físico e o Ataque Especial daquele POKE e
        usando o maior dos dois — então ele nunca é o golpe errado pra quem o aprendeu.
      </WikiCard>

      <WikiCard title="Recarga — por que alguns golpes demoram tanto">
        Cada golpe tem a própria recarga, que vem dos usos que ele tem nos jogos originais: <b>quanto menos usos, mais devagar ele volta</b>.
        Golpe de 35 usos (como {nomeDoGolpe('scratch')}) volta em um turno ({TURNO_SEGUNDOS}s); um de 5 usos leva
        sete vezes isso. É a tradução do "usos limitados" dos jogos originais para um jogo que roda sozinho —
        golpe de dano nunca se esgota, ele só demora a voltar.
        <br />
        <br />
        Em cima disso entra a <b>Velocidade</b> do seu POKE: ela mexe só no tempo que passa do turno — o POKE
        rápido corta essa parte até pela metade, o lento chega ao dobro. Nenhum golpe sai antes de um turno.
        <br />
        <br />
        A Velocidade também apressa o <b>passo</b> na caçada: {passoEmPct(100)} com 100, {passoEmPct(200)} com 200 e{' '}
        {passoEmPct(400)} com 400. No PvP, nos ginásios e contra lendários o passo é igual para todos.
        <br />
        <br />
        Enquanto um golpe está em execução o POKE fica <b>parado</b>: ele só volta a andar quando a ação termina.
      </WikiCard>
    </div>
  )
}

const passoEmPct = (velocidade: number) => `+${Math.round((fatorDePasso(velocidade) - 1) * 100)}%`

const STATUS_ICON: Record<StatusCondition, Icon> = {
  poison: Drop,
  burn: Fire,
  paralysis: Lightning,
  sleep: Moon,
  freeze: Snowflake,
  confusion: Question,
}

const STATUS_COLOR: Record<StatusCondition, string> = {
  poison: '#a855f7',
  burn: '#f97316',
  paralysis: '#eab308',
  sleep: '#94a3b8',
  freeze: '#38bdf8',
  confusion: '#ec4899',
}

function formatPercent(fracao: number): string {
  return `${Math.round(fracao * 100)}%`
}

function itensQueCuram(tipo: StatusCondition): GeneratedItem[] {
  return Object.values(ITEMS)
    .filter((item): item is GeneratedItem =>
      'kind' in item && item.kind === 'status_heal'
      && Array.isArray(item.healsStatus) && item.healsStatus.includes(tipo))
    .sort((a, b) => a.buyPrice - b.buyPrice)
}

// Cada numero abaixo sai DIRETO de `data/generated/status.generated.ts`
// (Gen VII/Ultra Sun, conferido na Bulbapedia — ver data/statusEffects.ts) —
// nada aqui e hardcoded: se um golpe/planilha mudar a regra, a Wiki muda
// junto sozinha.
function StatusCard({ tipo }: { tipo: StatusCondition }) {
  const regra = regraDoStatus(tipo)
  if (!regra) return null
  const StatusIcon = STATUS_ICON[tipo]
  const cor = STATUS_COLOR[tipo]

  const linhas: ReactNode[] = []

  if (regra.bloqueiaAcao) {
    linhas.push(<li key="acao">Impede agir em <b>todo</b> turno enquanto durar.</li>)
  } else if (regra.chanceDePerderOTurno) {
    linhas.push(
      <li key="acao">{formatPercent(regra.chanceDePerderOTurno)} de chance de perder o turno (não agir) a cada ação tentada.</li>,
    )
  }

  if (regra.danoPorTurnoFracaoDoMaximo) {
    linhas.push(
      <li key="dano">
        Tira {formatPercent(regra.danoPorTurnoFracaoDoMaximo)} do HP <b>máximo</b> {TEXTO_DE_RITMO_CONTINUO} (mínimo 1
        de dano, mesmo em HP máximo baixo).
      </li>,
    )
  }

  if (regra.multiplicadorDeVelocidade && regra.multiplicadorDeVelocidade !== 1) {
    linhas.push(<li key="vel">Velocidade do POKE multiplicada por {regra.multiplicadorDeVelocidade}x.</li>)
  }
  if (regra.multiplicadorDeDanoFisico && regra.multiplicadorDeDanoFisico !== 1) {
    linhas.push(
      <li key="fis">Dano de golpes <b>Físicos</b> causados por este POKE multiplicado por {regra.multiplicadorDeDanoFisico}x.</li>,
    )
  }

  if (regra.duracaoEmTurnos) {
    const [min, max] = regra.duracaoEmTurnos
    linhas.push(
      <li key="dur">
        {/* PH-422: a wiki pode dizer "turno", porque o papel dela e EXPLICAR a
            equivalencia; o que ela nao pode e ter a propria conversao. O numero
            em segundos sai da mesma funcao do HUD. */}
        Passa sozinho depois de {min} a {max} turnos ({formatarPrazoEmTurnos(min)} a {formatarPrazoEmTurnos(max)}), sorteado
        no momento em que pega.
      </li>,
    )
  } else if (regra.chanceDeDescongelarPorTurno) {
    linhas.push(
      <li key="desc">{formatPercent(regra.chanceDeDescongelarPorTurno)} de chance de sair sozinho a cada turno — sem prazo fixo, pode durar 1 turno ou 20.</li>,
    )
  } else {
    linhas.push(<li key="dur">Não passa sozinho com o tempo — só sai com item ou curando no Hospital.</li>)
  }

  if (regra.descongelaComTipo) {
    linhas.push(
      <li key="degelo" className="flex items-center gap-1">
        Um golpe de tipo <TypeChip type={regra.descongelaComTipo} /> que cause dano também tira este status na hora,
        além do próprio dano do golpe.
      </li>,
    )
  }

  if (regra.chanceDeSeAtacar) {
    linhas.push(
      <li key="auto">
        {formatPercent(regra.chanceDeSeAtacar)} de chance, a cada ação tentada, de se atacar sozinho em vez de agir —
        um golpe típico (sem tipo, sem STAB) de poder {poderDoAutoDano(tipo)}.
      </li>,
    )
  }

  const curas = itensQueCuram(tipo)

  return (
    <div className="rounded-lg border bg-menu-card p-3">
      <div className="mb-1.5 flex items-center gap-1.5 text-[.9em] font-medium">
        <StatusIcon className="text-[1.2em]" style={{ color: cor }} weight="fill" />
        {nomeDoStatus(tipo)}
      </div>
      <ul className="mb-2 list-disc space-y-1 pl-4 text-[.8em] leading-relaxed text-menu-muted">{linhas}</ul>
      {regra.imunidadesPorTipo.length > 0 && (
        <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[.8em] text-menu-muted">
          Imune por tipo: <ChipList types={regra.imunidadesPorTipo} />
        </div>
      )}
      <div className="text-[.8em] text-menu-muted">
        Cura: {curas.length === 0 ? 'só no Hospital' : `${curas.map((i) => i.name).join(', ')}, ou o Hospital de graça`}
      </div>
    </div>
  )
}

function StatusTab() {
  return (
    <div className="space-y-2">
      <WikiCard title="Como funciona o sistema de status">
        Um status é um efeito que gruda no seu POKE (ou no inimigo) além do dano normal do golpe — os jogos
        originais resolvem isso por <b>turno</b> de batalha; aqui o combate é contínuo, então um "turno" equivale a{' '}
        <b>{TURNO_SEGUNDOS} segundos</b> reais, o mesmo intervalo mínimo entre duas ações do POKE. Existem duas
        famílias:
        <ul className="mt-[.5em] list-disc space-y-1 pl-4">
          <li>
            <b>Não-voláteis</b> (Envenenado, Queimado, Paralisado, Dormindo, Congelado) — só cabe <b>um por vez</b>{' '}
            no POKE, igual aos jogos originais: se ele já está paralisado, um golpe de veneno simplesmente falha.
            Sobrevivem entre combates (voltar pra hunt com um POKE queimado ainda o mantém queimado) — só saem com
            item ou no Hospital.
          </li>
          <li>
            <b>Voláteis</b> (Confuso) — convive normalmente com um status não-volátil (dá pra estar envenenado E
            confuso ao mesmo tempo) e some sozinho ao sair da hunt/trocar de cena, mesmo sem cura nenhuma.
          </li>
        </ul>
      </WikiCard>

      <div className="grid gap-2 sm:grid-cols-2">
        {STATUS_NAO_VOLATEIS.map((tipo) => <StatusCard key={tipo} tipo={tipo} />)}
        {STATUS_VOLATEIS.map((tipo) => <StatusCard key={tipo} tipo={tipo} />)}
      </div>

      <WikiCard title="Barra de status em campo">
        Enquanto seu POKE ativo (ou o inimigo) estiver com algum status ou atributo alterado, um ícone aparece numa
        fileira fixa logo acima da barra de golpes — some sozinho quando o status passa ou é curado. É só
        informativo (não precisa tocar em nada); no computador, passe o mouse pra ver o nome exato.
      </WikiCard>

      <WikiCard title="Imunidade de reaplicação">
        Todo status que sai — seja curado por item, no Hospital, ou expirando sozinho (sono acabando, degelo) —
        deixa o POKE <b>imune a receber outro status por {TURNOS_DE_IMUNIDADE_APOS_CURA} turnos</b> (
        {TURNOS_DE_IMUNIDADE_APOS_CURA * TURNO_SEGUNDOS}s). Sem isso, gastar um Antidote no meio de uma luta contra
        um POKE selvagem que só usa golpe de veneno seria dinheiro jogado fora — ele reenvenenaria no próximo
        golpe.
      </WikiCard>

      <WikiCard title={`Golpes de pó (${STATUS_RULES.golpesDePo.golpes.map((id) => getAbility(id)?.name ?? id).join(', ')})`}>
        POKEs de tipo <TypeChip type="GRASS" /> são imunes a qualquer golpe dessa família específica, mesmo que o
        STATUS que ele causaria normalmente pudesse pegar neles — é uma regra sobre o GOLPE usado, não sobre o tipo
        de status. Essa imunidade é diferente (e além) das imunidades por tipo listadas em cada card acima.
      </WikiCard>

      <WikiCard title="Curando status">
        Os itens de cura de status (Antidote, Awakening, Burn Heal, Ice Heal, Paralyze Heal e o Full Heal, que cura
        os seis de uma vez) ficam disponíveis na Loja. O painel de Automações tem uma automação dedicada a isso: com ela
        ligada, assim que seu POKE ativo pega um status o bot usa sozinho o item MAIS BARATO que você possui capaz
        de curar aquele status específico — o Full Heal (mais caro, cura tudo) só entra quando é o único que
        sobrou no seu inventário. É sempre possível curar os seis de graça e na hora indo até a Enfermeira no
        Hospital.
      </WikiCard>
    </div>
  )
}

// Mesmo motor de formula que o combate real usa (combatSystem.ts) — os
// numeros abaixo (STAB, critico, velocidade de referencia) sao editaveis pela planilha, entao a Wiki le o valor AO VIVO
// em vez de copiar um numero que pode ficar desatualizado no primeiro ajuste
// de balanceamento.
const formulaEngineDaWiki = createFormulaEngine(FORMULAS)
const STAB_MULTIPLIER_WIKI = formulaEngineDaWiki.eval('STAB_MULTIPLIER')
const CRIT_CHANCE_WIKI = formulaEngineDaWiki.eval('CRIT_CHANCE')
const CRIT_MULTIPLIER_WIKI = formulaEngineDaWiki.eval('CRIT_MULTIPLIER')
const SPEED_REFERENCE_WIKI = formulaEngineDaWiki.evalOrDefault('ATTACK_SPEED_REFERENCE', 100)

// Nome do golpe pelo id real do catalogo (`data/abilities.ts`), com o
// proprio id cru como fallback honesto se um dia um id mudar de nome — igual
// ao padrao ja usado na aba Status pros golpes de po.
function nomeDoGolpe(id: string): string {
  return getAbility(id)?.name ?? id
}

function turnos(qtd: number): string {
  return `${qtd} turno${qtd === 1 ? '' : 's'} (${qtd * TURNO_SEGUNDOS}s)`
}

// A tabela de habilidades sai de `traitInfo.ts`, a mesma fonte da ficha do POKE.
// Antes era uma lista escrita a mao aqui, e ela ficou dizendo que dez
// habilidades "nao tem efeito" muito depois de o motor ter implementado todas.
const TRAITS_EM_ORDEM = Object.keys(DESCRICAO_DA_TRAIT)
  .map((id) => ({ id, nome: nomeDaTrait(id) ?? id }))
  .sort((a, b) => a.nome.localeCompare(b.nome))
const TRAITS_ATIVAS = TRAITS_EM_ORDEM.filter((t) => traitEstaAtiva(t.id))
const TRAITS_SEM_EFEITO = TRAITS_EM_ORDEM.filter((t) => !traitEstaAtiva(t.id))

function TraitTable({ titulo, traits }: { titulo: string; traits: { id: string; nome: string }[] }) {
  return (
    <details className="mt-[.5em] overflow-hidden rounded-md border text-[.95em]">
      <summary className="cursor-pointer bg-muted/50 px-2 py-1 font-medium">{titulo}</summary>
      {traits.map((t) => (
        <div key={t.id} className="grid grid-cols-[9em_1fr] gap-2 border-t px-2 py-1">
          <span className="font-semibold">{t.nome}</span>
          <span>{motivoSemEfeito(t.id) ?? descricaoDaTrait(t.id)}</span>
        </div>
      ))}
    </details>
  )
}

function CombateTab() {
  return (
    <div className="space-y-2">
      <WikiCard title="Combate contínuo, sem turnos e sem prioridade">
        Este jogo NÃO tem turno de batalha alternado como os jogos originais — o combate roda em tempo real,
        contínuo, e cada POKE age assim que estiver pronto (golpe fora de cooldown), sem esperar a "vez" de
        ninguém. A unidade de tempo usada nas contas abaixo (duração de status/escudo/trava, etc.) é o{' '}
        <b>turno</b>, que aqui equivale a <b>{TURNO_SEGUNDOS} segundos</b> reais — o mesmo intervalo mínimo entre
        duas ações de um POKE (o <b>cooldown global</b>, ver Recarga na aba Em campo). Golpe com tantos
        usos quanto {nomeDoGolpe('scratch')} (35) recarrega em um turno; golpe com menos usos demora mais, e só essa
        parte além do turno muda com a Velocidade (referência {SPEED_REFERENCE_WIKI}): o POKE mais rápido corta
        até pela metade, o mais lento chega ao dobro. Por causa disso,{' '}
        <b>não existe sistema de prioridade de golpe</b> (o que faria um golpe como {nomeDoGolpe('quick_attack')}{' '}
        agir sempre primeiro, independente de Velocidade): todo golpe passa pelo mesmo caminho, sem
        fila nem ordem especial — {nomeDoGolpe('wide_guard')} e {nomeDoGolpe('quick_guard')} existem no catálogo
        mas essa parte deles não faz nada aqui, por exatamente esse motivo.
        <br />
        <br />
        Alvo, alcance de engajamento (corpo-a-corpo sempre), agressividade/desistência do selvagem, área de
        efeito (AOE) e o golpe de nível 50 já estão detalhados na aba <b>Em campo</b> — esta aba cobre o que
        acontece a partir do momento em que um golpe é de fato usado: acerto, cálculo de dano, e todas as
        mecânicas de status/campo que um golpe pode acionar.
      </WikiCard>

      <WikiCard title="Como a IA escolhe o golpe">
        POKEs <b>selvagens</b> escolhem sozinhos, a cada ação, entre os golpes fora de cooldown: primeiro
        verificam se algum golpe de apoio (status, buff/debuff, escudo, armadilha de campo) ainda vale a pena
        usar — por exemplo, não usam {nomeDoGolpe('toxic')} se o alvo já está envenenado, nem uma tela se ela já
        está de pé — e,
        se houver um pronto E o melhor golpe de dano disponível não bastaria pra derrotar o alvo neste instante,
        usam o de apoio. Caso contrário escolhem golpe de dano: se algum golpe em ÁREA (AOE) pronto atingiria 2
        ou mais alvos, a escolha fica restrita aos golpes de AOE; dentro do que sobrou, escolhem o de maior{' '}
        <b>dano esperado</b> (dano estimado multiplicado pela própria chance de acerto — um golpe forte mas
        impreciso pode perder pra um mais fraco e mais confiável). Sem nada pronto, espera o próximo golpe recarregar.
        <br />
        <br />
        <b>Não existe Ataque Básico.</b> Um POKE sem nenhum golpe de dano usa o que tem até acabar os usos contra o
        alvo atual (trocar de alvo devolve os usos) e então luta com <b>Struggle</b>, que machuca o próprio POKE em
        1/4 do HP máximo a cada uso — ensine um golpe de dano com um TM. Golpes de cura pura (como{' '}
        {nomeDoGolpe('recover')}) também têm usos contados contra cada alvo.
        <br />
        <br />
        Seu <b>próprio POKE</b> usa só os até <b>{MAX_ACTIVE_ABILITIES} golpes</b> que você deixou ativos (aba
        Golpes do perfil do POKE). Com a <b>Rotação de golpes</b> desligada (padrão, em Automações), ele escolhe
        sempre o golpe pronto que mais causa dano naquele inimigo. Ligada, ele segue a sua fila: tenta o próximo
        assim que estiver pronto, pulando (sem gastar a vez) um golpe de status que não faria nada agora (alvo
        imune, já no teto de estágio, etc.), e não prioriza AOE sozinho.
      </WikiCard>

      <WikiCard title="Acerto ou erro">
        Todo golpe (exceto os de precisão 100, que nunca erram — o Struggle é um deles) rola uma chance de
        acerto: <code>precisão do golpe × multiplicador de Precisão do atacante ÷ multiplicador de Evasão do
        defensor</code>. Os estágios de <b>Precisão</b> e <b>Evasão</b> são um eixo separado dos estágios normais
        de Ataque/Defesa/Velocidade (fórmula própria, base 3 em vez de base 2): +1 dá 1.33x, −1 dá 0.75x. A rolagem
        é feita <b>uma vez por uso</b> do golpe, não por alvo atingido (um AOE não pode acertar 2 e errar o 3º).
        <br />
        <br />
        Golpes como {nomeDoGolpe('lock_on')}/{nomeDoGolpe('mind_reader')} (que travam o alvo) ignoram a rolagem
        por completo no próximo golpe contra aquele alvo, e golpes como {nomeDoGolpe('foresight')}/
        {nomeDoGolpe('miracle_eye')}/{nomeDoGolpe('odor_sleuth')} fazem o atacante ignorar a Evasão do defensor
        dali em diante.
        <br />
        <br />
        Numa luta muito longa contra o mesmo POKE, os dois lados se cansam: toda cura perde força até parar. Poções não perdem força.
      </WikiCard>

      <WikiCard title="O cálculo de dano, passo a passo">
        Pra golpes de dano fixo ({nomeDoGolpe('seismic_toss')}/{nomeDoGolpe('night_shade')} usam o próprio
        nível do usuário, {nomeDoGolpe('dragon_rage')} é sempre 40, {nomeDoGolpe('super_fang')} tira metade do
        HP atual do alvo) o dano sai direto, sem passar pelos passos abaixo — só a imunidade de tipo continua
        valendo. Pra golpe normal:
        <ol className="mt-[.5em] list-decimal space-y-1 pl-5">
          <li>
            <b>Dano base</b>: fórmula com Nível do atacante, Poder do golpe, e o Ataque/Defesa certos — Físico
            usa Atk Físico/Defesa, Especial usa Atk Especial/Defesa Especial (categoria decidida por golpe; o
            golpe de AOE de nível 50 usa o maior dos dois Ataques do PRÓPRIO usuário, fixado no valor que ele
            tinha no Nível 50).
          </li>
          <li>Cada stat de Ataque/Defesa usada já entra multiplicada pelo próprio estágio (+1 = 1.5x, −1 = 0.67x, ... até ±6).</li>
          <li>Queimado reduz o dano de golpes FÍSICOS causados pelo próprio queimado pela metade.</li>
          <li>
            <b>STAB</b> (Same Type Attack Bonus): golpe do MESMO tipo elemental de um dos tipos do atacante sai{' '}
            {STAB_MULTIPLIER_WIKI}x mais forte.
          </li>
          <li>Habilidades de HP baixo (Blaze/Torrent/Overgrow/Swarm) e Flash Fire aplicam o próprio multiplicador aqui, se valerem.</li>
          <li>
            <b>Efetividade de tipo</b> (2x/0.5x/0x, multiplicando os dois tipos do defensor — ver a aba
            Tipos pra tabela completa).
          </li>
          <li>Clima favorece ou prejudica o tipo do golpe (ver card de Clima abaixo).</li>
          <li>Multiscale reduz pela metade se o defensor estiver no HP máximo exato.</li>
          <li>{nomeDoGolpe('reflect')}/{nomeDoGolpe('light_screen')} reduzem pela metade, se o defensor tiver o escudo certo de pé.</li>
          <li>
            <b>Crítico</b>: chance base de {formatPercent(CRIT_CHANCE_WIKI)}, multiplicada por 3 pra cada
            "estágio de crítico" que o golpe/usuário tiver ({nomeDoGolpe('focus_energy')} dá +2 por uso, alguns
            golpes já nascem com +1) — satura em 50% de chance a partir do 3º estágio. Um crítico multiplica o
            dano por {CRIT_MULTIPLIER_WIKI}x. {nomeDoGolpe('lucky_chant')} torna o usuário dela imune a crítico
            recebido (mesmo contra um crítico GARANTIDO por {nomeDoGolpe('laser_focus')});{' '}
            {nomeDoGolpe('laser_focus')} garante o crítico no próprio próximo golpe de
            dano, uma única vez.
          </li>
          <li>Variação final aleatória entre 85% e 100% do valor calculado.</li>
        </ol>
        <div className="mt-[.5em]">
          Resultado sempre arredondado, com piso de 1 de dano (ou 0, se o defensor for imune ao tipo do golpe).
        </div>
      </WikiCard>

      <WikiCard title="Habilidades passivas (Traits)">
        Cada POKE nasce com <b>uma</b> habilidade, sorteada entre as da espécie: um efeito passivo que vale o
        tempo todo, sem gastar golpe nem turno. A sua está na ficha do POKE.
        <p>{'Habilidade repetida na equipe não soma, e POKE desmaiado não conta. As marcadas com "Em campo ou na reserva" valem com o POKE em qualquer vaga da equipe.'}</p>
        <TraitTable titulo={`Com efeito no combate (${TRAITS_ATIVAS.length})`} traits={TRAITS_ATIVAS} />
        {/* Desde a 9.44 a lista esta vazia: sem isto sobrava um "Sem efeito (0)" na tela. */}
        {TRAITS_SEM_EFEITO.length > 0 && (
          <TraitTable titulo={`Sem efeito neste jogo, e o motivo (${TRAITS_SEM_EFEITO.length})`} traits={TRAITS_SEM_EFEITO} />
        )}
      </WikiCard>

      <WikiCard title="Buffs e debuffs: quanto duram">
        <ul className="list-disc space-y-1 pl-4">
          <li>{`Subir o próprio Ataque ou Ataque Especial vale para os próximos ${GOLPES_DO_BUFF_DE_ATAQUE} golpes de dano.`}</li>
          <li>{`Subir outro atributo seu (Defesa, Velocidade, Evasão) dura ${formatarPrazoEmTurnos(DURACAO_DO_BUFF_PROPRIO_SEGUNDOS / TURNO_SEGUNDOS)}.`}</li>
          <li>{`Baixar um atributo do oponente dura ${formatarPrazoEmTurnos(DURACAO_DE_ESTAGIO_SEGUNDOS / TURNO_SEGUNDOS)}.`}</li>
          <li>Todos somem se o POKE desmaiar ou sair da caçada.</li>
        </ul>
      </WikiCard>

      <WikiCard title="Clima">
        Existem 6 climas — Chuva, Sol, Granizo, Areia, Neve e Neblina. Cada sala pode NASCER com um clima
        próprio, sorteado pelo sub-bioma dela: chove quase sempre no mar, neva na floresta nevada, o vulcão
        vive sob sol forte. Esse clima vale enquanto você estiver naquela sala e some quando você troca.
        <br /><br />
        Quatro deles também são ligados por golpe ({nomeDoGolpe('rain_dance')}, {nomeDoGolpe('sunny_day')},{' '}
        {nomeDoGolpe('hail')}, {nomeDoGolpe('sandstorm')}) ou por habilidade de entrada (Drizzle, Sand Stream,
        Snow Warning e Drought). Um clima novo sempre substitui o anterior (não empilha);
        ligado por golpe ou habilidade, dura {turnos(10)} — e quando acaba, o clima da SALA volta, em vez de o céu ficar
        limpo. <b>Neve e Neblina só vem do ambiente</b>: não há golpe que as invoque.
        <ul className="mt-[.5em] list-disc space-y-1 pl-4">
          <li>Chuva: golpes <TypeChip type="WATER" /> +50% de dano, <TypeChip type="FIRE" /> −50%.</li>
          <li>Sol: golpes <TypeChip type="FIRE" /> +50% de dano, <TypeChip type="WATER" /> −50%.</li>
          <li>
            Granizo: tira 1/16 do HP máximo por turno de todo POKE que NÃO for <TypeChip type="ICE" /> (nenhum
            dos dois tipos).
          </li>
          <li>
            Areia: tira 1/16 do HP máximo por turno de todo POKE que NÃO for <TypeChip type="ROCK" />,{' '}
            <TypeChip type="GROUND" /> ou <TypeChip type="STEEL" /> (nenhum dos tipos).
          </li>
          <li>
            Neve: <b>não causa dano nenhum</b> — dá +50% de Defesa pra POKE do tipo <TypeChip type="ICE" />.
            Não confunda com Granizo: são climas diferentes.
          </li>
          <li>Neblina: precisão de TODOS os golpes cai pra 60% do normal, dos dois lados.</li>
        </ul>
        <div className="mt-[.5em]">
          Alguns golpes mudam de comportamento conforme o tempo: {nomeDoGolpe('thunder')} e{' '}
          {nomeDoGolpe('hurricane')} nunca erram na Chuva e caem pra 50% de precisão no Sol;{' '}
          {nomeDoGolpe('blizzard')} nunca erra no Granizo nem na Neve; {nomeDoGolpe('weather_ball')} muda de
          tipo e dobra de força; {nomeDoGolpe('solar_beam')} perde metade do dano fora do Sol;{' '}
          {nomeDoGolpe('synthesis')} e {nomeDoGolpe('moonlight')} curam 2/3 no Sol e só 1/4 em clima ruim;{' '}
          {nomeDoGolpe('growth')} sobe 2 estágios em vez de 1 sob Sol.
        </div>
      </WikiCard>

      <WikiCard title="Escudos (telas de campo)">
        Golpes de escudo protegem sempre quem os usou (nunca redirecionam pra outro alvo), por {turnos(5)}:
        <ul className="mt-[.5em] list-disc space-y-1 pl-4">
          <li><b>{nomeDoGolpe('reflect')}</b>: reduz pela metade o dano de golpes FÍSICOS recebidos.</li>
          <li><b>{nomeDoGolpe('light_screen')}</b>: reduz pela metade o dano de golpes ESPECIAIS recebidos.</li>
          <li><b>{nomeDoGolpe('safeguard')}</b>: impede qualquer status NOVO de pegar (não remove um que já estava lá).</li>
          <li><b>{nomeDoGolpe('mist')}</b>: impede o OPONENTE de baixar seus estágios (não bloqueia queda auto-infligida).</li>
          <li><b>{nomeDoGolpe('lucky_chant')}</b>: imune a crítico recebido, mesmo um garantido.</li>
          <li><b>{nomeDoGolpe('wide_guard')}</b>: cancela por completo o próximo golpe em ÁREA recebido (golpe de alvo único passa direto).</li>
        </ul>
      </WikiCard>

      <WikiCard title={`${nomeDoGolpe('protect')}, ${nomeDoGolpe('endure')} e ${nomeDoGolpe('destiny_bond')}`}>
        <ul className="list-disc space-y-1 pl-4">
          <li>
            <b>{nomeDoGolpe('protect')}</b>/<b>{nomeDoGolpe('detect')}</b>: bloqueia por completo o próximo
            golpe que mira em quem usou (dano, status ou mudança de estágio) — golpes que miram no próprio
            usuário (cura, buff em si mesmo) ignoram a Proteção, assim como uma lista curta de golpes especiais
            ({nomeDoGolpe('endure')}, {nomeDoGolpe('destiny_bond')}, {nomeDoGolpe('rest')},{' '}
            {nomeDoGolpe('perish_song')} entre outros). Consumido no golpe bloqueado.
          </li>
          <li>
            <b>{nomeDoGolpe('endure')}</b>: garante sobreviver com 1 de HP no próximo golpe recebido, SE ele
            fosse te derrotar — mesma garantia que a Trait Sturdy, só que com timer (um uso, precisa ser usado
            de novo) em vez de depender de estar no HP máximo.
          </li>
          <li>
            <b>{nomeDoGolpe('destiny_bond')}</b>: se quem usou for derrotado enquanto este efeito estiver
            ativo, quem o derrotou também cai junto, no mesmo instante.
          </li>
        </ul>
      </WikiCard>

      <WikiCard title="Efeitos contínuos (dano ou cura por turno)">
        <ul className="list-disc space-y-1 pl-4">
          <li>
            <b>{nomeDoGolpe('leech_seed')}</b>: drena 1/8 do HP máximo do alvo por turno, curando quem plantou
            a semente — não pega em alvo <TypeChip type="GRASS" />.
          </li>
          <li>
            <b>{nomeDoGolpe('curse')}</b> (variante <TypeChip type="GHOST" />, só usável por POKEs desse tipo):
            custa 50% do próprio HP MÁXIMO de quem usa, e tira 1/4 do HP máximo do alvo por turno, sem prazo pra
            acabar sozinho.
          </li>
          <li>
            <b>{nomeDoGolpe('nightmare')}</b>: tira 1/4 do HP máximo do alvo por turno, mas SÓ enquanto ele
            estiver Dormindo — para de fazer efeito se ele acordar (sem precisar curar o Pesadelo em si).
          </li>
          <li>
            <b>{nomeDoGolpe('ingrain')}</b> e <b>{nomeDoGolpe('aqua_ring')}</b>: curam 1/16 do próprio HP máximo
            por turno, sem prazo pra acabar sozinho.
          </li>
          <li>
            <b>{nomeDoGolpe('wish')}</b>: não cura na hora — agenda uma cura de 50% do HP máximo de quem usou,
            que se aplica 2 turnos depois (mesmo que o time já tenha trocado de POKE ativo nesse meio tempo).
          </li>
        </ul>
      </WikiCard>

      <WikiCard title="Golpes que travam o oponente">
        <ul className="list-disc space-y-1 pl-4">
          <li><b>{nomeDoGolpe('taunt')}</b>: por {turnos(3)}, o alvo fica proibido de usar qualquer golpe de status.</li>
          <li><b>{nomeDoGolpe('disable')}</b>: por {turnos(4)}, tranca especificamente o ÚLTIMO golpe que o alvo usou.</li>
          <li><b>{nomeDoGolpe('encore')}</b>: por {turnos(3)}, força o alvo a repetir só o último golpe que usou (se ele estiver em recarga, o alvo espera).</li>
          <li><b>{nomeDoGolpe('torment')}</b>: por {turnos(3)}, o alvo nunca pode repetir o mesmo golpe duas vezes seguidas.</li>
          <li><b>{nomeDoGolpe('spite')}</b>: soma {turnos(4)} direto no cooldown do último golpe que o alvo usou.</li>
          <li><b>{nomeDoGolpe('heal_block')}</b>: por {turnos(5)}, bloqueia qualquer cura/dreno positivo no alvo (não bloqueia recoil, que é dano).</li>
          <li><b>{nomeDoGolpe('yawn')}</b>: não adormece na hora — 2 turnos depois, tenta aplicar Dormindo de verdade (respeitando imunidade normalmente).</li>
        </ul>
      </WikiCard>

      <WikiCard title="Golpes de poder variável ou dano fixo">
        <ul className="list-disc space-y-1 pl-4">
          <li><b>{nomeDoGolpe('magnitude')}</b>: sorteia o poder do golpe — de 10 (5% de chance) até 150 (5% de chance), passando por 30/50/70/90/110 no meio.</li>
          <li><b>{nomeDoGolpe('reversal')}</b>/<b>{nomeDoGolpe('flail')}</b>: quanto MENOS HP restante o usuário tiver, mais forte sai (até poder 200 perto de ser derrotado).</li>
          <li><b>{nomeDoGolpe('present')}</b>: poder sorteado entre 40, 80 ou 120.</li>
          <li><b>{nomeDoGolpe('hidden_power')}</b>: sempre tipo NORMAL aqui (simplificação deste jogo), poder entre 30 e 70 conforme a média dos IVs do POKE.</li>
          <li><b>{nomeDoGolpe('psywave')}</b>: dano aleatório baseado só no NÍVEL do usuário, ignorando Ataque/Defesa por completo.</li>
          <li><b>{nomeDoGolpe('counter')}</b>/<b>{nomeDoGolpe('mirror_coat')}</b>: devolve 2x o último dano FÍSICO/ESPECIAL sofrido nos últimos 3 segundos — sem nada recente pra devolver, vira um golpe genérico de poder 40.</li>
          <li><b>{nomeDoGolpe('seismic_toss')}</b>/<b>{nomeDoGolpe('night_shade')}</b>: dano fixo igual ao NÍVEL do usuário.</li>
          <li><b>{nomeDoGolpe('super_fang')}</b>: tira metade do HP ATUAL do alvo.</li>
        </ul>
      </WikiCard>

      <WikiCard title="Armadilhas de campo (Hazards)">
        {nomeDoGolpe('spikes')} (até 3 camadas), {nomeDoGolpe('toxic_spikes')} (até 2 camadas),{' '}
        {nomeDoGolpe('stealth_rock')} e {nomeDoGolpe('sticky_web')} são golpes que armam uma armadilha no CAMPO
        do time inimigo — não num POKE específico — e machucam/atrapalham cada selvagem novo que nascer na hunt
        dali em diante. Só o seu POKE pode armá-las.
      </WikiCard>

      <WikiCard title="Outras mecânicas de combate">
        <ul className="list-disc space-y-1 pl-4">
          <li>
            <b>Confusão</b> (detalhes completos na aba Status): quando o POKE confuso falha em agir, ele se
            ataca sozinho com um golpe sem tipo, poder 40, sem STAB e sem chance de crítico.
          </li>
          <li>
            <b>{nomeDoGolpe('explosion')}</b>/<b>{nomeDoGolpe('self_destruct')}</b>: causam dano normal no alvo
            E custam 50% do HP ATUAL de quem usa (não desmaiam o usuário de verdade, diferente dos jogos
            originais — esses golpes não ficariam com custo nenhum sem essa adaptação).
          </li>
          <li>
            <b>{nomeDoGolpe('soak')}</b>: força o TIPO do alvo pra <TypeChip type="WATER" /> só pra efeito de
            cálculo de efetividade (não muda imunidade de status nem STAB do próprio alvo).
          </li>
          <li>
            <b>Flinch</b> (perder a próxima ação por ter sido atingido): modelado como um cooldown global extra
            no atingido, já que este combate não tem "ordem de turno" pra furar. A Trait Inner Focus dá imunidade.
          </li>
          <li>
            <b>{nomeDoGolpe('rage_powder')}</b>: existe no catálogo mas não faz nada aqui — esse golpe redireciona
            ataques pro usuário num time de 2+ POKEs em campo, e este jogo é sempre 1 POKE seu contra os
            selvagens, sem aliado pra redirecionar.
          </li>
          <li>
            Ao sair de uma hunt (ou trocar de POKE), estágios de atributo, Confusão, escudos, clima, travas ({nomeDoGolpe('taunt')}
            /{nomeDoGolpe('disable')}/{nomeDoGolpe('encore')}/{nomeDoGolpe('torment')}), efeitos de dreno
            contínuo e as flags de {nomeDoGolpe('protect')}/{nomeDoGolpe('endure')}/{nomeDoGolpe('destiny_bond')}{' '}
            zeram todos — status não-volátil (Envenenado/Queimado/Paralisado/Dormindo/Congelado) NÃO zera, ele
            sobrevive entre combates como nos jogos originais.
          </li>
        </ul>
      </WikiCard>
    </div>
  )
}

const NUMERO = new Intl.NumberFormat('pt-BR')

// A aba dos TRES tracos individuais. Existe porque os tres sao invisiveis no
// combate: ninguem "ve" a Natureza mudando um atributo, nem a Habilidade
// negando um golpe. Sem uma pagina que diga que eles existem, o jogador so
// percebe que dois POKE iguais nao sao iguais — e nao entende por que.
function TracosTab() {
  return (
    <div className="space-y-2">
      <WikiCard title="Cada POKE é um indivíduo">
        Dois Charmander do mesmo nível não são iguais. Além dos IVs, cada POKE nasce com três
        traços próprios, todos visíveis na ficha dele (toque no POKE {'>'} aba Status):
        <ul className="mt-1 list-disc space-y-0.5 pl-4">
          <li><b>Natureza</b> — sobe um atributo e desce outro.</li>
          <li><b>Habilidade</b> — um efeito passivo que vale a luta inteira.</li>
          <li><b>Característica</b> — uma frase que denuncia qual IV dele é o mais alto.</li>
        </ul>
      </WikiCard>

      <WikiCard title="Natureza">
        São 25. Cada uma sobe UM atributo em 10% e desce OUTRO em 10% — e cinco delas sobem e
        descem o mesmo, ou seja, não mexem em nada (a ficha marca essas como "neutra").
        <br /><br />
        <b>O HP nunca é afetado por natureza</b>, em nenhuma das 25. Ela é sorteada no nascimento
        do POKE, e só a Melissa, a herbalista do Hospital, consegue trocar.
        <br /><br />
        {`Ela pede 1 Menta da Natureza e ouro: ${NUMERO.format(OURO_POR_NIVEL_NA_TROCA)} por nível do POKE, com mínimo de ${NUMERO.format(OURO_MINIMO_NA_TROCA)}. A Natureza nova é sorteada entre as outras 24, e a antiga não volta. A Menta cai de qualquer POKE derrotado, com chance de 1 em ${NUMERO.format(1 / CHANCE_DA_MENTA)} (cinco vezes mais no Guardião e no Lord), nunca do farm offline.`}
      </WikiCard>

      <WikiCard title="Habilidade">
        Cada espécie tem 1 ou 2 habilidades normais e, às vezes, uma <b>oculta</b>. O POKE sorteia
        a dele quando aparece — dois Marill selvagens podem sair um com Thick Fat e outro com Huge
        Power, que dobra o Ataque Físico. A oculta é rara ({formatPercent(CHANCE_DE_TRAIT_OCULTA)} dos encontros) e a ficha a marca
        com um selo.
        <br /><br />
        A habilidade é passiva: não ocupa slot de golpe e não precisa ser ativada. A descrição do
        que a sua faz está na ficha do POKE.
        <br /><br />
        <b>Nem toda habilidade funciona aqui.</b> Algumas dependem de coisas que este jogo não tem
        — trocar de POKE no meio da luta, gastar item, aliado em campo, fuga. Quando for o caso,
        a ficha diz isso em amarelo, com o motivo. Preferimos avisar a fingir.
      </WikiCard>

      <WikiCard title="Característica">
        A frase da ficha ("Gosta de se debater", "Cochila muito") não é enfeite: ela aponta qual
        dos seis IVs do POKE é o mais alto. Como a ficha já mostra os IVs em número, ela vale mais
        como sabor — mas a informação é real e sempre confere.
      </WikiCard>
    </div>
  )
}

// ---------------------------------------------------------------------------
// A NAVEGACAO EM DOIS NIVEIS (PH-507)
// ---------------------------------------------------------------------------
// A Wiki tinha SETE abas planas numa fileira, e a reformulacao acrescentou tres
// blocos de conteudo que nunca existiram (Mundo, Progresso, Jogadores). Onze
// abas planas nao e uma opcao: `SegmentedTabs` rola na horizontal no celular a
// partir de cinco, e uma fileira rolavel de onze e o mesmo que esconder seis
// delas — o jogador nao sabe procurar o que ele nao ve.
//
// A SAIDA E AGRUPAR POR PERGUNTA, e nao por sistema. Cada grupo responde uma:
//
//   Começando   "acabei de entrar, o que eu faco?"
//   Mundo       "pra onde eu vou?"
//   Combate     "por que esse numero de dano?"
//   Progresso   "como eu fico mais forte?"
//   Jogadores   "como eu negocio com outra pessoa?"
//
// Cinco cabem na fileira sem rolagem no celular, que era o limite medido.
//
// POR QUE O SEGUNDO NIVEL SO EXISTE EM DOIS GRUPOS. Combate tem quatro
// ferramentas pesadas (a tabela 18x18, os status, as formulas, as traits) e
// Progresso tem duas (a tabela de raridade e o resto). Empilhar as quatro de
// Combate num scroll unico dariam ~700 linhas de rolagem pra chegar na ultima.
// Mundo, Começando e Jogadores sao prosa curta e cabem empilhados — dar a eles
// uma segunda fileira de botoes seria navegacao a mais pra conteudo de menos.
type Grupo = 'comecando' | 'mundo' | 'combate' | 'progresso' | 'jogadores'
type SubCombate = 'tipos' | 'campo' | 'numeros' | 'status' | 'tracos'
type SubProgresso = 'geral' | 'raridade'
// Mundo ganhou segunda fileira com o atlas dos biomas (16/10/2026): a lista de
// sub-biomas e salas especiais e grande demais pra empilhar abaixo das regras.
type SubMundo = 'regras' | 'biomas'

const GRUPOS: { value: Grupo; label: string }[] = [
  { value: 'comecando', label: 'Começando' },
  { value: 'mundo', label: 'Mundo' },
  { value: 'combate', label: 'Combate' },
  { value: 'progresso', label: 'Progresso' },
  { value: 'jogadores', label: 'Jogadores' },
]

const SUB_COMBATE: { value: SubCombate; label: string }[] = [
  { value: 'tipos', label: 'Tipos' },
  { value: 'campo', label: 'Em campo' },
  { value: 'numeros', label: 'Dano' },
  { value: 'status', label: 'Status' },
  { value: 'tracos', label: 'Natureza' },
]

const SUB_MUNDO: { value: SubMundo; label: string }[] = [
  { value: 'regras', label: 'Como funciona' },
  { value: 'biomas', label: 'Biomas e sub-biomas' },
]

const SUB_PROGRESSO: { value: SubProgresso; label: string }[] = [
  { value: 'geral', label: 'Progressão' },
  { value: 'raridade', label: 'Raridade e Shiny' },
]

function CorpoDaWiki() {
  const [grupo, setGrupo] = useState<Grupo>('comecando')
  const [subCombate, setSubCombate] = useState<SubCombate>('tipos')
  const [subProgresso, setSubProgresso] = useState<SubProgresso>('geral')
  const [subMundo, setSubMundo] = useState<SubMundo>('regras')

  return (
    <div className="flex flex-col gap-[.55em]">
      <SegmentedTabs value={grupo} onChange={setGrupo} options={GRUPOS} />

      {grupo === 'comecando' && <ComecandoTab />}
      {grupo === 'mundo' && (
        <>
          <SegmentedTabs value={subMundo} onChange={setSubMundo} options={SUB_MUNDO} />
          {subMundo === 'regras' && <MundoTab />}
          {subMundo === 'biomas' && <BiomasTab />}
        </>
      )}
      {grupo === 'jogadores' && <JogadoresTab />}

      {grupo === 'combate' && (
        <>
          <SegmentedTabs value={subCombate} onChange={setSubCombate} options={SUB_COMBATE} />
          {subCombate === 'tipos' && <TiposTab />}
          {subCombate === 'campo' && <MecanicasDeCampoTab />}
          {subCombate === 'numeros' && <CombateTab />}
          {subCombate === 'status' && <StatusTab />}
          {subCombate === 'tracos' && <TracosTab />}
        </>
      )}

      {grupo === 'progresso' && (
        <>
          <SegmentedTabs value={subProgresso} onChange={setSubProgresso} options={SUB_PROGRESSO} />
          {subProgresso === 'geral' && <ProgressoTab />}
          {subProgresso === 'raridade' && <RaridadesTab />}
        </>
      )}
    </div>
  )
}

export function WikiMenu() {
  const [busca, setBusca] = useState('')
  const palavras = palavrasDaBusca(busca)
  return (
    <div className="flex flex-col gap-[.55em]">
      <GameInput value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar na Wiki"
        placeholder="Buscar qualquer palavra na Wiki e nos POKEs" />
      {palavras.length ? <ResultadoDaBusca palavras={palavras} /> : <CorpoDaWiki />}
    </div>
  )
}

/** Todas as abas, para a busca passar por todos os verbetes. */
const ABAS_DA_BUSCA: ReactNode[] = [
  <ComecandoTab />, <MundoTab />, <BiomasTab />, <JogadoresTab />, <TiposTab />, <MecanicasDeCampoTab />,
  <CombateTab />, <StatusTab />, <TracosTab />, <ProgressoTab />, <RaridadesTab />,
]
const POKES_NA_BUSCA = 30

// Os verbetes são JSX: a busca monta todas as abas e esconde os blocos cujo
// texto na tela (já traduzido) não tem todas as palavras.
function ResultadoDaBusca({ palavras }: { palavras: string[] }) {
  const raiz = useRef<HTMLDivElement>(null)
  const [achados, setAchados] = useState(0)
  const chave = palavras.join(' ')

  useEffect(() => {
    let total = 0
    for (const aba of Array.from(raiz.current?.children ?? [])) {
      const blocos = aba.children.length === 1 ? Array.from(aba.firstElementChild!.children) : Array.from(aba.children)
      for (const bloco of blocos as HTMLElement[]) {
        const texto = semAcento(bloco.textContent ?? '')
        const combina = chave.split(' ').every((p) => texto.includes(p))
        bloco.style.display = combina ? '' : 'none'
        if (combina) total += 1
      }
    }
    setAchados(total)
  }, [chave])

  const pokes = Object.values(SPECIES).filter((s) => especieCombina(s.id, palavras))
  return (
    <>
      {pokes.length > 0 && (
        <WikiCard title={`POKEs encontrados: ${pokes.length}`}>
          <div translate="no" className="flex flex-wrap gap-[.3em]">
            {pokes.slice(0, POKES_NA_BUSCA).map((s) => (
              <span key={s.id} className="rounded-full border border-menu-line px-[.5em]">{s.name}</span>
            ))}
          </div>
          {pokes.length > POKES_NA_BUSCA && <div className="mt-[.3em]">Abra a Pokédex e busque a mesma palavra para ver todos.</div>}
        </WikiCard>
      )}
      {!pokes.length && !achados && <p className="text-menu-muted">Nada encontrado.</p>}
      <div ref={raiz} className="flex flex-col gap-[.55em]">
        {ABAS_DA_BUSCA.map((aba, i) => <div key={i} className="contents">{aba}</div>)}
      </div>
    </>
  )
}
