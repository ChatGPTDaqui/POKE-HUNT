// O flush de hunt ja marca a presenca do aparelho no servidor (`entrar_no_flush`).
// Aqui fica quando foi o ultimo, pra `usePresencaDoAparelho` nao repetir o pedido.
let ultimoFlush = -Infinity

export function anotarPresencaPeloFlush(): void { ultimoFlush = Date.now() }

export function presencaMarcadaHaMenosDe(ms: number): boolean { return Date.now() - ultimoFlush < ms }
