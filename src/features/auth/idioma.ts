// Idioma das telas de entrada (início, login, registro, senha) e do jogo.
// As telas de entrada usam os textos abaixo; o resto do jogo é traduzido por
// src/features/traducao a partir do mesmo idioma escolhido aqui.
//
// Padrão: inglês. A escolha do jogador fica no navegador (localStorage) e
// vale dali em diante. O site de apresentação passa a escolha dele por
// `?lang=xx` no link "Jogar", e ela é salva como se fosse feita aqui.
import { useSyncExternalStore } from 'react'

export type Idioma = 'pt' | 'en' | 'es'
export const IDIOMAS: readonly { id: Idioma; sigla: string; nome: string; lang: string }[] = [
  { id: 'pt', sigla: 'PT', nome: 'Português', lang: 'pt-BR' },
  { id: 'en', sigla: 'EN', nome: 'English', lang: 'en' },
  { id: 'es', sigla: 'ES', nome: 'Español', lang: 'es' },
]

const CHAVE = 'poke.idioma'

export const IDIOMA_PADRAO: Idioma = 'en'

function valido(v: string | null | undefined): v is Idioma {
  return v === 'pt' || v === 'en' || v === 'es'
}

function lerSalvo(): Idioma | null {
  try {
    const v = localStorage.getItem(CHAVE)
    return valido(v) ? v : null
  } catch {
    return null
  }
}

function salvar(idioma: Idioma) {
  try { localStorage.setItem(CHAVE, idioma) } catch { /* modo privado: vale só nesta aba */ }
}

// `?lang=xx` vindo do site: é uma escolha explícita, então é salva.
function lerDaUrl(): Idioma | null {
  try {
    const v = new URLSearchParams(window.location.search).get('lang')
    return valido(v) ? v : null
  } catch {
    return null
  }
}

/** Idioma ao abrir: o que veio do site, senão o salvo, senão inglês. */
export function idiomaInicial(): Idioma {
  const daUrl = typeof window === 'undefined' ? null : lerDaUrl()
  if (daUrl) salvar(daUrl)
  return daUrl ?? lerSalvo() ?? IDIOMA_PADRAO
}

let atual: Idioma = idiomaInicial()
const ouvintes = new Set<() => void>()

export function escolherIdioma(idioma: Idioma) {
  atual = idioma
  salvar(idioma)
  ouvintes.forEach((f) => f())
}

export function idiomaAtual(): Idioma {
  return atual
}

export function aoMudarIdioma(f: () => void): () => void {
  ouvintes.add(f)
  return () => { ouvintes.delete(f) }
}

export function useIdioma(): Idioma {
  return useSyncExternalStore(
    (f) => { ouvintes.add(f); return () => ouvintes.delete(f) },
    () => atual,
    () => atual,
  )
}

export function useTextos(): Textos {
  return TEXTOS[useIdioma()]
}

const PT = {
  inicio: '← Início',
  email: 'Email',
  senha: 'Senha',
  aguarde: 'Aguarde...',
  confirmeSenha: 'Confirme a senha',
  mostrarSenha: 'Mostrar senha',
  ocultarSenha: 'Ocultar senha',
  dicaSenha: (min: number) => `Pelo menos ${min} caracteres, com letras e números.`,
  musicaLigada: 'Música ligada',
  musicaDesligada: 'Música desligada',
  idioma: 'Idioma',
  tituloDaPagina: 'Poke Inspiration — idle de captura e batalha no navegador',

  slogan: 'Um idle de captura e batalha automática. Escolha seu inicial, explore as hunts e evolua sua equipe — a caçada roda sozinha enquanto o jogo está aberto.',
  destaques: [
    ['Capture', 'Centenas de espécies, com raridades até Mítico e versões shiny.'],
    ['Evolua', 'Sua equipe luta sozinha enquanto o jogo está aberto e sobe de nível.'],
    ['Dispute', 'Ginásios, PvP, Mercado e ranking com outros treinadores.'],
  ] as readonly (readonly [string, string])[],
  // Mesmas frases do topo do site (site/src/components/Home.astro).
  chamada: 'Idle de captura · grátis no navegador',
  fatos: ['Sem cadastro', 'Sem download', 'PC e celular'] as readonly string[],
  jogarAgora: 'Jogar agora',
  contaAntes: 'Prefere criar a conta antes?',
  criarConta: 'Criar conta',
  entrar: 'Entrar',
  comoJogar: 'Como jogar e perguntas frequentes',
  comoJogarUrl: 'https://pokeinspiration.pages.dev/como-jogar/',
  aviso: 'Poke Inspiration é um jogo de fã, gratuito e sem vínculo com Nintendo, Game Freak, Creatures ou The Pokémon Company. Pokémon e os nomes relacionados são marcas de seus respectivos donos.',

  loginDescricao: 'Acesse sua conta para continuar de onde parou.',
  loginRodape: 'Ainda não tem conta?',
  esqueciSenha: 'Esqueci minha senha',

  registroDescricao: 'Seu progresso fica salvo na nuvem e acompanha você em qualquer dispositivo.',
  registroRodape: 'Já tem conta?',
  // Páginas do site (site/src/i18n.mjs).
  legal: {
    antes: 'Ao criar a conta, você concorda com os', termos: 'Termos de uso', termosUrl: 'https://pokeinspiration.pages.dev/termos/',
    meio: 'e a', privacidade: 'Política de privacidade', privacidadeUrl: 'https://pokeinspiration.pages.dev/privacidade/',
  },
  nomeTreinador: 'Nome do treinador',
  nomeTreinadorExemplo: 'Como você aparece no mundo',
  dicaNick: (min: number, max: number) => `${min} a ${max} caracteres, letras/números/_ . Aparece no chat, no ranking e no Mercado.`,

  erroSenhaCurta: (min: number) => `A senha precisa de pelo menos ${min} caracteres.`,
  erroSenhaMista: 'A senha precisa misturar letras e números.',
  erroSenhasDiferentes: 'As senhas não conferem.',
  erroNickTamanho: (min: number, max: number) => `O nome do treinador precisa ter de ${min} a ${max} caracteres.`,
  erroNickInvalido: 'Use apenas letras, números e _ no nome do treinador.',
  erroNickEmUso: (nome: string) => `O nome "${nome}" já está em uso. Escolha outro.`,

  recuperarTitulo: 'Recuperar senha',
  recuperarAntes: 'Digite o email da sua conta para receber um link de recuperação.',
  recuperarDepois: 'Se existir uma conta com este email, enviamos um link para trocar a senha.',
  recuperarEnviar: 'Enviar link de recuperação',
  voltarLogin: 'Voltar para o login',

  novaSenhaTitulo: 'Definir senha nova',
  novaSenhaDescricao: 'Escolha uma senha nova para sua conta.',
  novaSenhaPronta: 'Senha atualizada.',
  novaSenha: 'Senha nova',
  salvarSenha: 'Salvar senha',
  irJogo: 'Ir para o jogo',
}

export type Textos = typeof PT

const EN: Textos = {
  inicio: '← Home',
  email: 'Email',
  senha: 'Password',
  aguarde: 'Please wait...',
  confirmeSenha: 'Confirm password',
  mostrarSenha: 'Show password',
  ocultarSenha: 'Hide password',
  dicaSenha: (min) => `At least ${min} characters, with letters and numbers.`,
  musicaLigada: 'Music on',
  musicaDesligada: 'Music off',
  idioma: 'Language',
  tituloDaPagina: 'Poke Inspiration — idle catching and battle game in your browser',

  slogan: 'An idle game of catching and auto-battles. Pick your starter, explore the hunts and grow your team — the hunt runs on its own while the game is open.',
  destaques: [
    ['Catch', 'Hundreds of species, with rarities up to Mythical and shiny forms.'],
    ['Evolve', 'Your team fights on its own while the game is open and levels up.'],
    ['Compete', 'Gyms, PvP, Market and rankings with other trainers.'],
  ],
  chamada: 'Idle catching game · free in your browser',
  fatos: ['No sign-up', 'No download', 'PC and mobile'],
  jogarAgora: 'Play now',
  contaAntes: 'Rather sign up first?',
  criarConta: 'Create account',
  entrar: 'Sign in',
  comoJogar: 'How to play and FAQ',
  comoJogarUrl: 'https://pokeinspiration.pages.dev/en/how-to-play/',
  aviso: 'Poke Inspiration is a free fan game with no affiliation with Nintendo, Game Freak, Creatures or The Pokémon Company. Pokémon and related names are trademarks of their respective owners.',

  loginDescricao: 'Sign in to pick up where you left off.',
  loginRodape: "Don't have an account?",
  esqueciSenha: 'Forgot my password',

  registroDescricao: 'Your progress is saved in the cloud and follows you on any device.',
  registroRodape: 'Already have an account?',
  legal: {
    antes: 'By creating an account, you agree to the', termos: 'Terms of use', termosUrl: 'https://pokeinspiration.pages.dev/en/terms/',
    meio: 'and the', privacidade: 'Privacy policy', privacidadeUrl: 'https://pokeinspiration.pages.dev/en/privacy/',
  },
  nomeTreinador: 'Trainer name',
  nomeTreinadorExemplo: 'How the world will see you',
  dicaNick: (min, max) => `${min} to ${max} characters, letters/numbers/_ . Shown in chat, rankings and the Market.`,

  erroSenhaCurta: (min) => `The password needs at least ${min} characters.`,
  erroSenhaMista: 'The password must mix letters and numbers.',
  erroSenhasDiferentes: "The passwords don't match.",
  erroNickTamanho: (min, max) => `The trainer name must be ${min} to ${max} characters long.`,
  erroNickInvalido: 'Use only letters, numbers and _ in the trainer name.',
  erroNickEmUso: (nome) => `The name "${nome}" is already taken. Choose another one.`,

  recuperarTitulo: 'Recover password',
  recuperarAntes: "Enter your account's email to receive a recovery link.",
  recuperarDepois: 'If an account with this email exists, we sent a link to change the password.',
  recuperarEnviar: 'Send recovery link',
  voltarLogin: 'Back to sign in',

  novaSenhaTitulo: 'Set a new password',
  novaSenhaDescricao: 'Choose a new password for your account.',
  novaSenhaPronta: 'Password updated.',
  novaSenha: 'New password',
  salvarSenha: 'Save password',
  irJogo: 'Go to the game',
}

const ES: Textos = {
  inicio: '← Inicio',
  email: 'Email',
  senha: 'Contraseña',
  aguarde: 'Espera...',
  confirmeSenha: 'Confirma la contraseña',
  mostrarSenha: 'Mostrar contraseña',
  ocultarSenha: 'Ocultar contraseña',
  dicaSenha: (min) => `Al menos ${min} caracteres, con letras y números.`,
  musicaLigada: 'Música activada',
  musicaDesligada: 'Música desactivada',
  idioma: 'Idioma',
  tituloDaPagina: 'Poke Inspiration — idle de captura y batalla en el navegador',

  slogan: 'Un idle de captura y combate automático. Elige tu inicial, explora las hunts y haz crecer tu equipo — la caza sigue sola mientras el juego está abierto.',
  destaques: [
    ['Captura', 'Cientos de POKEs, con rarezas hasta Mítico y versiones shiny.'],
    ['Evoluciona', 'Tu equipo pelea solo mientras el juego está abierto y se hace más fuerte.'],
    ['Compite', 'Gimnasios, PvP, Mercado y ranking con otros entrenadores.'],
  ],
  chamada: 'Idle de captura · gratis en el navegador',
  fatos: ['Sin registro', 'Sin descargas', 'PC y móvil'],
  jogarAgora: 'Jugar ahora',
  contaAntes: '¿Prefieres registrarte antes?',
  criarConta: 'Crear cuenta',
  entrar: 'Entrar',
  comoJogar: 'Cómo jugar y preguntas frecuentes',
  comoJogarUrl: 'https://pokeinspiration.pages.dev/es/como-jugar/',
  aviso: 'Poke Inspiration es un juego de fans, gratuito y sin vínculo con Nintendo, Game Freak, Creatures ni The Pokémon Company. Pokémon y los nombres relacionados son marcas de sus respectivos dueños.',

  loginDescricao: 'Entra en tu cuenta para seguir donde lo dejaste.',
  loginRodape: '¿Aún no tienes cuenta?',
  esqueciSenha: 'Olvidé mi contraseña',

  registroDescricao: 'Tu progreso se guarda en la nube y te acompaña en cualquier dispositivo.',
  registroRodape: '¿Ya tienes cuenta?',
  legal: {
    antes: 'Al crear la cuenta, aceptas los', termos: 'Términos de uso', termosUrl: 'https://pokeinspiration.pages.dev/es/terminos/',
    meio: 'y la', privacidade: 'Política de privacidad', privacidadeUrl: 'https://pokeinspiration.pages.dev/es/privacidad/',
  },
  nomeTreinador: 'Nombre de entrenador',
  nomeTreinadorExemplo: 'Cómo te verá el mundo',
  dicaNick: (min, max) => `De ${min} a ${max} caracteres, letras/números/_ . Aparece en el chat, el ranking y el Mercado.`,

  erroSenhaCurta: (min) => `La contraseña necesita al menos ${min} caracteres.`,
  erroSenhaMista: 'La contraseña debe mezclar letras y números.',
  erroSenhasDiferentes: 'Las contraseñas no coinciden.',
  erroNickTamanho: (min, max) => `El nombre de entrenador debe tener de ${min} a ${max} caracteres.`,
  erroNickInvalido: 'Usa solo letras, números y _ en el nombre de entrenador.',
  erroNickEmUso: (nome) => `El nombre "${nome}" ya está en uso. Elige otro.`,

  recuperarTitulo: 'Recuperar contraseña',
  recuperarAntes: 'Escribe el email de tu cuenta para recibir un enlace de recuperación.',
  recuperarDepois: 'Si existe una cuenta con este email, enviamos un enlace para cambiar la contraseña.',
  recuperarEnviar: 'Enviar enlace de recuperación',
  voltarLogin: 'Volver a entrar',

  novaSenhaTitulo: 'Nueva contraseña',
  novaSenhaDescricao: 'Elige una contraseña nueva para tu cuenta.',
  novaSenhaPronta: 'Contraseña actualizada.',
  novaSenha: 'Contraseña nueva',
  salvarSenha: 'Guardar contraseña',
  irJogo: 'Ir al juego',
}

export const TEXTOS: Record<Idioma, Textos> = { pt: PT, en: EN, es: ES }

// O authStore devolve os erros do servidor já em português (traduzErro). Aqui
// só os mais comuns ganham versão nos outros idiomas; o resto passa como veio.
const ERROS_DO_SERVIDOR: Record<string, { en: string; es: string }> = {
  'Email ou senha incorretos.': { en: 'Wrong email or password.', es: 'Email o contraseña incorrectos.' },
  'Já existe uma conta com este email.': { en: 'An account with this email already exists.', es: 'Ya existe una cuenta con este email.' },
  'A senha precisa de pelo menos 8 caracteres, com letras e números.': {
    en: 'The password needs at least 8 characters, with letters and numbers.',
    es: 'La contraseña necesita al menos 8 caracteres, con letras y números.',
  },
  'Senha fraca: use pelo menos 8 caracteres, com letras e números.': {
    en: 'Weak password: use at least 8 characters, with letters and numbers.',
    es: 'Contraseña débil: usa al menos 8 caracteres, con letras y números.',
  },
  'Email inválido.': { en: 'Invalid email.', es: 'Email no válido.' },
  'Muitas tentativas seguidas. Espere um minuto e tente de novo.': {
    en: 'Too many attempts in a row. Wait a minute and try again.',
    es: 'Demasiados intentos seguidos. Espera un minuto y vuelve a intentarlo.',
  },
  'Sem conexão — verifique sua internet e tente de novo.': {
    en: 'No connection — check your internet and try again.',
    es: 'Sin conexión — revisa tu internet y vuelve a intentarlo.',
  },
}

export function erroNoIdioma(mensagem: string, idioma: Idioma): string {
  if (idioma === 'pt') return mensagem
  return ERROS_DO_SERVIDOR[mensagem]?.[idioma] ?? mensagem
}
