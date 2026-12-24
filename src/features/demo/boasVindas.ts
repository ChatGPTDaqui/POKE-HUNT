// Marca de "acabou de vir da demo", entre o cadastro e a primeira tela do jogo.
// `sessionStorage`: vale so nesta aba e nesta visita.
const CHAVE = 'poke-demo:boas-vindas'

export function marcarBoasVindas(): void {
  try { sessionStorage.setItem(CHAVE, '1') } catch { /* sem storage: entra sem a saudacao */ }
}

export function veioDaDemo(): boolean {
  try { return sessionStorage.getItem(CHAVE) === '1' } catch { return false }
}

export function esquecerBoasVindas(): void {
  try { sessionStorage.removeItem(CHAVE) } catch { /* idem */ }
}
