// A aba "Progresso" da Wiki (PH-507) — o que faz um POKE e uma conta crescerem.
//
// COBERTURA QUE NAO EXISTIA: Especialidades (18 tipos x 2 trilhas), a cadeia de
// Missoes, a economia (por que vender captura rende muito mais que matar), a
// evolucao especial de nivel 80 e as Stones, o Bestiario e a Calculadora.
// Nenhum desses sistemas tinha uma linha na Wiki, e tres deles (Especialidades,
// Missoes, Bestiario) sao telas inteiras no menu "Mais" que o jogador abria sem
// nenhuma explicacao do que fazer ali.
//
// COMO OS NUMEROS ENTRAM. Mesma regra de `abaMundo.tsx`: por `import`.
// `ESPECIALIDADE_NIVEL_MAX`, `ESPECIALIDADE_BONUS_POR_NIVEL`,
// `ESPECIALIDADE_TYPES`, `SPECIAL_EVOLUTION_LEVEL`,
// `SPECIAL_EVOLUTION_STONE_COUNT`, `MAX_TEAM_SIZE`, `MAX_ACTIVE_ABILITIES` e a
// tabela de custo por tipo saem do codigo.
//
// O CUSTO DE ESPECIALIDADE E POR TIPO, e a tabela abaixo mostra isso em vez de
// um numero medio. A Stone so cai de POKE daquele tipo e os tipos nao aparecem
// na mesma frequencia — um "custa N Stones" unico seria falso para 17 dos 18.
import { useState } from 'react'
import {
  ESPECIALIDADE_TYPES, ESPECIALIDADE_NIVEL_MAX, ESPECIALIDADE_BONUS_POR_NIVEL,
  custosDoTipo,
} from '@/data/especialidades'
import { ARVORES, PONTOS_POR_ARVORE, precoDoPonto } from '@/data/profissoes'
import { SPECIES, SPECIAL_EVOLUTION_LEVEL, SPECIAL_EVOLUTION_STONE_COUNT } from '@/data/pokes'
import { FIM_DO_IMPULSO, impulsoDoNovato } from '@/data/impulsoDoNovato'
import { MAX_TEAM_SIZE } from '@/stores/gameStateDefaults'
import { MAX_ACTIVE_ABILITIES } from '@/data/activeAbilities'
import { GameSelect } from '@/components/game/controls'
import { TypeChip as SharedTypeChip } from '@/components/shared/TypeChip'
import type { ElementType } from '@/data/generated/types'
import { WikiCard } from './WikiCard'
import { GRAUS_DO_DOMINIO, INSIGNIAS_DA_LIGA, INSIGNIAS_DA_METADE, PEDRAS_DO_PREMIO, ULTRA_BALLS_DO_DOMINIO } from '@/data/premiosDeProgresso'
import { ABATES_PARA_CHOCAR, CONTRATOS_POR_DIA, IV_MINIMO_DO_OVO, POKES_PARA_CONTRATO_DE_USO, RARIDADE_AO_CHOCAR, RARIDADES_DO_OVO } from '@/data/ovos'
import { RARITIES } from '@/data/rarity'
import { METAS_DO_DIA } from '@/data/diario'
import { NIVEL_MAXIMO_DOS_MARCOS } from '@/data/recompensasDeNivel'
import { CONQUISTAS } from '@/data/conquistas'

const fmt = new Intl.NumberFormat('pt-BR')
const BONUS_MAX_PCT = Math.round(ESPECIALIDADE_BONUS_POR_NIVEL * ESPECIALIDADE_NIVEL_MAX * 100)
const BONUS_POR_NIVEL_PCT = Math.round(ESPECIALIDADE_BONUS_POR_NIVEL * 100)

/** Quantas especies do elenco evoluem — contado, nao afirmado. */
const ESPECIES_QUE_EVOLUEM = Object.values(SPECIES)
  .filter((s) => (s.evolutionOptions?.length ?? 0) > 0).length

/**
 * O custo real das duas trilhas de UM tipo, escolhido pelo jogador.
 *
 * Interativo e nao uma matriz 18x5: a tabela cheia sao 90 celulas de numero
 * grande, que ninguem le. O jogador quer saber o custo do tipo que ELE esta
 * subindo.
 */
const CUSTO_DA_PRIMEIRA_ARVORE = Array.from({ length: PONTOS_POR_ARVORE }, (_, i) => precoDoPonto(i + 1)).reduce((s, n) => s + n, 0)

function CustoDaEspecialidade() {
  const [tipo, setTipo] = useState<ElementType>('FIRE')
  const custos = custosDoTipo(tipo)
  const totalStones = custos.reduce((a, c) => a + c.stoneQtd, 0)
  const totalGold = custos.reduce((a, c) => a + c.gold, 0)

  return (
    <div>
      <div className="mb-[.45em] flex items-center gap-[.4em]">
        <span className="text-[.8em] text-menu-muted">Custo para</span>
        <GameSelect value={tipo} onChange={(e) => setTipo(e.target.value as ElementType)} className="w-[9em]">
          {ESPECIALIDADE_TYPES.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </GameSelect>
        <SharedTypeChip type={tipo} full />
      </div>
      <div className="overflow-hidden rounded-md border text-[.8em]">
        <div className="grid grid-cols-3 gap-1 border-b bg-muted/50 px-2 py-1 font-medium">
          <span>Nível</span><span>Pedras</span><span>Ouro</span>
        </div>
        {custos.map((c, i) => (
          <div key={i} className="grid grid-cols-3 gap-1 border-b px-2 py-1">
            <span className="font-semibold">{i + 1}</span>
            <span>{fmt.format(c.stoneQtd)}</span>
            <span>{fmt.format(c.gold)}</span>
          </div>
        ))}
        <div className="grid grid-cols-3 gap-1 px-2 py-1 font-medium">
          <span>Trilha inteira</span>
          <span>{fmt.format(totalStones)}</span>
          <span>{fmt.format(totalGold)}</span>
        </div>
      </div>
      <div className="mt-[.4em] text-[.8em] text-menu-muted">
        Esse é o custo de UMA trilha. Dano e defesa são separadas e cobram o mesmo — fechar as duas neste tipo
        custa {fmt.format(totalStones * 2)} pedras e {fmt.format(totalGold * 2)} de ouro.
      </div>
    </div>
  )
}

export function ProgressoTab() {
  return (
    <div className="space-y-2">
      <WikiCard title="Nível, EXP e a equipe">
        Seu POKE em campo ganha EXP por vitória e sobe de nível sozinho. A <b>Equipe</b> são os até{' '}
        <b>{MAX_TEAM_SIZE}</b> POKEs que andam com você; só um fica em campo por vez, e é ele que ganha a EXP.
        O resto dos seus POKEs vive na <b>Mochila</b>.
        <br />
        <br />
        Vencer um selvagem de nível mais baixo rende a EXP cheia, sem redução. Vencer um de nível mais alto rende um bônus.
        <br />
        <br />
        <b>Impulso de Novato</b>{`: enquanto o seu Treinador é novo, a EXP das caçadas vale até ${impulsoDoNovato(1)} vezes o normal, para o POKE e para o Treinador. O impulso diminui conforme o Treinador sobe e acaba depois do Lv ${FIM_DO_IMPULSO}. Ele não vale no baú de farm offline.`}
        <br />
        <br />
        A curva do POKE é mais lenta que a do Treinador de propósito — seu nível de treinador sobe mais rápido
        que o do bicho. Ao subir de nível, o cartão de celebração mostra quanto cada atributo ganhou; em curva
        lenta um nível pode não mover atributo nenhum, e isso não é bug.
        <br />
        <br />
        Cada POKE carrega até <b>{MAX_ACTIVE_ABILITIES}</b> golpes ativos na barra. Golpe novo é aprendido por
        nível ou com TM, e trocar quais estão ativos só é possível <b>fora</b> de uma caçada.
      </WikiCard>

      <WikiCard title="Captura — sempre automática">
        Não existe botão pra jogar bola. A captura acontece quando um selvagem é derrotado <b>com Auto-Catch
        ligado</b> (no botão de robô, em Automações). A chance combina três coisas: a{' '}
        <b>taxa de captura real da espécie</b> (quanto mais rara a espécie, mais difícil), o{' '}
        <b>multiplicador da bola</b> usada, e um multiplicador global de balanceamento.
        <br />
        <br />
        A bola é consumida <b>mesmo quando a captura falha</b>. E o POKE capturado entra na Mochila no{' '}
        <b>Nível 1</b>, qualquer que fosse o nível dele em campo — o que ele traz do momento da captura é a
        raridade, o shiny, a natureza e os IVs.
        <br />
        <br />
        Dá pra criar <b>regra por espécie</b> ("capturar Dratini com Ultra Ball"). Ela tem prioridade sobre a
        bola padrão e sobre a bola de shiny.
        <br />
        <br />
        Se a bola ou a poção escolhida acabar, o Bot usa a próxima inferior que você tiver, uma de cada vez. Ele
        nunca troca por uma superior.
        <br />
        <br />
        <b>O chefe da sala é mais difícil de capturar</b>: Guardião e Lord têm metade da chance normal de
        entrarem na bola.
        <br />
        <br />
        Capturas e itens são confirmados pelo servidor, então o aviso pode chegar alguns segundos depois da vitória.
      </WikiCard>

      <WikiCard title="Vender captura rende muito mais que derrotar">
        Isto é o eixo da economia do jogo e não é acidente de balanceamento: o preço de venda de um POKE tem um{' '}
        <b>piso alto</b>, e o ouro por vitória não tem. Medido na caçada inicial, o mesmo período rendeu cerca
        de <b>20x mais ouro vendendo capturas</b> do que derrotando.
        <br />
        <br />
        Consequência prática: se você quer ouro, ligue o Auto-Catch e venda o que não presta. O valor sobe com
        o nível do POKE e com a raridade dele. Existe uma <b>auto-venda</b> nas Automações que vende a captura
        no instante em que ela acontece, antes de o POKE entrar na Mochila — você escolhe quais raridades ela
        pega — e um <b>cadeado</b> pra marcar item e POKE que você nunca quer vender por engano.
        <br />
        <br />
        <b>A auto-venda nunca vende shiny</b>, qualquer que seja a configuração. É a única regra do Bot que não
        tem interruptor, e o motivo é simples: shiny vendido por engano não volta.
      </WikiCard>

      <WikiCard title="Itens e a Loja">
        A Loja vende bolas, poções, curas de status e Revives, e compra POKE e item de volta. Duas regras que
        vale saber:
        <ul className="mt-[.4em] flex flex-col gap-[.3em] pl-[1.1em]" style={{ listStyleType: 'disc' }}>
          <li>
            <b>A venda é metade do preço de compra</b>, sempre — não existe item que dê lucro comprando e
            revendendo.
          </li>
          <li>
            <b>Bola, poção e cura de status têm desconto grande na compra.</b> São os consumíveis do dia a dia,
            e o desconto entra antes do cálculo de venda.
          </li>
        </ul>
        <div className="mt-[.5em]">
          As <b>Pedras</b> e outros itens de evolução (um por tipo elemental) <b>não são compráveis em lugar nenhum</b> — só caem de
          vitória, do tipo do POKE derrotado. Elas são o material da evolução especial e das Especialidades, e é
          por isso que os dois disputam o mesmo estoque.
        </div>
      </WikiCard>

      <WikiCard title="Evolução — por nível e por pedra">
        <b>{ESPECIES_QUE_EVOLUEM} espécies do elenco evoluem</b>, e a maioria por nível: chegando lá, o botão
        aparece na Equipe. Algumas têm <b>mais de um destino</b> (o Eevee é o caso extremo, com cinco), e nesse
        caso você escolhe — o jogo nunca decide por você.
        <br />
        <br />
        As evoluções que nos jogos originais aconteciam por troca ou item viraram <b>evolução especial</b>{' '}
        aqui: elas cobram <b>nível {SPECIAL_EVOLUTION_LEVEL} + {SPECIAL_EVOLUTION_STONE_COUNT} Pedras</b> do
        caminho certo. Flareon pede a Pedra do Fogo, Vaporeon a da Água, Nidoking e Wigglytuff a da Lua, Bellossom a do
        Sol, Kingdra a Escama do Dragão. Quando os jogos não dizem qual, vale a pedra do tipo primário da espécie de
        origem. A Pokédex mostra a de cada um.
        <br />
        <br />
        <b>Evoluir não perde golpe.</b> O POKE mantém o que aprendeu nas formas anteriores.{' '}
         Se você passou do nível em que a forma evoluída aprenderia algo,
        ela desbloqueia tudo o que já era devido no momento da evolução. E um POKE evoluído nunca de-evolui.
      </WikiCard>

      <WikiCard title={`Especialidades — até +${BONUS_MAX_PCT}% por tipo`}>
        Uma progressão paralela ao nível, que vale pra <b>toda a sua conta</b> e não por POKE. São{' '}
        <b>{ESPECIALIDADE_TYPES.length} tipos elementais</b>, cada um com <b>duas trilhas</b> de{' '}
        <b>{ESPECIALIDADE_NIVEL_MAX} níveis</b>:
        <ul className="mt-[.4em] flex flex-col gap-[.3em] pl-[1.1em]" style={{ listStyleType: 'disc' }}>
          <li><b>Dano</b> — seus golpes daquele tipo ficam mais fortes.</li>
          <li><b>Defesa</b> — você recebe menos dano de golpes daquele tipo.</li>
        </ul>
        <div className="mt-[.5em]">
          Cada nível dá <b>+{BONUS_POR_NIVEL_PCT}%</b>, até <b>+{BONUS_MAX_PCT}%</b> no nível{' '}
          {ESPECIALIDADE_NIVEL_MAX}. Parece pouco por nível, e o ponto é o acúmulo: subir a trilha de defesa do
          tipo que mais te machuca no bioma em que você está é uma decisão real.
        </div>
        <div className="mt-[.5em]">
          <b>Cada nível pede feitos com POKEs do tipo</b> (de 1 a 3, crescendo com o nível). A trilha de dano
          pede vitórias com um POKE do tipo em campo, golpes do tipo super-efetivos e Guardiões ou Lordes
          derrotados. A de defesa pede golpes "pouco efetivos" aguentados, vitórias contra quem tem vantagem de
          tipo e lutas vencidas abaixo de 25% de HP. As duas pedem também capturas e evoluções do tipo, estágios
          do bioma do tipo e, no alto, estágios limpos com a equipe toda do tipo. A tela de Especialidades mostra
          cada feito com a barra de progresso. Nível que você já tinha fica: os feitos valem só do próximo em
          diante.
        </div>
        <div className="mt-[.5em]">
          Além da missão, o nível custa <b>Pedras</b> daquele tipo, mais ouro. Como a Pedra só cai de POKE daquele tipo, o
          custo é calibrado por tipo — tipo raro cobra menos pedras que tipo comum, pra o esforço real ficar
          parecido:
        </div>
        <div className="mt-[.55em]">
          <CustoDaEspecialidade />
        </div>
      </WikiCard>

      <WikiCard title="Profissões">
        {`Três árvores de talentos, com ${PONTOS_POR_ARVORE} pontos cada, compradas com ouro. O preço sobe a cada ponto e conta as três árvores juntas: a primeira completa custa cerca de ${fmt.format(Math.round(CUSTO_DA_PRIMEIRA_ARVORE / 1e6))} milhões, e a segunda, bem mais.`}
        <ul className="mt-[.4em] flex flex-col gap-[.3em] pl-[1.1em]" style={{ listStyleType: 'disc' }}>
          {ARVORES.map((a) => <li key={a.id}><b>{a.nome}</b> — <span>{a.lema}</span></li>)}
          <li>Os marcos de 35%, 60% e 100% pedem a etapa completa e uma prova, e dão um título cada.</li>
          <li>Refazer uma árvore devolve 70% do ouro pago. Título de profissão vale enquanto o marco estiver ativo.</li>
          <li>Nenhum talento muda batalhas de PvP ou de ginásio.</li>
        </ul>
      </WikiCard>

      <WikiCard title="Contratos e ovos">
        No atalho <b>Contratos</b>, um mural traz <b>{CONTRATOS_POR_DIA} contratos por dia</b>, renovados à
        meia-noite (horário de Brasília). Cada contrato pede vitórias de uma espécie dos biomas que você já
        liberou e paga um <b>ovo</b> da forma base
        dessa espécie. Só contam as vitórias feitas depois que o contrato aparece. Dá para trocar os contratos
        ainda não entregues por diamantes; o preço dobra a cada troca no mesmo dia.
        <br />
        <br />
        {`Com ${POKES_PARA_CONTRATO_DE_USO} POKEs ou mais, 2 contratos do dia são de uso: vencer com um tipo ou uma família que você tem, ou limpar estágios com ${POKES_PARA_CONTRATO_DE_USO} espécies diferentes. Uma vez por dia você troca um deles por um contrato de abates, de graça.`}
        <br />
        <br />
        A raridade do contrato é a do ovo, e ovo mais raro tem mais chance de chocar um POKE de raridade
        alta, até Lendário e Mítico. O ovo só choca <b>na equipe</b> (ocupa uma das {MAX_TEAM_SIZE} vagas),
        com as vitórias da caçada; na Mochila ele espera. O POKE nasce no nível 1 com IVs de pelo menos
        {' '}{IV_MINIMO_DO_OVO}. O ovo de contrato shiny já ganho mantém 25% de chance de nascer shiny, sempre de raridade Ultra ou acima.
        <ul className="mt-[.4em] flex flex-col gap-[.2em] pl-[1.1em]" style={{ listStyleType: 'disc' }}>
          {RARIDADES_DO_OVO.map((r) => (
            <li key={r}>
              <b>{RARITIES[r].label}</b>: {ABATES_PARA_CHOCAR[r].toLocaleString('pt-BR')} vitórias para chocar ·
              {' '}{RARIDADE_AO_CHOCAR[r].legendary}% Lendário · {RARIDADE_AO_CHOCAR[r].mythic}% Mítico
            </li>
          ))}
        </ul>
      </WikiCard>

      <WikiCard title="Domínio de Espécie">
        {`Cada família evolutiva tem ${GRAUS_DO_DOMINIO.length} graus, com ${GRAUS_DO_DOMINIO.map((g) => fmt.format(g)).join(', ')} vitórias dela em campo. O inimigo precisa ter pelo menos metade do nível do seu POKE, e o baú offline não conta.`}
        <ul className="mt-[.4em] flex flex-col gap-[.3em] pl-[1.1em]" style={{ listStyleType: 'disc' }}>
          <li>{`Prêmios: ${ULTRA_BALLS_DO_DOMINIO} Ultra Balls, ${PEDRAS_DO_PREMIO} Pedras do tipo da família, um ovo Raro dela e, no último grau, o selo de família dominada.`}</li>
          <li>Os graus de todas as famílias somam numa barra da conta, que dá conquistas, títulos e molduras.</li>
          <li>POKEs lendários não têm Domínio. Acompanhe tudo no Bestiário.</li>
        </ul>
      </WikiCard>

      <WikiCard title="Prêmios de progresso">
        Na aba Objetivos da janela Missões você coleta, uma vez cada, os prêmios do que já venceu. O que você fez antes de eles existirem também vale.
        <ul className="mt-[.4em] flex flex-col gap-[.3em] pl-[1.1em]" style={{ listStyleType: 'disc' }}>
          <li>{`Estágio 10 de um bioma: um ovo Raro de lá e ${PEDRAS_DO_PREMIO} Pedras do tipo dele.`}</li>
          <li>Estágio 10 no Pesadelo: um ovo Ultra do bioma e um item segurável à sua escolha, até o degrau Raro.</li>
          <li>{`${INSIGNIAS_DA_METADE} insígnias de uma liga: um ovo Raro.`}</li>
          <li>{`Com as ${INSIGNIAS_DA_LIGA} insígnias, a Liga Regional dá 1 contrato a mais por dia e a Campeã, 1 desafio de ginásio a mais por dia. A Elite e a Lendária dão molduras, e a Mestra, um título.`}</li>
          <li>O POKE que nasce de um ovo de prêmio não pode ser vendido nem trocado.</li>
        </ul>
      </WikiCard>

      <WikiCard title="Diário, conquistas e títulos">
        <ul className="flex flex-col gap-[.3em] pl-[1.1em]" style={{ listStyleType: 'disc' }}>
          <li>
            <b>Login do mês</b> — um prêmio por dia em que você coleta. Perder um dia não zera nada, só atrasa.
          </li>
          <li>
            <b>Metas do dia</b> — {`prêmios ao chegar a ${METAS_DO_DIA.map((m) => fmt.format(m.alvo)).join(', ')} vitórias no dia. Aqui e no login saem os diamantes do jogo.`}
          </li>
          <li>
            <b>Nível de treinador</b> — {`ouro, bolas e revives em marcos a cada 5 níveis até o 100, e a cada 25 até o ${fmt.format(NIVEL_MAXIMO_DOS_MARCOS)}.`}
          </li>
          <li>
            <b>Conquistas</b> — {`${CONQUISTAS.length} no total, de bronze a platina. Conquistas, Especialidades e Profissões liberam títulos, que aparecem ao lado do seu nome.`}
          </li>
        </ul>
      </WikiCard>

      <WikiCard title="Farm offline — o baú de até 12 horas">
        Saiu do jogo com uma hunt aberta? Ela vira um <b>baú</b> que enche por até 12 horas. Ao voltar, ele aparece
        na tela: abra para receber EXP, ouro, itens e capturas.
        <ul className="mt-[.4em] flex flex-col gap-[.3em] pl-[1.1em]" style={{ listStyleType: 'disc' }}>
          <li>O baú paga metade do que o POKE que estava em campo rende naquela hunt.</li>
          <li>Ele usa suas poções e seus revives, e para de encher quando eles não bastam.</li>
          <li>Se você sair da hunt antes de fechar o jogo, não há baú.</li>
          <li>Itens seguráveis não caem no farm offline.</li>
        </ul>
      </WikiCard>

      <WikiCard title="Bestiário, Pokédex e Calculadora">
        Três telas de consulta, e cada uma responde uma pergunta diferente:
        <ul className="mt-[.4em] flex flex-col gap-[.3em] pl-[1.1em]" style={{ listStyleType: 'disc' }}>
          <li>
            <b>Pokédex</b> — toda espécie do jogo, inclusive as que você nunca viu, com fraquezas,
            resistências e <b>onde encontrar cada uma</b>. É por aqui que se decide para qual bioma ir.
          </li>
          <li>
            <b>Bestiário</b> (em Missões) — quantos você já derrotou de cada espécie, normal e shiny, com estágios de
            progresso. Hoje ele é <b>só registro</b>: os estágios não pagam recompensa nenhuma ainda, e a
            própria tela diz isso.
          </li>
          <li>
            <b>Calculadora de Força</b> (atalho no canto direito) — simula os atributos de qualquer espécie em qualquer nível, raridade e
            IV, com comparação lado a lado. Ela chama a <b>mesma função</b> que o jogo usa pra criar POKE e
            subir de nível, então o número não é estimativa.
          </li>
        </ul>
      </WikiCard>
    </div>
  )
}
