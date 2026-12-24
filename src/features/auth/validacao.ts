// Regras do cadastro, num lugar só: a tela de registro, a senha nova e o
// cadastro no fim da demo usam as mesmas. Fora do AuthForm para o arquivo do
// componente exportar só o componente.
import { TEXTOS, type Textos } from './idioma'

// Espelha o que o servidor exige (supabase/config.toml: minimum_password_length
// = 8, password_requirements = "letters_digits"). Validar aqui e so UX — poupa
// um round-trip e da mensagem melhor; quem de fato barra e o Supabase.
export const MIN_SENHA = 8

export function validaSenha(senha: string, t: Textos = TEXTOS.pt): string | null {
  if (senha.length < MIN_SENHA) return t.erroSenhaCurta(MIN_SENHA)
  if (!/[a-zA-Z]/.test(senha) || !/[0-9]/.test(senha)) return t.erroSenhaMista
  return null
}

// O nick e identidade publica: aparece no chat, no ranking, no Mercado e e o
// que o Social usa pra achar alguem. Dai os limites serem mais duros que os de
// um campo de texto comum — e dai ele ser UNICO no banco (indice unico sobre
// `lower(trainer_name)`).
export const MIN_NICK = 3
export const MAX_NICK = 16
const NICK_VALIDO = /^[A-Za-z0-9_]+$/

export function validaNick(nick: string, t: Textos = TEXTOS.pt): string | null {
  if (nick.length < MIN_NICK || nick.length > MAX_NICK) return t.erroNickTamanho(MIN_NICK, MAX_NICK)
  if (!NICK_VALIDO.test(nick)) return t.erroNickInvalido
  return null
}
