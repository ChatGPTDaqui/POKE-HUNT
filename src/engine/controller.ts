// Acoes que a UI chama (o  do main.js original).
//
// Tudo aqui toca as stores do navegador. O nucleo de simulacao vive em
// simulation.ts justamente pra poder rodar headless no servidor sem arrastar
// isto junto — ver a nota de topo de la.
import { useCenaStore } from '@/stores/cenaStore'
import { SPECIES, createPokeInstance, type PokeInstance } from '@/data/pokes'
import { getItem } from '@/data/items'
import { evolvePokeInstance } from './systems/progressionSystem'
import { resetStats } from './systems/farmRates'
import { isDead, heal, VFX_CURA_DURACAO } from './entity'
import {
  buildHospitalWorld, buildMapWorld, shinyPrefix, syncActivePokeToGameState,
  STARTER_LEVEL, STARTER_IVS, STARTER_RARITY,
} from './simulation'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useWorldStore } from '@/stores/worldStore'
import { useUltimaHuntStore } from '@/stores/ultimaHuntStore'
import { useToastStore } from '@/stores/toastStore'
import { usePassosStore } from '@/stores/passosStore'
import { STARTER_HUNT_ID } from '@/data/huntSpawnOverrides'
import { useCutsceneStore } from '@/stores/cutsceneStore'
import { useRendererStore } from '@/stores/rendererStore'
import { preloadEspecies, preloadHunt, preloadArteDeCena, aquecerHuntEmSegundoPlano, pararAquecimento } from '@/data/preload'
import { getMap } from '@/data/maps'
import type { Point } from './types'
import { apagarTodosOsEstagios, limparEfeitosAoDesmaiar } from './systems/statusSystem'
import { pedirAcao, abrirSessaoDeHunt, fecharSessaoDeHunt } from '@/data/remote/autoridade'
import { servidorAtivo } from '@/data/remote/servidor'

/**
 * Aviso de "seu POKE ja passou do teto desta hunt" (PH-208), ou `null` quando
 * o nivel ainda cabe na faixa (ou a hunt nao tem faixa conhecida).
 *
 * Puro de proposito: o disparo mora em `enterMap`, que roda uma vez por sessao
 * de hunt, mas o gatilho (`level > levelRange[1]`) e testavel sozinho, sem
 * servidor. `levelRange[1]` e o teto nominal da hunt — a janela por sala
 * (`salaSystem.janelaDaSala`) afunda a partir dele, entao passar do teto
 * nominal ja significa que nenhuma sala rende XP cheio.
 */
export function avisoDeTetoDeHunt(pokeLevel: number, mapId: string, novato = false): string | null {
  // FTUE (05/12/2026): o inicial nasce Lv 5 e a Rota 46 vai ate Lv 3. Sem esta
  // excecao, o primeiro segundo de jogo do novato era um aviso mandando sair do
  // "Comece aqui". Enquanto os quatro primeiros Primeiros Passos nao foram
  // coletados, a Rota 46 e o lugar certo, com ou sem XP cheio.
  if (novato && mapId === STARTER_HUNT_ID) return null
  const teto = getMap(mapId)?.levelRange[1]
  if (teto == null || pokeLevel <= teto) return null
  return `Seu POKE (Lv ${pokeLevel}) já passou do teto desta hunt (Lv ${teto}). `
    + 'O XP daqui pra frente rende pouco — troque de hunt ou leve um POKE mais fraco.'
}

export const controller = {
  returnToHospital(hospitalSpot: Point): void {
    const gameState = useGameStateStore.getState()
    // PH-400: o resto da fila de aquecimento e arte de um bioma que o jogador nao
    // esta mais vendo. Continuar baixando competiria com a cena que ele ESTA
    // esperando na tela.
    pararAquecimento()
    void fecharSessaoDeHunt()
    gameState.setCurrentMapId(null)
    const world = buildHospitalWorld(gameState.team[gameState.activeIndex] || null, hospitalSpot, useWorldStore.getState())
    useWorldStore.getState().setWorld(world)
  },

  // Devolve se o jogador REALMENTE entrou. Assincrona de proposito: a sessao
  // precisa ser aceita pelo servidor ANTES de trocar a cena.
  //
  // Antes isto era `void abrirSessaoDeHunt(...)` e a cena trocava sem esperar.
  // O resultado era o pior dos dois mundos: com o servidor recusando (hunt
  // trancada, POKE que nao e da equipe, sessao invalida), o jogador entrava,
  // via o combate rodando na tela e nao ganhava nada — sem nenhum aviso, porque
  // a simulacao local continua desenhando normalmente. Um erro que so aparece
  // como "o jogo parou de dar ouro".
  // `silencioso` desliga os TRES avisos deste caminho (slot vazio, POKE caido,
  // recusa do servidor). Existe pro unico chamador que nao nasce de um clique:
  // a reentrada automatica na hunt no boot (PH-93, features/game/bootDaSessao).
  // Ali o jogador nao pediu nada, cair no Hospital ja e o estado seguro, e um
  // toast de erro sobre acao que ninguem disparou so ensina a ignorar toast.
  //
  // `retomando` (PH-266) e a outra metade da mesma condicao: esta entrada e a
  // reentrada do boot, e nao um clique em "Entrar". Ela viaja ate o servidor,
  // que a usa pra herdar a sala em que a hunt parou em vez de recomecar no
  // ciclo 1, sala 1.
  async enterMap(mapId: string, opcoes?: { silencioso?: boolean; retomando?: boolean }): Promise<boolean> {
    const avisar = !opcoes?.silencioso
    const gameState = useGameStateStore.getState()
    const activePoke = gameState.team[gameState.activeIndex]
    // Slot ativo vazio. Era um `return false` MUDO, e custou uma sessao inteira
    // de diagnostico: o botao "Entrar" simplesmente nao fazia nada — sem aviso,
    // sem request, sem erro no console —, e a leitura obvia era "o clique nao
    // esta registrando". Acontece quando `activeIndex` aponta pra um slot que
    // deixou de existir (POKE vendido, liberado, ou o time reordenado por outra
    // aba), e o HUD nao denuncia porque ele desenha o POKE do `worldStore`, que
    // ainda tem o antigo em memoria.
    if (!activePoke) {
      if (avisar) {
        useToastStore.getState().pushToast(
          'Nenhum POKE selecionado na equipe. Abra Equipe e coloque um em campo.', 'error', 'world',
        )
      }
      return false
    }
    // POKE caido nao luta, e uma cacada com ele so queima o relogio: a simulacao
    // para no primeiro passo e cada flush credita o intervalo por 0,1 segundo de
    // jogo. O servidor tambem recusa (defesa em profundidade), mas aqui a
    // resposta e imediata e diz o que fazer.
    if (activePoke.hp <= 0) {
      if (avisar) {
        useToastStore.getState().pushToast(
          'Seu POKE está desmaiado. Cure na Enfermeira antes de caçar.', 'error', 'world',
        )
      }
      return false
    }
    // A CUTSCENE ABRE AQUI, DEPOIS DAS DUAS GUARDAS LOCAIS (PH-471).
    //
    // As duas acima recusam sem tocar na rede e ja avisam por toast — abrir uma
    // tela de carregamento pra fecha-la no mesmo tick seria um flash preto sem
    // motivo. Daqui pra baixo a entrada e uma espera de verdade: round-trip a
    // Edge mais `preloadHunt`, com teto de TETO_DE_CARREGAMENTO_MS.
    //
    // O `finally` fecha em TODO caminho, e isso e o ponto: a entrada pode ser
    // recusada pelo servidor (hunt trancada, POKE que nao e da equipe, sessao
    // invalida) ou estourar por rede, e sem ele o jogador ficaria olhando uma
    // tela de carregamento que nao carrega nada — sem botao, porque a cutscene
    // engole o clique de proposito.
    const doMapa = getMap(mapId)
    // A CUTSCENE ABRE PRIMEIRO, E A ARTE AQUECE EM PARALELO (PH-486).
    //
    // A PH-483 fazia o contrario — `await preloadArteDeCena(...)` ANTES do
    // `abrir()` —, e QA ao vivo com Slow 3G mostrou o preco: ate 15 segundos
    // olhando um botao escrito "Entrando...", sem tela de carregamento nenhuma,
    // e so entao a cena abrindo com o teto da PH-484 ja correndo.
    //
    // Foi uma troca de defeito por defeito: matou "o letreiro aparece antes da
    // imagem" e criou "espera sem feedback", que e pior — some com a unica coisa
    // que dizia ao jogador que algo estava acontecendo.
    //
    // E O AQUECIMENTO NUNCA FOI O QUE GARANTIA A PROMESSA DA PH-483. Quem
    // garante e o gate dentro de `CutsceneDeArea`, que so revela o letreiro
    // quando a imagem decodifica. Este aquecimento so antecipava o caso comum
    // (arte ja em cache, em que ele resolve no mesmo tick), e no caso raro
    // (rede lenta) era exatamente ele que estragava.
    //
    // Sem `await` de propósito: o download continua, e a cena o consome pelo
    // `<img>` dela quando chegar.
    void preloadArteDeCena(doMapa?.bg?.image)
    const idDaCutscene = useCutsceneStore.getState().abrir({
      arte: doMapa?.bg?.image ?? null,
      corDeFundo: doMapa?.bg?.primary ?? '#0b0b12',
      titulo: doMapa?.name ?? 'Nova área',
      subtitulo: doMapa ? `Lv ${doMapa.levelRange[0]}-${doMapa.levelRange[1]}` : null,
    })
    try {
      return await this.entrarDeFato(mapId, activePoke, avisar, opcoes?.retomando ?? false)
    } finally {
      useCutsceneStore.getState().fechar(idDaCutscene)
    }
  },

  /**
   * O corpo da entrada, separado so pra o `finally` da cutscene cobrir todos os
   * `return` sem repetir o fechamento em cada um (PH-471). Nao ha regra nova
   * aqui — a ordem dos passos e a mesma de antes.
   */
  async entrarDeFato(
    mapId: string,
    activePoke: PokeInstance,
    avisar: boolean,
    retomando: boolean,
  ): Promise<boolean> {
    const gameState = useGameStateStore.getState()
    const sessao = await abrirSessaoDeHunt(mapId, activePoke.uid, {
      avisarErro: avisar, retomando,
    })
    if (!sessao.ok) return false
    // Arte de TODA especie do pool na memoria antes de a cena aparecer — senao o
    // primeiro encontro com cada uma pisca sem sprite enquanto o PNG baixa (ver
    // data/preload.ts). Tem teto de tempo proprio, entao rede ruim atrasa a
    // entrada mas nunca a impede. Depois da sessao ja estar aceita de proposito:
    // se o servidor recusar, nao ha por que gastar banda.
    const time = useGameStateStore.getState().team
    await preloadHunt(mapId, { speciesId: activePoke.speciesId, isShiny: activePoke.isShiny }, {
      especies: time.map((p) => p.speciesId),
      golpes: time.flatMap((p) => [...(p.golpesDeMaquina ?? []), ...(p.activeAbilities ?? [])]),
    })
    // PH-400: o que a hunt precisa DEPOIS do primeiro frame — a arte de fundo das
    // outras salas que ela pode sortear (~2,9 MB cada) e as tiras dos golpes que
    // o time conhece. Nao entra no `preloadHunt` acima porque bioma de 4
    // sub-biomas custaria ~9 MB ANTES de a cena aparecer, e o botao Entrar
    // passaria a demorar dez segundos no 4G. Sequencial, em segundo plano, e
    // desligado por `saveData`/conexao lenta — ver a nota longa em preload.ts.
    //
    // Sem `await` de proposito: quem espera aqui e o jogador olhando a tela.
    aquecerHuntEmSegundoPlano(
      sessao.sala ?? null,
      useGameStateStore.getState().team.map((p) => p.speciesId),
      mapId,
    )
    // A sala inicial e a que o servidor decidiu na abertura. Sem passa-la aqui, a
    // simulacao local sorteia a propria e o jogador ve o sub-bioma trocar poucos
    // segundos depois de entrar, quando a do servidor chega no primeiro flush.
    // PH-140: `clima` entra JUNTO da sala. A presenca da chave e o que diz ao
    // motor "ha autoridade, nao derive" — o cliente nao tem a semente da sessao
    // (ver ProgressoDaSessao.clima). Servidor mais antigo nao manda o campo, e
    // ai o cliente volta a derivar, como no jogo local.
    const world = buildMapWorld(
      mapId, activePoke, useWorldStore.getState(),
      sessao.sala ? { sala: sessao.sala, clima: sessao.clima ?? null } : undefined,
      gameState.especialidades,
      gameState.biomaProgress,
    )
    // Com sessao aberta no servidor, a sala seguinte tambem e DELE (ver
    // engine/systems/salaSystem.ts#registrarAbate): a simulacao local para de
    // sortear sub-bioma e passa a so contar abate, e a troca chega no flush.
    // Sem servidor (jogo local) o sorteio local continua sendo o unico.
    world.salaSobAutoridade = servidorAtivo()
    useWorldStore.getState().setWorld(world)
    // Atalho "voltar a ultima hunt" do Hospital: so depois da cena subir.
    useUltimaHuntStore.getState().lembrar(mapId)
    // A FLAG POR ULTIMO, e nao antes de montar a cena (PH-156).
    //
    // `currentMapId` e o que o resto do jogo le como "estou numa cacada" — e a
    // trava que esconde a edicao dos 4 golpes no perfil, entre outras coisas.
    // Ela ficava gravada aqui em cima, logo depois do `preloadHunt`, e o
    // problema e o intervalo: entre a gravacao e o `setWorld` acontecem a
    // montagem do mundo e a leitura do `worldStore`. Qualquer excecao ali
    // deixava a flag ligada com o Hospital na tela — e nada reconciliava isso,
    // entao a trava sobrevivia ate o jogador recarregar a pagina (o boot zera,
    // e e por isso que o sintoma era "so destrava com F5").
    //
    // Gravando depois, o estado inconsistente nao chega a existir: ou a cena
    // subiu e a flag acompanha, ou nenhuma das duas coisas aconteceu.
    //
    // A ordem e segura porque `buildMapWorld` NAO le `currentMapId`, e o
    // observador de `useSaidaAoEncerrarSessao` so acorda com mudanca no
    // `gameStateStore` — quando esta linha roda, o `mapDef` ja esta no lugar.
    gameState.setCurrentMapId(mapId)
    resetStats(gameState) // painel de taxa de farm reinicia do zero a cada hunt nova
    // PH-208: o POKE ativo ja passou do teto de nivel desta hunt. Sem sinal, o
    // jogador fica preso numa hunt facil demais — Zoka/Noctowl (Lv33) rodou 4
    // hunts de Faixa 1 (teto Lv30) por 4h39min e o nivel nunca mudou. Uma vez
    // so por entrada: este caminho roda uma vez por sessao de hunt, nunca por
    // abate ou tick. Silenciado junto com os avisos de recusa na reentrada de
    // boot (`silencioso`), onde o jogador nao pediu nada.
    const novato = !usePassosStore.getState().reivindicados.has('equipe_de_dois')
    const avisoTeto = avisar ? avisoDeTetoDeHunt(activePoke.level, mapId, novato) : null
    if (avisoTeto) useToastStore.getState().pushToast(avisoTeto, 'info', 'world')
    return true
  },

  // Primeira tela de um jogo novo (antes da escolha do inicial). Devolve se o
  // nome foi aceito — a tela so avanca nesse caso, senao o jogador seguiria pro
  // inicial achando que registrou um nome que o servidor recusou (ja em uso,
  // fora do formato). O aviso do erro vem do proprio `pedirAcao`.
  async definirNomeDoTreinador(nome: string): Promise<boolean> {
    const gameState = useGameStateStore.getState()
    return pedirAcao(
      { tipo: 'definirNomeDoTreinador', nome },
      () => { gameState.setTrainer({ ...gameState.trainer, name: nome }) },
    )
  },

  chooseStarter(speciesId: string, hospitalSpot: Point): void {
    const gameState = useGameStateStore.getState()
    if (gameState.team.length > 0) return
    void pedirAcao(
      { tipo: 'escolherStarter', speciesId },
      () => {
        const poke = useWorldStore.getState().sortear((rng) => createPokeInstance(rng, speciesId, STARTER_LEVEL, { ivs: STARTER_IVS, rarity: STARTER_RARITY }))
        poke.originalTrainer = gameState.trainer.name // espelha o servidor (ver acoes.ts#escolherStarter)
        gameState.addPokeToTeam(poke)
        gameState.setActiveIndex(0)
      },
    ).then(() => {
      // O mundo e reconstruido DEPOIS, dos dois lados: no caminho do servidor a
      // POKE so existe quando a resposta chega (foi ele quem a criou), e no
      // caminho local ela ja esta na store. Ler de `team[0]` aqui cobre os dois
      // sem duplicar a montagem da cena.
      const poke = useGameStateStore.getState().team[0]
      if (!poke) return
      useWorldStore.getState().setWorld(buildHospitalWorld(poke, hospitalSpot, useWorldStore.getState()))
      // FTUE (05/12/2026): primeira vitoria em segundos. Antes o novato caia no
      // Hospital sem instrucao, com 9 botoes na doca; um dos 6 que confirmaram
      // o e-mail parou exatamente ali. Agora a escolha do inicial ja abre a
      // Rota 46 com o Auto-Catch ligado — capturar e o gancho do genero, e o
      // Passo 3 pedia para ligar um interruptor escondido no robo.
      const g = useGameStateStore.getState()
      if (!g.autoToggles.autoCatch) g.setAutoToggle('autoCatch', true)
      void controller.enterMap(STARTER_HUNT_ID)
    })
  },

  resetGame(): void {
    const gameState = useGameStateStore.getState()
    // Fecha a sessao de hunt ANTES de apagar. Sem isto ela ficava aberta
    // apontando pro `poke_uid` de um POKE que o reset acabou de destruir, e todo
    // request seguinte (inclusive escolher o novo inicial) morria no flush
    // obrigatorio com "o POKE desta sessao nao esta mais na equipe" — o botao
    // "Iniciar novo jogo" apagava o progresso e deixava a conta travada na tela
    // de escolha do inicial. O servidor tambem aprendeu a se curar disso (ver
    // aplicarFlush), mas fechar aqui e o que para o timer de flush de 30s no
    // cliente.
    void fecharSessaoDeHunt()
      .then(() => pedirAcao({ tipo: 'reiniciarJogo' }, () => {
        // Espelha o servidor (acoes.ts#reiniciarJogo): o nick sobrevive ao
        // reset. La isso e obrigatorio (o nick e UNICO no banco e voltar pro
        // 'Treinador' padrao colide); aqui e so pra os dois caminhos deixarem a
        // conta no mesmo estado.
        const nome = gameState.trainer.name
        gameState.resetToDefaults()
        useGameStateStore.getState().setTrainer({ ...useGameStateStore.getState().trainer, name: nome })
      }))
      .then(() => {
        // Reconstroi a cena so DEPOIS: no caminho do servidor o estado zerado so
        // chega com a resposta, e montar o mundo antes deixaria o POKE antigo em
        // campo com a conta ja apagada.
        useWorldStore.getState().setWorld(buildHospitalWorld(null, { x: 0, y: 0 }))
      })
  },

  /**
   * Liga/desliga um golpe da rotacao automatica (duplo clique no slot).
   *
   * BUG REAL CORRIGIDO — e o listener de duplo clique nunca esteve quebrado.
   * A tela chamava `useGameStateStore.toggleAbilityDisabled` DIRETO, e sob
   * autoridade do servidor (Fase D) isso tem dois efeitos, os dois invisiveis:
   *
   *  1. O estado local muda, o slot mostra "OFF", e o proximo flush (ate 30s
   *     depois) sobrescreve o estado inteiro com o do servidor — o golpe volta
   *     a aparecer ligado sozinho.
   *  2. Quem escolhe o golpe em combate e o SERVIDOR, e ele nunca soube do
   *     desligamento. Mesmo dentro dos 30s de ilusao, o POKE continuava usando
   *     o golpe.
   *
   * O manipulador `alternarHabilidade` ja existia no servidor desde a Fase D;
   * so faltava a tela chamar por ele.
   *
   * A escrita no `worldStore` e separada porque o POKE em campo e uma COPIA
   * (ver a nota de HP/EXP em CLAUDE.md): sem isto, o desligamento so valeria
   * apos a proxima troca de cena.
   */
  toggleAbility(pokeUid: string, abilityId: string): void {
    const gameState = useGameStateStore.getState()
    void pedirAcao(
      { tipo: 'alternarHabilidade', pokeUid, abilityId },
      () => gameState.toggleAbilityDisabled(pokeUid, abilityId),
    ).then((ok) => {
      if (!ok) return
      const atualizado = useGameStateStore.getState().team.find((p) => p.uid === pokeUid)
      if (!atualizado) return
      useWorldStore.getState().update((draft) => {
        if (draft.player && draft.player.poke.uid === pokeUid) {
          draft.player.poke = { ...draft.player.poke, disabledAbilities: atualizado.disabledAbilities }
        }
      })
    })
  },

  /**
   * Troca os no maximo 4 golpes que o POKE leva pra luta.
   *
   * Quem recusa a troca dentro de uma hunt e o SERVIDOR
   * (RPC `definir_golpes_ativos`) — a tela so esconde o botao. Por isso o
   * `fallback` local nao roda nada quando ha hunt aberta: escrever no estado
   * local uma troca que o servidor vai rejeitar deixaria os dois lados
   * discordando ate o proximo carregamento.
   *
   * A escrita no `worldStore` acompanha `toggleAbility`: o POKE em campo e uma
   * copia, e sem isto a troca so valeria na proxima cena.
   */
  setActiveAbilities(pokeUid: string, abilityIds: string[]): void {
    const gameState = useGameStateStore.getState()
    void pedirAcao(
      { tipo: 'definirGolpesAtivos', pokeUid, abilityIds },
      () => gameState.setActiveAbilities(pokeUid, abilityIds),
    ).then((ok) => {
      if (!ok) return
      const atualizado = useGameStateStore.getState().team.find((p) => p.uid === pokeUid)
      if (!atualizado) return
      useWorldStore.getState().update((draft) => {
        if (draft.player && draft.player.poke.uid === pokeUid) {
          draft.player.poke = { ...draft.player.poke, activeAbilities: atualizado.activeAbilities }
        }
      })
    })
  },

  healTeam(): void {
    const gameState = useGameStateStore.getState()
    const renderer = useRendererStore.getState().renderer
    const quantidade = gameState.team.length
    void pedirAcao({ tipo: 'curarEquipe' }, () => gameState.healTeamFully()).then(ok => {
      // Só animar a confirmação aceita, ainda na mesma cena do Hospital.
      if (ok && !useWorldStore.getState().mapDef && renderer === useRendererStore.getState().renderer) {
        renderer?.iniciarCuraNoCentro(quantidade)
      }
    })
    const world = useWorldStore.getState()
    if (world.player) {
      useWorldStore.getState().update((draft) => {
        if (!draft.player) return
        // Fora do Hospital, preserva o marcador da cura no corpo. No saguão,
        // a sequência na máquina só dispara após a confirmação aceita acima.
        if (world.mapDef && draft.player.poke.hp < draft.player.poke.stats.hp) draft.player.vfxCuraHp = VFX_CURA_DURACAO
        // `status: null` limpa paralisia/veneno/etc residual (PH-45) — mesma
        // classe do bug de fainted/state logo abaixo: `gameStateStore.healTeamFully()`
        // ja zerava `status` no store persistido, mas so isso nao chegava aqui no
        // world draft ativo, que e o que `combatSystem.ts` le de verdade
        // (`entity.poke.status`). POKE saia do Hospital com HP cheio e ainda
        // paralisado/envenenado.
        draft.player.poke = { ...draft.player.poke, hp: draft.player.poke.stats.hp, status: null }
        // Repor o HP nao bastava: `fainted`/`state` continuavam em desmaiado.
        // Bug real reproduzido ao vivo — curar na enfermeira mostrava HP 14/14 e
        // "Desmaiado!" ao mesmo tempo, e o POKE seguia sem lutar ao entrar numa
        // hunt (MovementSystem/CombatSystem olham `fainted`, nao o HP). O caminho
        // do Revive (useItem, abaixo) sempre limpou os dois; a cura do Hospital
        // era a unica que esquecia.
        draft.player.fainted = false
        draft.player.state = 'wander'
        draft.player.targetId = null
        // PH-418: curar no Hospital tambem zera estagio de atributo. Com o prazo
        // de 18s o estagio deixou de morrer no fim da luta, e sem esta linha um
        // Rosnado levado na hunt anterior atravessaria a cura e a proxima
        // entrada — "curei e meu POKE continua fraco" sem nada na tela
        // explicando por quanto tempo.
        // Os DOIS campos: zerar so `estagios` nao limpava nada, porque
        // `recalcularEstagio` reescreve o cache a partir das fontes vivas no
        // proximo tick — o Rosnado voltava sozinho depois da cura.
        apagarTodosOsEstagios(draft.player)
        draft.player.estagiosFonte = undefined
        draft.player.cooldowns = {}
      })
    }
    useToastStore.getState().pushToast('Equipe curada!', 'success', 'world')
  },

  // Traz a POKE recem-colocada em campo pro topo da lista visivel do time.
  setActiveTeamIndex(index: number): void {
    const gameState = useGameStateStore.getState()
    // PRESO (PH-72): Wrap/Bind/Fire Spin e companhia travam a troca de POKE
    // enquanto duram. O guard fica aqui, e nao so no botao, porque a tela de
    // Equipe nao e o unico caminho possivel pra esta acao.
    //
    // LIMITE CONHECIDO, ACEITO: e um bloqueio de CLIENTE. `definirAtivo` e RPC e
    // o estado volatil de combate vive so no worldStore efemero — o servidor nao
    // tem como validar sem receber estado de combate a cada troca, o que sai
    // caro demais pelo que resolve. Cliente modificado troca de POKE preso.
    const jogador = useWorldStore.getState().player
    if (jogador && (jogador.presoAte ?? 0) > 0 && !isDead(jogador)) {
      useToastStore.getState().pushToast(
        `${SPECIES[jogador.poke.speciesId].name} está preso e não pode sair de campo agora.`,
        'error', 'combat',
      )
      return
    }
    // A escrita no worldStore precisa esperar `pedirAcao`: sob autoridade do
    // servidor o `fallback` NAO roda, entao ler `team[0]` de forma sincrona logo
    // apos o `void pedirAcao` pegava o POKE ativo VELHO (a resposta com o time
    // reordenado ainda nao tinha chegado) e o colocava em campo — o HUD e o
    // sprite ficavam no POKE errado ate a proxima troca de cena. Mesmo padrao de
    // `chooseStarter`: reconstruir/atualizar so no `.then`.
    void pedirAcao({ tipo: 'definirAtivo', indice: index }, () => gameState.moveTeamIndexToFront(index)).then(() => {
      const newActivePoke = useGameStateStore.getState().team[0]
      if (!newActivePoke) return
      // Preload solto, NAO `await`: numa aba em segundo plano o carregamento de
      // imagem e o `setTimeout` do teto do preload ficam suspensos, e antes
      // isto segurava a troca do POKE em campo — o HUD (que le
      // `worldStore.player.poke`) ficava no POKE errado ate o F5 (PH-221, mesmo
      // caso do `evolvePoke`). O sprite pode piscar alguns frames sem arte ate
      // o PNG chegar; o guard de `drawEntity` cobre.
      void preloadEspecies([{ speciesId: newActivePoke.speciesId, isShiny: newActivePoke.isShiny }])
      useWorldStore.getState().update((draft) => {
        if (draft.player) {
          draft.player.poke = newActivePoke
          draft.player.cooldowns = {}
          draft.player.flashTimer = 0
          draft.player.fainted = isDead(draft.player)
          draft.player.state = draft.player.fainted ? 'dead' : 'wander'
          draft.player.targetId = null
          // PH-418: estagio de atributo nao atravessa troca de POKE — o que entra
          // nao herda buff nem debuff de quem saiu.
          draft.player.estagios = {}
          draft.player.estagiosFonte = undefined
        }
      })
    })
  },

  // Reordena a fila de RESERVAS (trilho da HUD, PH-75).
  //
  // Nao troca quem esta em campo — isso e `setActiveTeamIndex`, e a RPC recusa
  // qualquer ordem que mude o slot 0. Por isso aqui nao ha nada de preload de
  // arte nem de worldStore: o POKE desenhado nao muda.
  reorderTeam(de: number, para: number): void {
    const gameState = useGameStateStore.getState()
    if (de === para) return
    const n = gameState.team.length
    if (de < 1 || de >= n || para < 1 || para >= n) return

    // A ordem RESULTANTE e calculada aqui, antes do fallback rodar: sob
    // autoridade do servidor o fallback NAO roda, entao ler a equipe depois do
    // `pedirAcao` mandaria a ordem velha.
    const ordem = gameState.team.map((p) => p.uid)
    const [movido] = ordem.splice(de, 1)
    ordem.splice(para, 0, movido)

    void pedirAcao(
      { tipo: 'reordenarEquipe', ordem },
      () => gameState.reordenarReservas(de, para),
    )
  },

  removeFromTeam(pokeUid: string): void {
    const gameState = useGameStateStore.getState()
    const idx = gameState.team.findIndex((p) => p.uid === pokeUid)
    if (idx === -1) return
    if (gameState.team.length <= 1) {
      useToastStore.getState().pushToast('Você precisa manter ao menos 1 POKE na equipe.', 'error', 'world')
      return
    }
    const wasActive = idx === gameState.activeIndex
    // PRESO (PH-72): tirar da equipe o POKE preso e a MESMA fuga que trocar de
    // POKE — quem sai de campo por aqui tambem escapa do golpe. Sem este guard o
    // bloqueio de `setActiveTeamIndex` acima seria decorativo.
    const jogadorEmCampo = useWorldStore.getState().player
    if (wasActive && jogadorEmCampo && (jogadorEmCampo.presoAte ?? 0) > 0 && !isDead(jogadorEmCampo)) {
      useToastStore.getState().pushToast(
        `${SPECIES[jogadorEmCampo.poke.speciesId].name} está preso e não pode sair de campo agora.`,
        'error', 'combat',
      )
      return
    }
    const removed = gameState.team[idx]
    // Mesmo motivo de `setActiveTeamIndex`: sob servidor o time reajustado so
    // chega na resposta, entao a troca do POKE em campo tem que ir pro `.then`.
    void pedirAcao({ tipo: 'tirarDaEquipe', pokeUid }, () => { gameState.moveTeamToBag(pokeUid) }).then(async () => {
      if (!wasActive) return
      const newActivePoke = useGameStateStore.getState().team[useGameStateStore.getState().activeIndex]
      if (newActivePoke) {
        await preloadEspecies([{ speciesId: newActivePoke.speciesId, isShiny: newActivePoke.isShiny }])
      }
      useWorldStore.getState().update((draft) => {
        if (draft.player && newActivePoke) {
          draft.player.poke = newActivePoke
          draft.player.cooldowns = {}
          draft.player.flashTimer = 0
          draft.player.fainted = isDead(draft.player)
          draft.player.state = draft.player.fainted ? 'dead' : 'wander'
          draft.player.targetId = null
          // PH-418: estagio de atributo nao atravessa troca de POKE — o que entra
          // nao herda buff nem debuff de quem saiu.
          draft.player.estagios = {}
          draft.player.estagiosFonte = undefined
        }
      })
    })
    useToastStore.getState().pushToast(
      `${shinyPrefix(removed.isShiny)}${SPECIES[removed.speciesId].name} foi retirado da equipe.`,
      'success', 'world',
    )
  },

  useItem(itemId: string): void {
    const gameState = useGameStateStore.getState()
    const item = getItem(itemId)
    const world = useWorldStore.getState()
    if (!item || !world.player) return
    if ((world.player.embargoRestante ?? 0) > 0) {
      useToastStore.getState().pushToast('Embargo impede usar itens neste POKE.', 'error', 'world')
      return
    }

    if (item.kind === 'potion' && item.healAmount != null) {
      if (world.player.fainted) {
        useToastStore.getState().pushToast('POKE desmaiado! Use um Revive ou volte ao Hospital.', 'error', 'world')
      } else if (gameState.hasItem(itemId, 1)) {
        void pedirAcao({ tipo: 'usarItem', itemId }, () => { gameState.removeItem(itemId, 1) })
        const healAmount = item.healAmount
        useWorldStore.getState().update((draft) => {
          if (draft.player) heal(draft.player, healAmount)
        })
        syncActivePokeToGameState(useWorldStore.getState(), gameState)
        useToastStore.getState().pushToast(`Usou ${item.name}.`, 'success', 'world')
      }
    } else if (item.kind === 'revive' && item.reviveHpPercent != null) {
      if (!world.player.fainted) {
        useToastStore.getState().pushToast('O POKE já está consciente.', 'error', 'world')
      } else if (gameState.hasItem(itemId, 1)) {
        void pedirAcao({ tipo: 'usarItem', itemId }, () => { gameState.removeItem(itemId, 1) })
        const revivePercent = item.reviveHpPercent
        useWorldStore.getState().update((draft) => {
          if (draft.player) {
            draft.player.poke.hp = Math.round(draft.player.poke.stats.hp * revivePercent)
            draft.player.fainted = false
            draft.player.state = 'wander'
            // PH-418: mesma regra do auto-revive — cair zera estagio. Sem isto,
            // o Revive da mochila e o do bot discordavam sobre o mesmo evento.
            //
            // PH-493: e a CONDICAO sai junto. O desmaio ja limpa os dois
            // (`stepWorld`), entao aqui e cinto e suspensorio — e ele paga por
            // si: um POKE que ja estava caido ANTES desta versao tem a condicao
            // gravada na instancia, e sem esta linha ele levantaria envenenado
            // pra sempre, porque o desmaio dele aconteceu no codigo antigo.
            limparEfeitosAoDesmaiar(draft.player)
          }
        })
        syncActivePokeToGameState(useWorldStore.getState(), gameState)
        useToastStore.getState().pushToast('POKE reanimado!', 'success', 'world')
      }
    }
  },

  async evolvePoke(pokeUid: string, alvo?: string): Promise<void> {
    const gameState = useGameStateStore.getState()
    const poke = [...gameState.team, ...gameState.bagPokes].find((p) => p.uid === pokeUid)
    if (!poke) return
    const previousName = SPECIES[poke.speciesId].name
    const result = evolvePokeInstance(poke, gameState, alvo)
    if (!result) return
    if ('blocked' in result) {
      const { itemId, count } = result.required
      const have = gameState.items[itemId] || 0
      const item = getItem(itemId)
      useToastStore.getState().pushToast(
        `${previousName} precisa de ${count}x ${item?.name ?? itemId} para evoluir (tem ${have}).`,
        'error', 'world',
      )
      return
    }
    // Debita as Stones e aplica a evolucao SO dentro do fallback — que so
    // roda no modo dev sem servidor (pedirAcao chama isto direto). Sob
    // autoridade do servidor, `aplicarEstadoDoServidor` (dentro de
    // pedirAcao) e quem debita e aplica, via a resposta confirmada; se a
    // request falhar, este fallback nunca roda e nenhuma Stone e removida
    // localmente (PH-12 — antes disso acontecia incondicionalmente ali em
    // cima, mesmo se `pedirAcao` fosse falhar depois).
    //
    // `await` aqui (em vez de `void`) e o que faz o round-trip inteiro contar
    // pra guarda de reentrancia de quem chama (useAcaoPendente.run so libera
    // depois que a Promise retornada resolve) — sem isso a janela de duplo
    // clique durava um microtask (PH-13).
    const pedido = pedirAcao({ tipo: 'evoluirPoke', pokeUid, alvo }, () => {
      if (result.stoneReq) gameState.removeItem(result.stoneReq.itemId, result.stoneReq.count)
      gameState.updatePokeInstance(pokeUid, () => result.updatedPoke)
    })
    // A cena de evolucao (08/11/2026) comeca JUNTO com o pedido: o suspense
    // cobre o round-trip, e a revelacao so acontece quando o servidor decidiu.
    // Ela substitui o cartao "antes -> depois" e o toast que avisavam isto.
    useCenaStore.getState().iniciar({
      tipo: 'evolucao',
      deId: poke.speciesId,
      deNome: previousName,
      paraId: result.updatedPoke.speciesId,
      paraNome: result.species.name,
      isShiny: Boolean(poke.isShiny),
      resultado: pedido.then((ok) => ({ ok })),
    })
    const ok = await pedido
    if (!ok) return
    // Se a POKE evoluida esta em campo agora, o world tambem precisa refletir a
    // nova especie/stats IMEDIATAMENTE — o HUD le `worldStore.player.poke`
    // durante a hunt (StatusRail#usePokeAtivo), e sob autoridade nada mais
    // atualiza esse store depois de uma acao (a resposta so mexe no
    // gameStateStore). Antes o update ficava DENTRO de `preloadEspecies().then`,
    // e numa aba em segundo plano o carregamento de imagem e o `setTimeout` do
    // teto ficam suspensos — a evolucao so aparecia no F5 (PH-221). Agora a
    // troca de estado e sincrona e o preload roda solto por tras; o guard de
    // `drawEntity` cobre os poucos frames ate a arte chegar.
    void preloadEspecies([{ speciesId: result.updatedPoke.speciesId, isShiny: result.updatedPoke.isShiny }])
    useWorldStore.getState().update((draft) => {
      if (draft.player && draft.player.poke.uid === pokeUid) draft.player.poke = result.updatedPoke
    })
  },

  toast(message: string, type: Parameters<ReturnType<typeof useToastStore.getState>['pushToast']>[1], channel: Parameters<ReturnType<typeof useToastStore.getState>['pushToast']>[2]): void {
    useToastStore.getState().pushToast(message, type, channel)
  },

  resetPerfStats(): void {
    resetStats(useGameStateStore.getState())
  },
}
