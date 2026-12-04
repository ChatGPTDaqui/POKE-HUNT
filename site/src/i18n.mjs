// Pares de páginas PT <-> EN. A chave é o id da página; o layout usa isto para
// o hreflang, o seletor de idioma e o menu.
export const ROUTES = {
  home: { pt: '/', en: '/en/' },
  howto: { pt: '/como-jogar/', en: '/en/how-to-play/' },
  faq: { pt: '/perguntas/', en: '/en/faq/' },
  wiki: { pt: '/wiki/', en: null },
  updates: { pt: '/novidades/', en: null },
  blog: { pt: '/dicas/', en: null },
  // Fora do menu do topo: só no rodapé (ver LEGAL).
  contact: { pt: '/contato/', en: null },
  privacy: { pt: '/privacidade/', en: null },
  terms: { pt: '/termos/', en: null },
}

// Páginas que aparecem só no rodapé, nesta ordem.
export const LEGAL = ['contact', 'privacy', 'terms']

export const UI = {
  pt: {
    lang: 'pt-BR',
    nav: { home: 'Início', howto: 'Como jogar', faq: 'Perguntas', wiki: 'Wiki', updates: 'Novidades', blog: 'Dicas', contact: 'Contato', privacy: 'Privacidade', terms: 'Termos de uso' },
    skip: 'Pular para o conteúdo',
    play: 'Jogar grátis',
    switchLabel: 'English',
    footerNote: 'Jogo grátis no navegador, no PC e no celular.',
    disclaimer:
      'Poke Inspiration é um jogo de fã, gratuito e sem vínculo com Nintendo, Game Freak, Creatures ou The Pokémon Company. Pokémon e os nomes relacionados são marcas de seus respectivos donos.',
  },
  en: {
    lang: 'en',
    nav: { home: 'Home', howto: 'How to play', faq: 'FAQ', wiki: 'Wiki (PT)', updates: 'Updates (PT)', blog: 'Tips (PT)', contact: 'Contact (PT)', privacy: 'Privacy (PT)', terms: 'Terms (PT)' },
    skip: 'Skip to content',
    play: 'Play free',
    switchLabel: 'Português',
    footerNote: 'Free browser game, on PC and mobile. The game itself is in Portuguese.',
    disclaimer:
      'Poke Inspiration is a free fan game with no affiliation with Nintendo, Game Freak, Creatures or The Pokémon Company. Pokémon and related names are trademarks of their respective owners.',
  },
}
