// Endereços fixos num lugar só. Se um dia houver domínio próprio, muda aqui.
export const SITE_URL = 'https://pokeinspiration.pages.dev'
export const GAME_URL = 'https://jogar-pokeinspiration.pages.dev'
// Contato público (página /contato/, privacidade e dados estruturados).
export const CONTACT_EMAIL = 'pokeinspirationidle@gmail.com'
// Arte copiada do jogo por scripts/preparar-arte.mjs (public/art/).
export const spriteUrl = (id) => `/art/sprites/${id}.gif`
export const trainerUrl = (id) => `/art/treinadores/${id}.png`
export const sceneUrl = (id, w = 1600) => `/art/cenarios/${id}-${w}.webp`
export const biomeUrl = (id) => `/art/biomas/${id}.webp`
// Microsoft Clarity (cliques, rolagem, mapas de calor). Vazio = desligado.
// Só carrega depois que o visitante aceita no aviso de cookies.
export const CLARITY_ID = 'znq33zjoez'
