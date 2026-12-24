// Pares de páginas PT <-> EN. A chave é o id da página; o layout usa isto para
// o hreflang, o seletor de idioma e o menu.
export const ROUTES = {
  home: { pt: '/', en: '/en/', es: '/es/' },
  howto: { pt: '/como-jogar/', en: '/en/how-to-play/', es: '/es/como-jugar/' },
  faq: { pt: '/perguntas/', en: '/en/faq/', es: '/es/preguntas/' },
  wiki: { pt: '/wiki/', en: '/en/wiki/', es: '/es/wiki/' },
  updates: { pt: '/novidades/', en: null, es: null },
  blog: { pt: '/dicas/', en: '/en/tips/', es: '/es/consejos/' },
  // Fora do menu do topo: só no rodapé (ver LEGAL).
  idle: { pt: '/jogo-idle-pokemon-navegador/', en: '/en/pokemon-idle-browser-game/', es: '/es/juego-idle-pokemon-navegador/' },
  contact: { pt: '/contato/', en: null, es: null },
  privacy: { pt: '/privacidade/', en: '/en/privacy/', es: '/es/privacidad/' },
  terms: { pt: '/termos/', en: '/en/terms/', es: '/es/terminos/' },
}

// Páginas que aparecem só no rodapé, nesta ordem.
export const LEGAL = ['idle', 'contact', 'privacy', 'terms']

// Idiomas do site, na ordem do seletor do topo.
export const LANGS = ['pt', 'en', 'es']

export const UI = {
  pt: {
    lang: 'pt-BR',
    nav: { home: 'Início', howto: 'Como jogar', faq: 'Perguntas', wiki: 'Wiki', updates: 'Novidades', blog: 'Dicas', idle: 'Jogo idle de Pokémon', contact: 'Contato', privacy: 'Privacidade', terms: 'Termos de uso' },
    skip: 'Pular para o conteúdo',
    play: 'Jogar agora',
    playNow: 'Jogar agora, sem cadastro',
    login: 'Já tenho conta',
    langName: 'Português',
    hreflang: 'pt-BR',
    locale: 'pt_BR',
    footerLabel: 'Rodapé',
    footerNote: 'Jogo grátis no navegador, no PC e no celular.',
    disclaimer:
      'Poke Inspiration é um jogo de fã, gratuito e sem vínculo com Nintendo, Game Freak, Creatures ou The Pokémon Company. Pokémon e os nomes relacionados são marcas de seus respectivos donos.',
  },
  en: {
    lang: 'en',
    nav: { home: 'Home', howto: 'How to play', faq: 'FAQ', wiki: 'Wiki', updates: 'Updates (PT)', blog: 'Tips', idle: 'Pokémon idle game', contact: 'Contact (PT)', privacy: 'Privacy', terms: 'Terms of use' },
    skip: 'Skip to content',
    play: 'Play now',
    playNow: 'Play now, no sign-up',
    login: 'I have an account',
    langName: 'English',
    hreflang: 'en',
    locale: 'en_US',
    footerLabel: 'Footer',
    footerNote: 'Free browser game, on PC and mobile. Play in English, Spanish or Portuguese.',
    disclaimer:
      'Poke Inspiration is a free fan game with no affiliation with Nintendo, Game Freak, Creatures or The Pokémon Company. Pokémon and related names are trademarks of their respective owners.',
  },
  es: {
    lang: 'es',
    nav: { home: 'Inicio', howto: 'Cómo jugar', faq: 'Preguntas', wiki: 'Wiki', updates: 'Novedades (PT)', blog: 'Consejos', idle: 'Juego idle de Pokémon', contact: 'Contacto (PT)', privacy: 'Privacidad', terms: 'Términos de uso' },
    skip: 'Saltar al contenido',
    play: 'Jugar ahora',
    playNow: 'Jugar ahora, sin registro',
    login: 'Ya tengo cuenta',
    langName: 'Español',
    hreflang: 'es',
    locale: 'es_ES',
    footerLabel: 'Pie de página',
    footerNote: 'Juego gratis en el navegador, en PC y móvil. Juega en español, inglés o portugués.',
    disclaimer:
      'Poke Inspiration es un juego de fans, gratuito y sin vínculo con Nintendo, Game Freak, Creatures ni The Pokémon Company. Pokémon y los nombres relacionados son marcas de sus respectivos dueños.',
  },
}
