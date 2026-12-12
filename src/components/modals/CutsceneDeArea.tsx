// A apresentacao de uma area, dentro do campo de batalha, com zoom-in (PH-471,
// confinada na PH-482, revelacao unica na PH-483).
//
// O QUE ELA SUBSTITUI. Entrar num estagio era um round-trip sem nada na tela
// alem do rotulo "Entrando..." dentro do botao; e a troca de sala congelava o
// jogo por `SALA_TRANSITION_COUNTDOWN` segundos mostrando "Entrando em nova
// área..." e um numero grande — sem dizer QUAL area, defeito que a nota de
// `splashDeSalaVanilla.ts` ja registrava.
//
// O PONTO DE DESENHO: os segundos JA EXISTEM e JA SAO DE ESPERA. A entrada
// espera a sessao abrir no servidor e a arte pre-carregar (`preloadHunt`); a
// troca de sala congela movimento e combate por 3s de propósito. A cutscene
// OCUPA esse tempo — ela nao acrescenta nenhum.
//
// ELA NAO E MAIS TELA CHEIA (PH-482), E A DECISAO ANTERIOR ERA A OPOSTA. Este
// cabecalho dizia, ate aqui: "HUD visivel por cima de uma tela de carregamento
// diz que o jogo esta rodando — que e justamente o que nao esta". O dono
// decidiu o contrario, textual: "a tela de carregamento dos subbiomas nao
// podera ser tela inteira, pois isso atrapalharia a jogabilidade do jogador, que
// estaria navegando em outros menus. Entao ela ficara apenas no campo proprio do
// campo de batalha, sem sobressair sobre outros menus".
//
// Entao ela usa a MESMA faixa que `CampoOverlay` — o retangulo entre o trilho de
// status e o rodape medido — e volta a valer o pedido que aquele arquivo ja
// registrava: "restrinja a renderizacao desses overlays estritamente a area do
// background". A cutscene era a excecao; a excecao acabou.
//
// A ARTE E O LETREIRO ENTRAM JUNTOS (PH-483). Ate aqui o letreiro subia na hora
// e a imagem chegava depois, por `onLoad`, com meio segundo de fade — o jogador
// lia o nome da area sobre um retangulo de cor chapada. Pedido do dono: "a
// imagem da tela de carregamento esta chegando apos o anuncio". Agora quem
// segura a revelacao e a imagem; o rodape (a contagem, o "Carregando") entra
// antes de propósito, porque ele e a prova de que algo esta acontecendo.
//
// ESTE GATE E A UNICA COISA QUE GARANTE ISSO (PH-486). A PH-483 tinha um
// segundo mecanismo — `enterMap` esperava a arte antes de abrir a cena — e ele
// era so uma otimizacao do caso comum que, em rede lenta, deixava o jogador ate
// 15s sem tela de carregamento nenhuma. Ele saiu; o gate ficou. Se alguem
// remover o gate por achar que o aquecimento cobre, o defeito volta.
import { useState } from 'react'

import { useFaixaDoCampo } from '@/hooks/useFaixaDoCampo'
import { useJanelaSobreOCampo } from '@/stores/janelaSobreOCampo'
import { cn } from '@/lib/utils'

/**
 * A animacao. Local no componente, como manda a convencao do projeto
 * (`SplashDeSala`, `CamadaDeCelebracao`): keyframes global em `index.css` e
 * reservado aos dois movimentos permanentes da HUD.
 *
 * DUAS REGRAS QUE VEM DE ERRO MEDIDO, e as duas estao no cabecalho de
 * `CamadaDeCelebracao`:
 *
 *  1. POSICIONAMENTO NAO MORA NOS KEYFRAMES. Centralizar com `translate(-50%)`
 *     dentro da animacao fez o splash da celebracao descolar do centro sob
 *     `prefers-reduced-motion`. Quem centra e o wrapper; a animacao so mexe em
 *     `scale` e `opacity`.
 *  2. `prefers-reduced-motion` E OBRIGATORIO. Sob ele o letreiro e o veu entram
 *     parados; o zoom lento da arte e o fade ficam (pedido do dono, ver o CSS).
 *
 * O zoom vai de 1 a 1.14 em 4,5s com `ease-out`: lento o bastante pra nao ler
 * como sacudida e curto o bastante pra caber na espera mais curta (a troca de
 * sala, 3s). Ele NAO precisa terminar — a cena sai quando o carregamento
 * termina, e um zoom cortado no meio le como movimento interrompido, que e
 * exatamente o que aconteceu.
 *
 * O TETO DE 15s DA PH-484 NAO MEXEU NESTES 4,5s, e a distincao e a issue toda:
 * o teto limita o TEMPO EM TELA, nao a velocidade do movimento. Esticar o zoom
 * pra 15s deixaria a troca de sala (3s) com um movimento de escala 1 pra 1,028 —
 * imperceptivel, ou seja, o efeito sumiria justo no caso mais frequente. Ver
 * `CutsceneDeEntrada`.
 */
const CSS = `
/* TRANSICAO DE SALA (12/12/2026, pedido do dono): o zoom-in da arte foi
   tirado — lia como tremida, nao como entrada. No lugar, faixas de cinema que
   fecham de cima e de baixo e um letreiro numa placa escura, com contraste
   garantido sobre qualquer fundo. Tudo e opacidade/translate curto. */
@keyframes cutscene-entra {
  from { opacity: 0; }
  to   { opacity: 1; }
}
@keyframes cutscene-faixa-topo {
  from { transform: translateY(-100%); }
  to   { transform: translateY(0); }
}
@keyframes cutscene-faixa-base {
  from { transform: translateY(100%); }
  to   { transform: translateY(0); }
}
@keyframes cutscene-titulo {
  from { opacity: 0; transform: translateY(.4em); letter-spacing: .3em; }
  to   { opacity: 1; transform: translateY(0); letter-spacing: .06em; }
}
@keyframes cutscene-linha {
  from { transform: scaleX(0); }
  to   { transform: scaleX(1); }
}
.cutscene-cena { animation: cutscene-entra 350ms ease-out both; }
.cutscene-veu { animation: cutscene-entra 220ms ease-out both; }
.cutscene-faixa-topo { animation: cutscene-faixa-topo 380ms ease-out both; }
.cutscene-faixa-base { animation: cutscene-faixa-base 380ms ease-out both; }
.cutscene-titulo { animation: cutscene-titulo 520ms 160ms ease-out both; }
.cutscene-linha { animation: cutscene-linha 500ms 260ms ease-out both; transform-origin: center; }
@media (prefers-reduced-motion: reduce) {
  .cutscene-veu, .cutscene-titulo, .cutscene-linha, .cutscene-faixa-topo, .cutscene-faixa-base { animation: none; }
}
`

/**
 * O letreiro do nome da area.
 *
 * "ESCRITAS ESTILIZADAS NO ESTILO POKEMON" foi o pedido, e o projeto NAO TEM
 * fonte custom — sao duas familias variaveis via npm (Geist e Geist Mono), e
 * trazer um arquivo de fonte por causa de um letreiro seria peso permanente no
 * bundle por um efeito de dois segundos.
 *
 * O que da a leitura sem fonte nova e a COMBINACAO que o logo daquele estilo
 * usa: peso maximo, caixa alta, tracking aberto, contorno escuro grosso em
 * volta da letra e uma sombra projetada por baixo. `-webkit-text-stroke` faz o
 * contorno de verdade (nao quatro text-shadows empilhados, que engrossam nas
 * diagonais e ficam irregulares); o `text-shadow` faz a profundidade.
 *
 * O contorno E o que torna o texto legivel: as artes de fundo tem area clara e
 * area escura no mesmo quadro — foi o motivo do veu na trilha (PH-441) — e
 * texto branco sem borda desaparece na metade clara de metade das artes.
 */
function LetreiroDaArea({ titulo, subtitulo }: { titulo: string; subtitulo: string | null }) {
  return (
    <div className="cutscene-titulo flex flex-col items-center gap-[.35em] rounded-[.5em] bg-black/70 px-[1.6em] py-[.8em] text-center shadow-[0_.4em_1.6em_rgba(0,0,0,.6)] ring-1 ring-white/15">
      <p className="text-[.8em] font-bold uppercase tracking-[.28em] text-amber-300">
        Entrando em uma nova área
      </p>
      <span aria-hidden className="cutscene-linha block h-[2px] w-[8em] bg-gradient-to-r from-transparent via-amber-300 to-transparent" />
      <h2
        className="text-[2.4em] font-black uppercase leading-[1.05] tracking-[.06em] text-white"
        style={{ WebkitTextStroke: '.06em #000', paintOrder: 'stroke fill', textShadow: '0 .1em 0 #000' }}
      >
        {titulo}
      </h2>
      {subtitulo && (
        <p className="text-[.9em] font-bold uppercase tracking-[.2em] text-sky-200">{subtitulo}</p>
      )}
    </div>
  )
}

export function CutsceneDeArea({
  arte, corDeFundo, titulo, subtitulo, rodape,
}: {
  arte: string | null
  corDeFundo: string
  titulo: string
  subtitulo: string | null
  /** Canto de baixo — contagem regressiva, ou o aviso de carregando. */
  rodape?: React.ReactNode
}) {
  // `null` = ainda esperando; `true` = decodificada; `false` = nao vai chegar.
  //
  // OS TRES ESTADOS SAO NECESSARIOS, e o terceiro e o que impede o novo modo de
  // falha que a PH-483 poderia ter criado: arte com 404 nunca dispara `onLoad`,
  // e sem `onError` o letreiro ficaria escondido pelo tempo inteiro da cena.
  const [arteChegou, setArteChegou] = useState<boolean | null>(arte ? null : false)
  const revelar = arteChegou !== null
  const faixa = useFaixaDoCampo()
  // PH-560: pedido repetido do dono do projeto — a cutscene nao pode sobrepor
  // janela de menu aberta (Mochila, Loja, ...). `useFaixaDoCampo` so calcula a
  // GEOMETRIA da faixa do campo; ela nao sabia se havia uma GameWindow flutuando
  // por cima daquela mesma area (zIndex bem menor que o z-[58] da cutscene, mas
  // a cutscene desenhava mesmo assim). Mesmo gate que o SplashDeSala ja usa
  // (`useJanelaSobreOCampo`) — nao afeta o carregamento de verdade, que roda
  // independente da cena estar visivel (ver a nota "ELA NAO E MAIS TELA CHEIA"
  // acima): so pausa a ANIMACAO enquanto o jogador esta olhando pro menu, nao
  // pro campo.
  const janelaAberta = useJanelaSobreOCampo()
  if (janelaAberta) return null

  return (
    // A faixa do campo (PH-482), e z-[58]: acima do `CampoOverlay` (55) e do
    // `LanceVictoryReturn` (55), abaixo do `ConfirmDialog` (60) — uma
    // confirmacao aberta continua sendo a coisa mais importante da tela, mesmo
    // durante um carregamento.
    //
    // `pointer-events-auto` de proposito, e agora ele custa menos: ela engole o
    // clique DENTRO da faixa (nao adianta clicar no campo enquanto ele carrega),
    // e o resto da tela — trilho, doca, menu do rodape — continua respondendo,
    // que e o pedido da PH-482.
    <div
      role="status"
      aria-live="polite"
      aria-label={`Entrando em ${titulo}`}
      className="cutscene-cena pointer-events-auto fixed right-0 left-0 z-[58] flex flex-col items-center justify-center overflow-hidden rounded-[.6em]"
      style={{ ...faixa, background: corDeFundo }}
    >
      <style>{CSS}</style>
      {/* A ARTE SEGURA O LETREIRO, E NAO A CENA (PH-483). Enquanto ela nao
          decodifica, o que fica na tela e a cor do bioma mais o rodape — e nunca
          o nome da area sobre um retangulo vazio. O que ela continua NAO
          segurando e a SAIDA da cutscene: quem fecha e o carregamento da hunt
          (ou o teto de 15s), nao este `<img>`. */}
      {arte && (
        <img
          src={arte}
          alt=""
          aria-hidden
          // O `ref` NAO e redundante com o `onLoad`, e a diferenca e a arte que
          // ja esta no cache — o caso NORMAL, porque `controller#enterMap`
          // aquece a arte antes de abrir a cena (PH-483) e o aquecimento de
          // segundo plano aquece a das outras salas. Imagem que ja chegou pode
          // nao disparar `load` de novo; `complete` responde na hora e a cena
          // nasce inteira, sem um quadro de cor chapada.
          ref={(el) => { if (el?.complete && el.naturalWidth > 0) setArteChegou(true) }}
          onLoad={() => setArteChegou(true)}
          onError={() => setArteChegou(false)}
          className={cn(
            'absolute inset-0 h-full w-full object-cover transition-opacity duration-300',
            arteChegou ? 'opacity-100' : 'opacity-0',
          )}
        />
      )}
      {/* Veu em gradiente, mais forte nas pontas: o letreiro fica no meio e o
          rodape embaixo, e sao esses dois que precisam de contraste. Fraco no
          centro pra a arte continuar sendo o assunto — ela e o motivo de a
          cutscene existir. */}
      <div
        aria-hidden
        className="cutscene-veu absolute inset-0 bg-gradient-to-b from-black/60 via-black/30 to-black/70"
      />
      <div aria-hidden className="cutscene-faixa-topo absolute inset-x-0 top-0 h-[12%] bg-black" />
      <div aria-hidden className="cutscene-faixa-base absolute inset-x-0 bottom-0 h-[12%] bg-black" />
      <div className="relative flex flex-col items-center gap-[1.2em]">
        {revelar && <LetreiroDaArea titulo={titulo} subtitulo={subtitulo} />}
        {rodape}
      </div>
    </div>
  )
}
