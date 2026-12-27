// Trilho de status — a UNICA superficie permanente do topo.
//
// Substitui quatro superficies que antes disputavam a mesma faixa e, em 390px,
// literalmente se cobriam: `ActivePokeCard` (esquerda), `RatesCard` (ao lado),
// `CenterBlock` (centro, que em <1140px DESCIA pra cima dos outros dois) e
// `TrainerCard` + `SideMenuColumn` (direita). Medido no aparelho: os cards da
// esquerda e da direita somavam ~450px de largura numa tela de 374px uteis, e o
// HP do POKE ficava atras da carteira.
//
// O criterio pra estar no trilho e um so: o dado muda sozinho e o jogador olha
// pra ele sem ter pedido. HP, XP, carteira. Todo o resto (local, Pokedex,
// taxas) mora atras de um toque, na gaveta de detalhes — nao porque importe
// menos, mas porque ele NAO muda entre um olhar e outro.
import { useNovidades } from '@/features/novidades/novidades'
import { NotificationBadge } from '@/components/game/NotificationBadge'
import { useEffect, useRef, useState } from 'react'
import { CaretDown, ChartLineUp, IdentificationCard, UserMinus } from '@phosphor-icons/react'
import { AvatarDoTreinador } from '@/components/shared/AvatarDoTreinador'
import { useAuthStore } from '@/stores/authStore'
import { idDoJogador } from '@/lib/modoDemo'
import { SPECIES, type PokeInstance } from '@/data/pokes'
import { spriteUrl } from '@/data/sprites'
import { faceEmocaoUrl } from '@/data/faceEmotions'
import { molduraDaRaridade } from '@/data/rarity'
import { stoneName } from '@/data/stones'
import { EscolhaDeEvolucao } from '@/components/modals/EscolhaDeEvolucao'
import {
  canEvolve, evolutionStoneRequirement, expProgressForInstance, opcoesDisponiveis,
} from '@/engine/systems/progressionSystem'
import { controller } from '@/engine/controller'
import { getPerfStats } from '@/engine/systems/farmRates'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useWorldStore } from '@/stores/worldStore'
import { usePokeProfileStore } from '@/stores/pokeProfileStore'
import { useUiStore, useDeviceMode } from '@/stores/uiStore'
import { Carteira } from '@/components/hud/Carteira'
import { CardDoTreinador } from '@/components/hud/CardDoTreinador'
import { useAcaoPendente } from '@/hooks/useAcaoPendente'
import { useFaceDoPoke } from '@/hooks/useFaceDoPoke'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { ProximoGolpe } from '@/components/shared/ProximoGolpe'
import { GameButton } from '@/components/game/controls'
import { SalaChip } from '@/components/hud/SalaChip'
import { ChipBauOffline } from '@/components/hud/ChipBauOffline'
import { ChipBonusDeRetorno } from '@/components/hud/ChipBonusDeRetorno'
import { BotaoBonusDeAtributos } from '@/components/hud/BotaoBonusDeAtributos'
import { ClimaChip } from '@/components/hud/ClimaChip'
import { useIntervalo } from '@/hooks/useIntervalo'
import { cn } from '@/lib/utils'
import { divisoriasDoHp } from '@/data/divisoriasDoHp'
import { COR_DO_RASTRO_DE_DANO } from '@/data/hpBar'

const TOTAL_ESPECIES = Object.keys(SPECIES).length

function fmtTaxa(valor: number): string {
  const abs = Math.abs(valor)
  if (abs >= 1_000_000) return `${(valor / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (abs >= 1000) return `${(valor / 1000).toFixed(1).replace(/\.0$/, '')}k`
  return String(valor)
}

export function StatusRail() {
  // 'deitado' conta como LARGO aqui, nao como celular: a tela tem 844px de
  // largura sobrando e esconder local/taxas atras de um toque so criaria um
  // toque a mais. O que falta deitado e altura, e nada do que entra na faixa
  // do meio aumenta a altura do trilho.
  const mode = useDeviceMode().mode
  const estreito = mode === 'compacto'
  const [gavetaAberta, setGavetaAberta] = useState(false)
  const [menuDoPoke, setMenuDoPoke] = useState(false)

  return (
    <div className="pointer-events-auto relative flex flex-col items-stretch">
      <div
        className={cn(
          // `overflow-hidden` e rede de seguranca, nao layout: se algum dado
          // novo (um nome de treinador longo, uma moeda de 13 digitos) estourar
          // a conta de novo, ele corta em vez de deixar o avatar sair da tela.
          'journey-status-rail vidro relative z-[59] flex items-center gap-[.5em] overflow-hidden rounded-[1.1em] py-[.35em] pr-[.4em] pl-[.35em]',
          estreito && 'journey-status-mobile',
        )}
      >
        {!estreito && <span className="journey-brand" role="img" aria-label="Poké Bola — ícone do jogo" />}
        <FacePoke aberto={menuDoPoke} onToggle={() => setMenuDoPoke((v) => !v)} />
        <VitaisPoke />
        {/* O contexto fica centralizado abaixo; a sobra mantém a carteira na borda. */}
        <div className="journey-header-space min-w-0 flex-1" />
        <BotaoDetalhes aberta={gavetaAberta} onToggle={() => setGavetaAberta((v) => !v)} />
        {estreito ? <TreinadorNoCabecalho /> : <CardDoTreinador />}
      </div>

      {/* Fora do trilho: ele corta o que transborda. */}
      {menuDoPoke && <MenuDoPokeEmCampo onFechar={() => setMenuDoPoke(false)} />}

      {/* Bônus no centro do cabeçalho (12/12/2026): na coluna de baixo ele cobria
          o rótulo "Especialidades e melhorias". Fica FORA do trilho porque o
          trilho corta o que transborda (overflow-hidden) e cortaria o tooltip. */}
      {!estreito && (
        <div className="pointer-events-none absolute inset-y-0 left-1/2 z-[60] flex -translate-x-1/2 items-center [&>*]:pointer-events-auto">
          <BotaoBonusDeAtributos centralizado />
        </div>
      )}

      {/* Conteúdo contextual nunca participa da altura da âncora da equipe. */}
      <div className="journey-status-extra pointer-events-none absolute top-full z-[21] flex flex-col gap-[4px] [&>*]:pointer-events-auto"
        style={{ left: 'var(--journey-side-clearance, 0px)', right: '60px', paddingTop: 'calc(var(--journey-details-offset, 0px) + 4px)' }}>
        {gavetaAberta && <GavetaDetalhes comTreinador={estreito} />}
        <ChipEvolucao />
        <ChipBauOffline />
        <ChipBonusDeRetorno />
      </div>
    </div>
  )
}

function TreinadorNoCabecalho() {
  const meuId = useAuthStore((s) => idDoJogador(s.user?.id))
  const nome = useGameStateStore((s) => s.trainer.name)
  const abrirPerfil = useUiStore((s) => s.setPerfilOpen)
  const novidadesDoPerfil = useNovidades().perfil.length
  return (
    <div className="journey-trainer-inline flex shrink-0 items-center gap-[6px]">
      <Carteira abreviada />
      <button type="button" data-keep-open aria-label={`Perfil do treinador: ${nome}`}
        onClick={() => abrirPerfil(true)}
        className="relative cursor-pointer">
        <NotificationBadge ponto count={novidadesDoPerfil} titulo="Título ou skin novo no perfil" />
        <AvatarDoTreinador userId={meuId} tamanho={2.5} nome={nome} className="border-2 border-menu-line"
          style={{ width: 'var(--journey-portrait-size, 2.5em)', height: 'var(--journey-portrait-size, 2.5em)' }} />
      </button>
    </div>
  )
}

// --- POKE em campo -----------------------------------------------------------
// FONTE DE HP/EXP: `worldStore.player.poke`, nao `gameStateStore.team`. Durante
// a hunt o HP muda a cada tick no worldStore e so volta pro gameState de tempos
// em tempos — ler do save mostra HP defasado no meio do combate.
function usePokeAtivo(): PokeInstance | null {
  const worldPoke = useWorldStore((s) => s.player?.poke ?? null)
  const teamPoke = useGameStateStore((s) => s.team[s.activeIndex] ?? null)
  return worldPoke ?? teamPoke
}

// A ARTE muda com o estado do POKE — dor, tontura, sono, comemoracao (ver
// data/faceEmotions.ts). O trilho ja dizia HP/status em barra e selo; a face
// existe pra dizer a mesma coisa sem exigir leitura, e um retrato fixo era a
// unica peca do trilho que nao respondia a nada.
function FacePoke({ aberto, onToggle }: { aberto: boolean; onToggle: () => void }) {
  const poke = usePokeAtivo()
  const face = useFaceDoPoke(poke)
  if (!poke) return null
  const species = SPECIES[poke.speciesId]
  if (!species) return null
  // `faceEmocaoUrl` ja cai na face neutra quando a especie nao tem a expressao,
  // entao o `??` aqui so cobre especie sem retrato NENHUM.
  const url = faceEmocaoUrl(poke.speciesId, poke.isShiny, face) ?? spriteUrl(poke.speciesId, poke.isShiny)
  const moldura = molduraDaRaridade(poke)
  return (
    <button
      type="button"
      data-keep-open
      data-poke-em-campo
      aria-label={`Opções de ${species.name}`}
      aria-haspopup="menu"
      aria-expanded={aberto}
      onClick={onToggle}
      data-raridade={moldura['data-raridade']}
      // A raridade vira a MOLDURA em vez de um selo de texto ao lado do nome:
      // no trilho de uma linha nao ha largura pra "MYTHIC" escrito, e a cor
      // carrega a mesma informacao de relance.
      className="journey-poke-face moldura-raridade shrink-0 cursor-pointer rounded-[.6em] [--mr-largura:3px]"
      style={{ width: 'var(--journey-portrait-size, 2.5em)', height: 'var(--journey-portrait-size, 2.5em)' }}
    >
      {url && <img src={url} alt="" className="h-full w-full object-cover [image-rendering:pixelated]" />}
    </button>
  )
}

/** Perfil ou retirar da equipe, ao tocar no retrato do POKE em campo. */
function MenuDoPokeEmCampo({ onFechar }: { onFechar: () => void }) {
  const poke = usePokeAtivo()
  const showProfile = usePokeProfileStore((s) => s.showProfile)
  // Com um POKE so nao ha quem entre no lugar: o motor recusa.
  const unico = useGameStateStore((s) => s.team.length <= 1)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const fora = (e: PointerEvent) => {
      const alvo = e.target as Element
      if (ref.current?.contains(alvo) || alvo.closest('[data-poke-em-campo]')) return
      onFechar()
    }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onFechar() }
    document.addEventListener('pointerdown', fora)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', fora); document.removeEventListener('keydown', esc) }
  }, [onFechar])
  const species = poke && SPECIES[poke.speciesId]
  if (!poke || !species) return null
  const item = 'flex min-h-[max(2.4em,36px)] w-full items-center gap-[.4em] rounded-[.35em] px-[.5em] text-left text-[.78em] hover:bg-n800 disabled:opacity-50'
  return (
    <div ref={ref} role="menu" data-appearance="journey" data-keep-open
      className="absolute top-full left-[.4em] z-[61] w-max rounded-[.5em] border border-menu-line bg-menu-paper p-[.3em] shadow-xl">
      <button type="button" role="menuitem" className={item} onClick={() => { onFechar(); showProfile(poke, species, undefined, useGameStateStore.getState().team) }}>
        <IdentificationCard /> Perfil
      </button>
      <button type="button" role="menuitem" disabled={unico} className={cn(item, 'text-bad')}
        onClick={() => { onFechar(); controller.removeFromTeam(poke.uid) }}>
        <UserMinus /> Retirar da equipe
      </button>
      {unico && <p className="px-[.5em] pb-[.3em] text-[.68em] text-menu-muted">A equipe precisa de pelo menos 1 POKE.</p>}
    </div>
  )
}

function VitaisPoke() {
  const poke = usePokeAtivo()
  const fainted = useWorldStore((s) => s.player?.fainted ?? false)
  const statusVolatil = useWorldStore((s) => (
    s.player && poke && s.player.poke.uid === poke.uid ? s.player.statusVolatil : null
  ))
  if (!poke) return null
  const species = SPECIES[poke.speciesId]
  if (!species) return null

  const hpPct = Math.max(0, Math.min(100, (poke.hp / poke.stats.hp) * 100))
  const progress = expProgressForInstance(poke, species)
  const expPct = Math.max(0, Math.min(100, (progress.into / progress.needed) * 100))
  const hpBaixo = hpPct < 30

  // O NUMERO nao arredonda igual a barra (PH-157). `Math.round` mentiria nas
  // duas pontas que mais importam: com 4 de 900 de HP ele escreve `0%` num POKE
  // que esta VIVO, e com 897 de 900 escreve `100%` num POKE que ja levou dano.
  // Nos dois casos o jogador le o oposto do que precisa decidir.
  //
  // `floor` resolve a ponta de cima (897/900 vira 99%) e o piso de 1 resolve a
  // de baixo — `0%` fica reservado pro POKE caido de verdade, que e a unica
  // situacao em que ele e a informacao certa.
  const hpNumero = poke.hp > 0 ? Math.max(1, Math.floor(hpPct)) : 0

  return (
    // Mobile: journey-status-mobile reduz a barra para reservar foto/nome do treinador.
    // LARGURA FIXA (PH-157), e nao mais uma coluna elastica entre piso e teto.
    //
    // Antes daqui saiam `min-w-[min(9em,34vw)] max-w-[14em] flex-1`, e esta era
    // a UNICA `flex-1` do trilho com conteudo: entre o piso e o teto, toda
    // largura que um IRMAO ganhava ou perdia saia daqui. Barra que muda de
    // tamanho sozinha e ruim de ler de relance, que e a unica coisa que ela
    // precisa fazer.
    //
    // Quem mexia, e a resposta NAO e o que parece: os irmaos sao `FacePoke`, o
    // vao vazio, a `Carteira`, o `BotaoDetalhes` e — no modo amplo —
    // `ResumoLocal` e `TaxasInline`. A que muda sozinha DURANTE o jogo e a
    // Carteira, porque ela imprime o ouro e o numero troca de largura com o
    // valor.
    //
    // Selo de status, selo `KO` e nome da especie NAO entram nessa conta, por
    // mais que pareca: os tres vivem DENTRO desta coluna, na linha do nome, e
    // disputam com o nome (que trunca) — nunca com a barra. Escrito aqui porque
    // a primeira versao deste comentario culpava justamente os tres, e mandava
    // o leitor procurar `StatusBadge` entre os irmaos, onde ele nao esta
    // (PH-160).
    //
    // Medido a 600px de viewport, forcando a largura da Carteira de 60 a 220px:
    // a coluna ia de 221,2px a 144px no layout antigo — 77,2px de amplitude — e
    // fica em 204px fixos com esta versao. A 1280px eram 66,6px de amplitude.
    // O numero esta aqui pra impedir que alguem "otimize" isto de volta.
    //
    // `min(14em, 34vw)` e FIXO PARA UMA DADA TELA, nao fixo em pixel absoluto —
    // e a distincao importa. Os dois numeros sao herdados de PH-54 e foram
    // MEDIDOS:
    //
    //  - `34vw` e o valor em que o conteudo do trilho cabe inteiro num aparelho
    //    de 320px. Com `14em` secos, os 224px mais os vizinhos de tamanho fixo
    //    estouram a caixa e quem sai pela borda e o avatar do treinador. Em
    //    320px este `min` da 108,8px — exatamente o piso que valia antes.
    //  - `14em` e onde a barra ja diz "esta acabando" sem ajuda; acima disso a
    //    largura extra nao acrescenta informacao. O trilho vai ate 64em
    //    (features/game/HudLayer.tsx), entao sem teto ela esticaria por 600px+.
    //
    // A sobra continua virando o vao antes do grupo da direita (o `flex-1`
    // vazio no trilho) — por isso tirar o `flex-1` daqui nao descola a carteira
    // da borda.
    // PH-193 (item 4): a largura fixa desceu do BLOCO pra BARRA.
    //
    // O conserto do PH-157 esta certo e continua inteiro — a barra segue com
    // `min(14em,34vw)` fixo, pelos mesmos motivos medidos acima. O efeito
    // colateral que ninguem viu na epoca foi outro: como a largura fixa estava
    // no bloco INTEIRO, a linha do nome herdava o mesmo teto e truncava junto.
    // Em 390px saia `Charmele…` com ~200px de vao vazio sobrando na mesma
    // linha, entre o `42%` e a carteira — o nome cortava por causa de um limite
    // que existia pra proteger a BARRA, nao ele.
    //
    // Agora o bloco cresce com o nome ate um teto proprio e a sobra vira o
    // mesmo `flex-1` vazio de antes; a barra nao muda de tamanho em nenhum dos
    // dois casos, que e a unica coisa que o PH-157 pediu.
    <div className="journey-vitals flex min-w-0 max-w-[min(22em,52vw)] shrink-0 flex-col gap-[.18em]">
      {/* Teto proprio da linha do nome: sem ele, uma especie de nome longo
          empurraria a carteira pra fora em tela estreita. Medido — ver o
          comentario do bloco das porcentagens. */}
      <div className="flex min-w-0 max-w-[min(22em,52vw)] items-center gap-[.35em] text-[.82em] leading-none">
        <span className={cn('truncate font-medium', poke.isShiny && 'text-shiny')}>
          {poke.isShiny && '✨'}{species.name}
        </span>
        <span className="shrink-0 text-[.85em] text-n400">Lv {poke.level}</span>
        {fainted && <span className="shrink-0 text-[.85em] font-medium text-bad">KO</span>}
        <StatusBadge status={poke.status} />
        <StatusBadge status={statusVolatil} />
      </div>
      {/* As duas porcentagens (PH-157), a pedido do usuario. A versao anterior
          nao trazia numero nenhum, com o argumento de que o valor exato so
          importa com o jogador ja olhando o perfil — decisao revertida aqui de
          proposito, pra ninguem "corrigir" de volta depois.

          O rotulo tem largura RESERVADA (`w-[2.4em]`) e `tabular-nums`. Sem os
          dois ele viraria a proxima fonte de tremida: `7%` e `100%` tem
          larguras diferentes, e a barra ao lado e quem pagaria a diferenca a
          cada tick de dano — reintroduzindo, pelo rotulo novo, exatamente o
          defeito que esta issue veio tirar. */}
      <div className="flex items-center gap-[.3em]">
        {/* A largura fixa mora AQUI agora (PH-193): na barra, que e o que o
            PH-157 protegeu. Antes ela era `flex-1` dentro de um bloco fixo, o
            que dava no mesmo enquanto o vizinho da direita nao mudava — mas
            fazia qualquer coluna nova de rotulo sair do tamanho da barra. */}
        <div className="journey-vitals-bars flex w-[min(14em,34vw)] shrink-0 flex-col gap-[.12em]">
          <Barra pct={hpPct} altura=".34em" cor={hpBaixo ? 'var(--color-hp-low)' : 'var(--color-hp)'} hpMaximo={poke.stats.hp} />
          <Barra pct={expPct} altura=".18em" cor="var(--color-exp)" />
        </div>
        {/* ROTULO EM CADA PORCENTAGEM (PH-193, item 3). Eram dois numeros
            empilhados em `.6em`, sem nada dizendo qual era HP e qual era XP —
            `42%` em cima de `0%` nao se explica sozinho, e a ordem so e obvia
            pra quem ja sabe.
            `justify-between` mantem o numero encostado a direita e o rotulo a
            esquerda; a largura continua RESERVADA e `tabular-nums`, entao `7%`
            e `100%` seguem ocupando o mesmo espaco e a tremida que o PH-157
            tirou nao volta pela porta do rotulo. */}
        <div className="w-[3.9em] shrink-0 text-[.6em] leading-[1.5] tabular-nums text-n400">
          <div className={cn('flex justify-between gap-[.3em]', hpBaixo && 'text-bad')}>
            <span className="font-medium">HP</span>
            <span>{hpNumero}%</span>
          </div>
          {/* EXP nao usa o piso de 1: `0%` logo depois de subir de nivel e o
              dado certo, e nao um POKE morto. */}
          <div className="flex justify-between gap-[.3em]">
            <span className="font-medium">XP</span>
            <span>{Math.floor(expPct)}%</span>
          </div>
        </div>
      </div>
      <ProximoGolpe poke={poke} species={species} />
    </div>
  )
}

// Divisorias por quantidade de HP, estilo LoL — mesma regra da barra no canvas
// (data/divisoriasDoHp.ts). A largura real da barra varia com o layout; esta
// estimativa so decide quando afinar os riscos finos.
const LARGURA_ESTIMADA_DA_BARRA_PX = 140

// Volume da barra de HP (mesma ideia do canvas, data/hpBar.ts#tonsDaBarraDeHp):
// brilho em cima, sombra embaixo e um fio de luz na primeira linha.
const volumeDaBarra = (cor: string) =>
  `linear-gradient(to bottom, color-mix(in srgb, ${cor} 55%, white) 0%, ${cor} 45%, color-mix(in srgb, ${cor} 60%, black) 100%)`

function Barra({ pct, altura, cor, hpMaximo }: { pct: number; altura: string; cor: string; hpMaximo?: number }) {
  const ehHp = hpMaximo != null
  const riscos = hpMaximo ? divisoriasDoHp(hpMaximo, LARGURA_ESTIMADA_DA_BARRA_PX) : []
  return (
    <span className="relative block w-full overflow-hidden rounded-full bg-n800" style={{ height: altura }}>
      {ehHp && (
        // Rastro do dano: o pedaco que acabou de sair fica claro e escoa
        // depois da barra (transicao com atraso). Cura: fica escondido atras.
        <span
          aria-hidden="true"
          data-rastro-do-hp
          className="absolute inset-y-0 left-0 rounded-full transition-[width] delay-[350ms] duration-[450ms] ease-out"
          style={{ width: `${pct}%`, background: COR_DO_RASTRO_DE_DANO }}
        />
      )}
      <span
        className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-200"
        style={ehHp
          ? { width: `${pct}%`, background: volumeDaBarra(cor), boxShadow: 'inset 0 1px 0 rgba(255,255,255,.45)' }
          : { width: `${pct}%`, background: cor }}
      />
      {riscos.map(({ posicao, forte }) => (
        <span
          key={posicao}
          aria-hidden="true"
          data-divisoria-do-hp={forte ? 'forte' : 'fina'}
          className="pointer-events-none absolute top-0 w-px"
          style={{ left: `${posicao * 100}%`, height: forte ? '100%' : '50%', background: forte ? 'rgba(0,0,0,.75)' : 'rgba(0,0,0,.45)' }}
        />
      ))}
    </span>
  )
}

// --- carteira e treinador ----------------------------------------------------
// Carteira e perfil compartilham o cabeçalho do Pokémon em todos os regimes.
// A coluna lateral contém apenas os atalhos, sem duplicar foto/nome.

// --- gaveta de detalhes ------------------------------------------------------
function BotaoDetalhes({ aberta, onToggle }: { aberta: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      data-keep-open
      aria-label={aberta ? 'Esconder detalhes' : 'Mostrar detalhes'}
      aria-expanded={aberta}
      onClick={onToggle}
      // `alvo-estendido`: a seta e estreita de proposito (esticar engordaria o
      // trilho inteiro), entao quem cresce no toque e so a area.
      className="alvo-estendido relative flex h-[1.9em] w-[1.5em] shrink-0 cursor-pointer items-center justify-center rounded-[.4em] text-n400"
    >
      <CaretDown className={cn('transition-transform duration-150', aberta && 'rotate-180')} />
    </button>
  )
}

function useTaxas() {
  const perfStats = useGameStateStore((s) => s.perfStats)
  // O denominador e tempo decorrido: ele avanca sozinho mesmo sem nenhum abate,
  // entao o valor precisa ser recalculado no relogio, nao no estado.
  useIntervalo(1000)
  return getPerfStats({ perfStats } as Parameters<typeof getPerfStats>[0])
}

/**
 * A faixa central do trilho (PH-272): a sala, ou o nome do lugar quando nao ha
 * sala.
 *
 * NUNCA OS DOIS, E NUNCA NENHUM — e o ponto deste componente.
 *
 *  - Os dois juntos seriam duas respostas pra mesma pergunta ("onde estou"), com
 *    o nome da hunt repetindo o que o sub-bioma ja diz melhor.
 *  - Nenhum deixaria um buraco no meio do trilho justamente no Hospital, que e
 *    onde o jogador para pra ler a tela. O criterio de aceite da issue pede
 *    exatamente isso.
 *
 * O nome do lugar era um bloco proprio encostado a direita, entre o vao e as
 * taxas (`ResumoLocal`). Ele existia porque em hunt de BOSS nao ha chip de sala
 * e o jogador ficaria sem saber onde esta — essa razao continua valendo, e por
 * isso ele nao sumiu: virou o outro lado deste `if`.
 */
export function ContextoDaHunt() {
  const { compacto } = useDeviceMode()
  const temSala = useWorldStore((s) => s.sala != null)
  const huntName = useWorldStore((s) => s.mapDef?.name ?? 'Hospital')
  return (
    // PH-285: O CLIMA VEIO PRA CA. Ele tinha ficado sozinho na fileira de chips
    // abaixo do cabecalho — que e o meio do campo de jogo — depois que a sala
    // subiu pro trilho (PH-272) e o chip do Lure saiu (PH-279). Sobrou boiando
    // em cima do cenario, sem nada em volta que justificasse aquele lugar.
    //
    // Aqui ele fica junto da informacao irma: "que sala e esta" e "que tempo faz
    // nela" respondem a mesma pergunta, e o vao central e o unico lugar do
    // trilho que cresce com a sobra de largura (ver o comentario do vao). Em
    // hunt sem salas — BOSS, Lance, a inicial — o nome da hunt ocupa o lugar do
    // chip e o clima continua ao lado.
    //
    // `min-w-0` nos dois: o nome do sub-bioma trunca em vez de empurrar o clima
    // pra fora, que e a regra que o trilho segue desde a PH-157.
    <div className="journey-field-chip flex min-h-[44px] w-fit min-w-0 max-w-full items-center gap-[.35em] rounded-[.5em] px-[.4em]">
      {temSala
        ? <SalaChip embutido resumo={compacto} />
        : <div className="min-w-0 max-w-[12em] truncate text-center text-[.72em] text-n300">{huntName}</div>}
      <ClimaChip embutido soIcone={compacto} />
    </div>
  )
}

// PH-279: `TaxasInline` saiu daqui. As taxas viraram `TaxasNoCanto`, ancorada no
// canto inferior direito — o trilho nao mostra mais nenhuma delas. A grade de
// quatro na gaveta (logo abaixo) continua igual, e continua sendo o lugar onde
// `Shinys` aparece.

function GavetaDetalhes({ comTreinador }: { comTreinador: boolean }) {
  const meuId = useAuthStore((s) => idDoJogador(s.user?.id))
  const stats = useTaxas()
  const abrirAnalyzer = useUiStore((s) => s.setAnalyzerOpen)
  const setPerfilOpen = useUiStore((s) => s.setPerfilOpen)
  const novidadesDoPerfil = useNovidades().perfil.length
  const trainer = useGameStateStore((s) => s.trainer)
  const pokedexKills = useGameStateStore((s) => s.pokedexKills)
  const huntName = useWorldStore((s) => s.mapDef?.name ?? 'Hospital')
  const registradas = Object.keys(pokedexKills).length

  return (
    <div className="vidro flex flex-col gap-[.45em] rounded-[.9em] px-[.8em] py-[.6em] text-[.78em]">
      <div className="flex items-baseline justify-between gap-[.6em]">
        <span className="truncate font-medium text-n100">{huntName}</span>
        <span className="shrink-0 text-n400">Pokédex <b className="font-medium text-n200">{registradas}/{TOTAL_ESPECIES}</b></span>
      </div>
      {comTreinador && (
        <GameButton
          variant="secondary"
          data-keep-open
          block
          className="relative justify-between"
          onClick={() => setPerfilOpen(true)}
        >
          <NotificationBadge ponto count={novidadesDoPerfil} titulo="Título ou skin novo no perfil" />
          {/* PH-548: a foto de perfil tambem na gaveta (largura estreita). */}
          <span className="flex items-center gap-[.4em]"><AvatarDoTreinador userId={meuId} tamanho={1.4} /> {trainer.name}</span>
          <span className="text-n400">Lv {trainer.level}</span>
        </GameButton>
      )}
      <div className="grid grid-cols-4 gap-[.3em] text-center text-[.85em]">
        <Taxa rotulo="Gold/h" valor={fmtTaxa(stats.goldPerHour)} cor="var(--color-gold)" />
        <Taxa rotulo="XP/h" valor={fmtTaxa(stats.xpPerHour)} />
        <Taxa rotulo="Mobs/h" valor={String(stats.mobsPerHour)} />
        <Taxa rotulo="Shinys" valor={String(stats.shinys)} cor="var(--color-shiny)" />
      </div>
      <div className="flex gap-[.4em]">
        <GameButton
          variant="secondary"
          data-keep-open
          className="flex-1 justify-center"
          onClick={() => abrirAnalyzer(true)}
        >
          <ChartLineUp /> Hunt Analyzer
        </GameButton>
        {/* Resetar fica separado do resto: ele descarta a amostra inteira e nao
            pode dividir area de toque com "ver detalhes". */}
        <GameButton
          variant="ghost"
          className="shrink-0 justify-center"
          onClick={() => controller.resetPerfStats()}
        >
          Resetar
        </GameButton>
      </div>
    </div>
  )
}

function Taxa({ rotulo, valor, cor }: { rotulo: string; valor: string; cor?: string }) {
  return (
    <div className="flex flex-col gap-[.1em] rounded-[.5em] bg-menu-wash py-[.3em]">
      <span className="text-[.8em] text-n500">{rotulo}</span>
      <b className="font-medium tabular-nums" style={cor ? { color: cor } : undefined}>{valor}</b>
    </div>
  )
}

// --- evolucao ----------------------------------------------------------------
// Fora do trilho, como chip proprio: a acao aparece poucas vezes na vida de um
// POKE e some de novo. Dentro do trilho ela roubaria largura permanente de HP e
// carteira pra ficar 99% do tempo invisivel.
function ChipEvolucao() {
  const poke = usePokeAtivo()
  const acao = useAcaoPendente()
  // PH-139: aberto quando a especie tem mais de um destino. Hook antes de
  // qualquer `return` — a ordem dos hooks nao pode depender de condicao.
  const [escolhendo, setEscolhendo] = useState(false)
  if (!poke) return null
  const species = SPECIES[poke.speciesId]
  if (!species || !canEvolve(poke, species)) return null
  const opcoes = opcoesDisponiveis(poke, species)
  const stoneReq = evolutionStoneRequirement(species, opcoes[0])
  const pending = acao.isPending(`evo:${poke.uid}`)
  const evoluir = (alvo?: string) => {
    setEscolhendo(false)
    void acao.run(`evo:${poke.uid}`, () => controller.evolvePoke(poke.uid, alvo))
  }
  return (
    <>
    {escolhendo && (
      <EscolhaDeEvolucao
        poke={poke}
        opcoes={opcoes}
        requisito={(o) => evolutionStoneRequirement(species, o)}
        onEscolher={evoluir}
        onCancelar={() => setEscolhendo(false)}
      />
    )}
    <button
      type="button"
      data-keep-open
      disabled={pending}
      onClick={() => (opcoes.length > 1 ? setEscolhendo(true) : evoluir())}
      className="vidro-flutua alvo-toque flex cursor-pointer items-center justify-center gap-[.4em] self-start rounded-full border-gold px-[.9em] py-[.35em] text-[.8em] font-medium text-gold disabled:opacity-50"
    >
      ✨ {opcoes.length > 1
        ? 'Evoluir…'
        : stoneReq ? `Evoluir (${stoneReq.count}x ${stoneName(stoneReq.type)})` : 'Evoluir'}
    </button>
    </>
  )
}
