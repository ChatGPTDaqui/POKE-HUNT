// Fase 5: monta o canvas e roda o motor de verdade. Porta a parte DOM/canvas
// de js/main.js que a Fase 4 deixou de fora de proposito (resize, hit-test
// de clique/hover na enfermeira, zoom via Ctrl+Scroll) — controller.ts so
// tinha a logica de jogo pura.
//
// Duas coisas rodam em paralelo aqui, de proposito separadas (ver plano):
// 1. `useGameLoop` — passo de simulacao fixo (60/s), atualiza o worldStore.
// 2. O rAF proprio deste componente — so DESENHA, lendo
//    `useWorldStore.getState()` direto (imperativo, fora do ciclo de render
//    do React) a cada frame. Canvas nao tem virtual DOM pra reconciliar
//    contra JSX, entao rotear o desenho pelo React (useWorldStore(selector)
//    disparando re-render 60x/s) so custaria overhead sem desenhar nada a
//    mais — ver "Decisao de implementacao: estado do motor" no plano.
import { useEffect, useRef } from 'react'
import { Renderer } from '@/render/renderer'
import { ANCORA_DO_JOGADOR, ancoraNaAreaLivre } from '@/render/ancoraDaCamera'
import { ouvirDirecao, painelAberto } from '@/render/direcaoDoTeclado'
import { desenharVfx, registrarPintor } from '@/render/camadaVfx'
import { converterRecompensasNovas, pintorDeRecompensa } from '@/render/vooDeRecompensa'
import { converterItensNovos, pintorDeItemNoChao, soltarDropsConfirmados } from '@/render/itemNoChao'
import { converterDanoNovo, pintorDeDano } from '@/render/pulsoDeDanoRecebido'
import { useGameLoop } from '@/engine/useGameLoop'
import { useWorldStore } from '@/stores/worldStore'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useAuthStore } from '@/stores/authStore'
import { idDoJogador } from '@/lib/modoDemo'
import { skinDe, useSkinDoTreinadorStore } from '@/stores/skinDoTreinadorStore'
import { useArenaStore } from '@/features/arena/arena'
import { useRendererStore } from '@/stores/rendererStore'
import { deviceModeDe, useUiStore } from '@/stores/uiStore'
import { gestaoAberta } from '@/hooks/useGestaoAberta'
import { useCampoApontadoStore } from '@/stores/campoApontadoStore'
import { InfoDoCampo } from './InfoDoCampo'
import { controller } from '@/engine/controller'
import { buildHospitalWorld, syncActivePokeToGameState } from '@/engine/simulation'
import { preloadHospital } from '@/data/preload'
import { tituloPorId } from '@/data/titulos'
import { useConquistasStore } from '@/stores/conquistasStore'
import { useTitulosPublicosStore } from '@/stores/titulosPublicosStore'

// Sincronia periodica de baixa frequencia: copia o HP/EXP ao vivo do POKE em
// campo (worldStore, muda a cada tick de combate) de volta pra
// gameStateStore.team (a fonte persistida via zustand/persist) sem martelar
// o localStorage a 60Hz. Fecha a lacuna documentada na Fase 4: entre um kill
// e outro (o outro ponto de sync automatico), dano/cura em andamento sem
// morte ainda nao tinha nenhum ponto de sync — isso cobre esse intervalo.
// O TODO que ficava aqui ("chamar isso tambem no autosave/beforeunload e no
// catch-up de visibilitychange, que ainda nao foram portados") saiu: os dois
// existem — `features/game/hooks/useSyncOnUnload.ts` (`beforeunload` +
// `pagehide`) e `features/game/hooks/useBackgroundCatchUp.ts`
// (`visibilitychange`). Este intervalo cobre o meio: a aba em foco, entre um
// kill e outro.
const SYNC_INTERVAL_MS = 5000

export function GameCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useGameLoop(true)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const renderer = new Renderer(canvas)
    const preferenciaDeMovimento = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    const atualizarMovimento = () => { renderer.movimentoReduzido = preferenciaDeMovimento?.matches ?? false }
    atualizarMovimento()
    preferenciaDeMovimento?.addEventListener('change', atualizarMovimento)
    // Skin do treinador (09/10): le a propria do servidor e sobe a escolha
    // local de quem escolheu antes dela existir no servidor.
    const meuId = useAuthStore.getState().user?.id
    if (meuId) void useSkinDoTreinadorStore.getState().sincronizarMinha(meuId)
    void preloadHospital()
    // Publica o renderer pro ZoomControl (que vive fora do canvas e precisa
    // chamar zoomStep/ler o % atual) — ver stores/rendererStore.ts.
    useRendererStore.getState().setRenderer(renderer)

    // Pintor do voo de recompensa (PH-191). Registrado uma vez, pro ciclo de
    // vida do canvas — ele mesmo nao desenha nada quando nao ha voo vivo.
    const soltarPintorDeRecompensa = registrarPintor(pintorDeRecompensa)
    // Itens do abate voando pra Mochila (11/10), mesmo contrato do voo de moedas.
    const soltarPintorDeItem = registrarPintor(pintorDeItemNoChao)
    // Borda vermelha de dano recebido (PH-189). Mesmo contrato: registrado uma
    // vez, no-op nos quadros sem clarao vivo. Registrado DEPOIS da recompensa
    // pra pintar por cima dela — o alerta de "estou apanhando" nao pode ficar
    // atras de uma chuva de moedas.
    const soltarPintorDeDano = registrarPintor(pintorDeDano)

    // Bug real encontrado ao vivo (jogo abria o Hospital SEM o POKE em campo
    // sempre que a pagina era recarregada com um save existente): o
    // `worldStore` nasce vazio (`emptyWorldState`), e so `chooseStarter`/
    // `enterMap` o preenchiam — nada reconstruia o mundo no boot. O
    // js/main.js vanilla fazia exatamente isso na carga do modulo
    // (`let currentWorld = buildHospitalWorld()`), sempre voltando pro
    // Hospital ("enemies/effects aren't persisted", nota do original).
    //
    // O guard `player === null` existe pro caso de remount (HMR em dev, ou
    // StrictMode chamando o efeito 2x): so constroi quando de fato nao ha
    // mundo montado, entao um remount no meio de uma hunt nao expulsa o
    // jogador de volta pro Hospital.
    if (useWorldStore.getState().player === null) {
      const { team, activeIndex } = useGameStateStore.getState()
      useWorldStore.getState().setWorld(buildHospitalWorld(team[activeIndex] ?? null, renderer.hospitalPlayerPos))
    }

    function resize() {
      canvas!.width = canvas!.clientWidth
      canvas!.height = canvas!.clientHeight
      renderer.handleResize()
    }
    resize()
    window.addEventListener('resize', resize)

    function canvasPointFromEvent(event: MouseEvent): { x: number; y: number } {
      const rect = canvas!.getBoundingClientRect()
      const scaleX = canvas!.width / rect.width
      const scaleY = canvas!.height / rect.height
      return { x: (event.clientX - rect.left) * scaleX, y: (event.clientY - rect.top) * scaleY }
    }

    // Estado de hover do rotulo "Curar". Fica numa variavel local (lida pelo
    // rAF de desenho) e nao no React: mudaria muitas vezes por segundo durante
    // um movimento de mouse, e re-renderizar a arvore por causa de um brilho
    // no canvas nao paga.
    let emFoco: 'enfermeira' | 'herbalista' | null = null

    // Folga da area de toque da enfermeira, em px de CANVAS. Zero no mouse (o
    // cursor e preciso e o `pointer` ja avisa onde clicar); no dedo, 14px de
    // cada lado — sem hover nao ha aviso nenhum de onde e a borda, e um toque
    // que erra por 5px nao devolve nada na tela.
    const mqlToque = typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)')
      : null
    function folgaDoAlvo(): number {
      if (!mqlToque?.matches || !canvas) return 0
      const rect = canvas.getBoundingClientRect()
      if (rect.width <= 0) return 0
      return 14 * (canvas.width / rect.width)
    }

    // O toque fora de um painel serve pra fecha-lo, e ele ja sumiu quando o
    // `click` chega: a pergunta tem que ser feita no `pointerdown`.
    let toqueFechouPainel = false
    // Pinça de dois dedos = zoom. O `click` que sobra ao soltar não manda andar.
    const dedos = new Map<number, { x: number; y: number }>()
    let pinca: { distancia: number; zoom: number } | null = null
    let pincou = false
    const distanciaDosDedos = () => { const [a, b] = [...dedos.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }
    function soltarDedo(event: PointerEvent) {
      dedos.delete(event.pointerId)
      if (dedos.size < 2) pinca = null
    }
    // Bolha do campo (InfoDoCampo): a seta parada continua apontando enquanto os
    // POKEs andam, entao guarda-se o ponto e pergunta-se de novo no desenho. No
    // dedo nao ha seta: o toque fixa o alvo ate tocar fora.
    let seta: { x: number; y: number } | null = null
    let fixado: { donoId: string; efeitoId: string | null } | null = null
    let ultimoApontar = 0
    function handlePointerDown(event: PointerEvent) {
      toqueFechouPainel = painelAberto()
      pincou = event.pointerType === 'touch' && dedos.size > 0
      if (event.pointerType === 'touch') {
        dedos.set(event.pointerId, { x: event.clientX, y: event.clientY })
        if (dedos.size === 2) pinca = { distancia: Math.max(1, distanciaDosDedos()), zoom: renderer.zoom }
      }
      if (event.pointerType !== 'mouse') { seta = null; return }
      fixado = null
    }
    function handlePointerMove(event: PointerEvent) {
      if (dedos.has(event.pointerId)) {
        dedos.set(event.pointerId, { x: event.clientX, y: event.clientY })
        if (pinca && dedos.size === 2) {
          renderer.zoomPara(pinca.zoom * distanciaDosDedos() / pinca.distancia)
          useRendererStore.getState().setZoomPercent(Math.round(renderer.zoom * 100))
        }
      }
      if (event.pointerType !== 'mouse') return
      seta = canvasPointFromEvent(event)
      fixado = null
    }
    function handlePointerLeave() { seta = null }
    // A posicao da seta que abriu o balao de um simbolo: enquanto ela nao mexer,
    // o balao fica, mesmo que o POKE ande ou caia (26/12/2026, pedido do dono).
    let setaDoSimbolo: { x: number; y: number } | null = null
    function atualizarApontado(noCampo: boolean) {
      if (noCampo && !fixado && seta && seta === setaDoSimbolo) return
      const alvo = !noCampo ? null : fixado ?? (seta && renderer.apontar(seta.x, seta.y))
      setaDoSimbolo = alvo && alvo.efeitoId && !fixado ? seta : null
      const caixa = alvo && renderer.caixaDoPoke(alvo.donoId)
      if (!alvo || !caixa) {
        // O POKE fixado caiu ou saiu de cena: a ficha nao volta sozinha depois.
        fixado = null
        useCampoApontadoStore.getState().apontar(null)
        return
      }
      const k = canvas!.clientWidth / canvas!.width
      useCampoApontadoStore.getState().apontar({ ...alvo, caixa: { x: caixa.x * k, y: caixa.y * k, w: caixa.w * k, h: caixa.h * k } })
    }

    function handleClick(event: MouseEvent) {
      if (pincou) return
      const { mapDef, player, arena } = useWorldStore.getState()
      const { x, y } = canvasPointFromEvent(event)
      if (mapDef) {
        // Toque num POKE ou simbolo abre a explicacao em vez de andar. Click de
        // mouse segue andando: a seta em cima ja mostrou.
        if ((event as PointerEvent).pointerType !== 'mouse' && !toqueFechouPainel) {
          const tocado = renderer.apontar(x, y, folgaDoAlvo() / 2)
          const repetido = tocado && fixado?.donoId === tocado.donoId && fixado.efeitoId === tocado.efeitoId
          const tinha = fixado !== null
          fixado = repetido ? null : tocado
          if (tocado || tinha) return
        }
        if (!arena && !toqueFechouPainel) renderer.huntAndarAte(mapDef, player, x, y)
        return
      }
      if (renderer.hospitalClickOnNurse(x, y, folgaDoAlvo())) controller.healTeam()
      else if (renderer.hospitalClickOnHerbalista(x, y, folgaDoAlvo())) useUiStore.getState().openScreen('herbalista')
      else if (!toqueFechouPainel) renderer.hospitalAndarAte(x, y)
    }

    function handleMouseMove(event: MouseEvent) {
      if (useWorldStore.getState().mapDef) {
        canvas!.style.cursor = 'var(--cursor-normal)'
        emFoco = null
        return
      }
      const { x, y } = canvasPointFromEvent(event)
      emFoco = renderer.hospitalClickOnNurse(x, y) ? 'enfermeira' : renderer.hospitalClickOnHerbalista(x, y) ? 'herbalista' : null
      canvas!.style.cursor = emFoco ? 'var(--cursor-clicavel)' : 'var(--cursor-normal)'
    }

    function handleMouseLeave() {
      emFoco = null
      canvas!.style.cursor = 'var(--cursor-normal)'
    }

    function handleWheel(event: WheelEvent) {
      if (!event.ctrlKey) return
      event.preventDefault()
      renderer.adjustZoom(event.deltaY)
      useRendererStore.getState().setZoomPercent(Math.round(renderer.zoom * 100))
    }

    const pararDeOuvirDirecao = ouvirDirecao(
      () => !useWorldStore.getState().arena,
      (x, y) => renderer.dirigir(x, y),
    )
    canvas.addEventListener('pointerdown', handlePointerDown)
    canvas.addEventListener('pointermove', handlePointerMove)
    canvas.addEventListener('pointerleave', handlePointerLeave)
    window.addEventListener('pointerup', soltarDedo)
    window.addEventListener('pointercancel', soltarDedo)
    canvas.addEventListener('click', handleClick)
    canvas.addEventListener('mousemove', handleMouseMove)
    canvas.addEventListener('mouseleave', handleMouseLeave)
    canvas.addEventListener('wheel', handleWheel, { passive: false })

    // O placar em cima e a doca embaixo: o duelo se enquadra entre os dois.
    let ultimaMedida = -Infinity
    function medirAreaCoberta() {
      const rect = canvas!.getBoundingClientRect()
      if (!(rect.height > 0)) return
      const escala = canvas!.height / rect.height
      const { trilhoHeight, footerHeight } = useUiStore.getState()
      const placar = document.querySelector('[data-testid="placar-do-duelo"]')?.getBoundingClientRect()
      const topo = placar ? placar.bottom - rect.top : trilhoHeight
      renderer.areaCoberta = { topo: Math.max(0, topo) * escala, base: footerHeight * escala }
    }

    // Celular em pé: o POKE fica no meio do que a HUD deixa à vista. Com um menu
    // de tela inteira aberto a câmera não se mexe; a folha do Auto deixa a luta
    // aparecer em cima dela, então conta como rodapé.
    let ancoraAlvo = ANCORA_DO_JOGADOR
    let ultimaAncora = -Infinity
    function medirAncora() {
      const ui = useUiStore.getState()
      if (deviceModeDe(ui.viewportWidth, ui.viewportHeight, ui.coarsePointer, ui.tecladoPx).mode !== 'compacto') { ancoraAlvo = ANCORA_DO_JOGADOR; return }
      if (gestaoAberta()) return
      const rect = canvas!.getBoundingClientRect()
      const folha = ui.autoOpen ? document.querySelector('[data-window="auto"]')?.getBoundingClientRect() : null
      ancoraAlvo = ancoraNaAreaLivre(rect.height, ui.trilhoHeight, folha ? rect.bottom - folha.top : ui.footerHeight)
    }

    // Instante do quadro anterior, pra o `dt` da camada de VFX. O laco de
    // DESENHO nao tinha dt nenhum ate aqui — ele so lia estado e pintava, e quem
    // avanca o tempo e o passo de simulacao (`useGameLoop`, 60/s fixo). A camada
    // de VFX precisa do dt REAL do desenho porque os efeitos dela nao vivem no
    // `WorldState`: eles nascem e morrem entre dois quadros.
    let ultimoQuadro = performance.now()
    // Teto do dt: com a aba em segundo plano o rAF para, e o primeiro quadro na
    // volta traria um dt de vários segundos — todo efeito ativo pularia direto
    // pro fim (ou passaria dele) num unico passo. 1/15s corta isso sem
    // atrapalhar quadro lento de verdade.
    const DT_MAXIMO = 1 / 15

    let rafId = requestAnimationFrame(function draw() {
      const agora = performance.now()
      const dt = Math.min(DT_MAXIMO, (agora - ultimoQuadro) / 1000)
      ultimoQuadro = agora

      const world = useWorldStore.getState()
      // Nome do treinador em cima do boneco que anda atras do POKE (08/10).
      renderer.treinador.nome = useGameStateStore.getState().trainer.name
      const alunos = world.arena ? [] : world.profissao?.aprendizes ?? []
      renderer.aprendizes = alunos.length ? useGameStateStore.getState().team.filter((p) => alunos.includes(p.uid)) : []
      // Titulo escolhido (21/10/2026), numa linha acima do nome.
      renderer.treinador.titulo = tituloPorId(useConquistasStore.getState().titulo)
      const skins = useSkinDoTreinadorStore.getState()
      renderer.treinador.skin = skinDe(skins.porUsuario, idDoJogador(useAuthStore.getState().user?.id))
      // Duelo de PvP (09/10): o treinador do rival, parado do lado dele. Bot
      // sem skin cai na padrao (skinDe). `pedir` e no-op depois da 1a vez.
      if (world.mapDef?.encarada && agora - ultimaMedida > 500) {
        ultimaMedida = agora
        medirAreaCoberta()
      }
      if (world.arena) {
        const { rivalId, nomeDoRival } = useArenaStore.getState()
        if (rivalId) skins.pedir(rivalId)
        renderer.treinadorRival.nome = nomeDoRival || world.arena.nomeDoRival
        // Bot nao tem conta: sem rivalId, sem titulo.
        if (rivalId) useTitulosPublicosStore.getState().pedir(rivalId)
        renderer.treinadorRival.titulo = rivalId ? tituloPorId(useTitulosPublicosStore.getState().porUsuario[rivalId]) : null
        renderer.treinadorRival.skin = skinDe(skins.porUsuario, rivalId)
      }
      if (agora - ultimaAncora > 200) { ultimaAncora = agora; medirAncora() }
      renderer.ancoraY += (ancoraAlvo - renderer.ancoraY) * (renderer.movimentoReduzido ? 1 : 1 - Math.exp(-dt * 8))
      if (world.mapDef) renderer.renderMap(world.mapDef, world)
      else renderer.renderHospital(world.player, emFoco)
      if (agora - ultimoApontar > 80) { ultimoApontar = agora; atualizarApontado(!!world.mapDef) }

      // Recompensa de abate -> voo ate a carteira (PH-191). Le os `rewardText`
      // que o motor ja empurra no `WorldState` e converte os NOVOS em voo; o
      // motor nao sabe que isso existe. Fora da hunt `mundoParaTela` devolve
      // `null` e nada e lancado.
      converterRecompensasNovas(world.effects, (p) =>
        renderer.mundoParaTela(world.mapDef, world.player, p))
      converterItensNovos(world.effects, (p) =>
        renderer.mundoParaTela(world.mapDef, world.player, p))
      if (world.mapDef) soltarDropsConfirmados(world.effects, world.player)
      // Dano recebido -> borda vermelha na moldura da tela (PH-189). Le os
      // mesmos `damageNumber` que a placa do PH-131 le; sao canais separados
      // pro mesmo fato, e por isso nunca discordam.
      converterDanoNovo(world.effects, world.player?.id ?? null, world.player?.poke.stats.hp ?? 0)
      // DEPOIS do jogo, sempre: a camada de VFX fica acima da HUD e precisa ser
      // o ultimo desenho do quadro. Ela e no-op quando nao ha canvas registrado
      // (Hospital antes do mount, teste sem DOM), entao o call site nao precisa
      // saber se ela existe. Ver `render/camadaVfx.ts`.
      desenharVfx(dt)
      rafId = requestAnimationFrame(draw)
    })

    const syncInterval = setInterval(() => {
      const world = useWorldStore.getState()
      if (!world.arena) syncActivePokeToGameState(world, useGameStateStore.getState())
    }, SYNC_INTERVAL_MS)

    return () => {
      preferenciaDeMovimento?.removeEventListener('change', atualizarMovimento)
      window.removeEventListener('resize', resize)
      pararDeOuvirDirecao()
      canvas.removeEventListener('pointerdown', handlePointerDown)
      canvas.removeEventListener('pointermove', handlePointerMove)
      canvas.removeEventListener('pointerleave', handlePointerLeave)
      window.removeEventListener('pointerup', soltarDedo)
      window.removeEventListener('pointercancel', soltarDedo)
      useCampoApontadoStore.getState().apontar(null)
      canvas.removeEventListener('click', handleClick)
      canvas.removeEventListener('mousemove', handleMouseMove)
      canvas.removeEventListener('mouseleave', handleMouseLeave)
      canvas.removeEventListener('wheel', handleWheel)
      cancelAnimationFrame(rafId)
      soltarPintorDeRecompensa()
      soltarPintorDeItem()
      soltarPintorDeDano()
      clearInterval(syncInterval)
      useRendererStore.getState().setRenderer(null)
    }
  }, [])

  return (
    <>
      <canvas ref={canvasRef} id="game-canvas" className="block h-full w-full touch-none" />
      <InfoDoCampo />
    </>
  )
}
