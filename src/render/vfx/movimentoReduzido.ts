// `prefers-reduced-motion` para o VFX de golpe. O Renderer define uma vez por quadro.
let ligado = false
export function definirMovimentoReduzidoNoVfx(reduzido: boolean): void { ligado = reduzido }
export const movimentoReduzidoNoVfx = (): boolean => ligado
