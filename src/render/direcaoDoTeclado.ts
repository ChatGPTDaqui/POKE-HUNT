// WASD e setas viram uma direcao, para o passeio do treinador (22/12/2026).
// `code`, e nao `key`: a posicao da tecla nao muda com Caps Lock nem layout.
const TECLAS: Record<string, readonly [number, number]> = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
}

/** Quem ja usa letra ou seta pra si: campo de texto, controle de lista, janela. */
const DONOS_DO_TECLADO = 'input, textarea, select, [contenteditable="true"], [data-window], '
  + '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="slider"], [role="tablist"], [role="radiogroup"]'

/** Janela que fecha ao tocar fora: com ela aberta, o toque no cenario so a fecha. */
export function painelAberto(): boolean {
  return document.querySelector('[data-fecha-fora]') !== null
}

/**
 * Chama `aoMudar` com a soma das teclas seguradas. `ativo` diz se a cena atual
 * aceita andar. Devolve a funcao de desligar.
 */
export function ouvirDirecao(ativo: () => boolean, aoMudar: (x: number, y: number) => void): () => void {
  const seguradas = new Set<string>()
  function avisar() {
    let x = 0, y = 0
    // Conjunto de EIXOS, e nao soma: W com a seta pra cima e um passo so.
    for (const t of seguradas) { x += TECLAS[t][0]; y += TECLAS[t][1] }
    aoMudar(Math.sign(x), Math.sign(y))
  }
  function apertou(e: KeyboardEvent) {
    if (!TECLAS[e.code] || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.target instanceof Element && e.target.closest(DONOS_DO_TECLADO)) return
    if (!ativo() || painelAberto()) return
    e.preventDefault() // seta rolaria a pagina
    if (seguradas.has(e.code)) return
    seguradas.add(e.code)
    avisar()
  }
  function soltou(e: KeyboardEvent) {
    if (seguradas.delete(e.code)) avisar()
  }
  // Sem foco o `keyup` nao chega, e ele andaria sozinho pra sempre.
  function soltarTudo() {
    if (seguradas.size === 0) return
    seguradas.clear()
    avisar()
  }
  window.addEventListener('keydown', apertou)
  window.addEventListener('keyup', soltou)
  window.addEventListener('blur', soltarTudo)
  return () => {
    window.removeEventListener('keydown', apertou)
    window.removeEventListener('keyup', soltou)
    window.removeEventListener('blur', soltarTudo)
  }
}
