// Textos do e-mail de retorno. O idioma do jogador so existe no navegador dele,
// entao cada e-mail vai em ingles (o padrao do jogo) e portugues.
const JOGO = 'https://jogar-pokeinspiration.pages.dev'

const TEXTOS = {
  '1d': {
    assunto: 'Your chest is waiting / Seu baú está te esperando',
    en: (nick) => `Hi ${nick},\n\nYour POKE kept hunting for a while after you left, and the offline chest holds up to 12 hours of it. Come and open it:\n${JOGO}?lang=en`,
    pt: (nick) => `Oi, ${nick}!\n\nSeu POKE continuou caçando depois que você saiu, e o baú offline guarda até 12 horas disso. Venha abrir:\n${JOGO}?lang=pt`,
  },
  '7d': {
    assunto: 'A present to catch up / Um presente para recuperar o atraso',
    en: (nick) => `Hi ${nick},\n\nIt's been a week. There is a present waiting for you: ×1.5 EXP for 25 hours, starting when you activate it on the welcome back screen. It waits for 30 days.\n${JOGO}?lang=en`,
    pt: (nick) => `Oi, ${nick}!\n\nFaz uma semana. Tem um presente te esperando: EXP ×1,5 por 25 horas, contando só quando você ativar na tela de boas-vindas. Ele espera por 30 dias.\n${JOGO}?lang=pt`,
  },
  '30d': {
    assunto: 'One last present / Um último presente',
    en: (nick) => `Hi ${nick},\n\nA lot changed since your last hunt. There is a present waiting: ×1.5 EXP for 25 hours, starting when you activate it. This is the last reminder we send.\n${JOGO}?lang=en`,
    pt: (nick) => `Oi, ${nick}!\n\nMuita coisa mudou desde a sua última caçada. Tem um presente te esperando: EXP ×1,5 por 25 horas, contando quando você ativar. Este é o último lembrete que enviamos.\n${JOGO}?lang=pt`,
  },
}

export function textoDoEmail(faixa, nick) {
  const t = TEXTOS[faixa]
  const rodape = 'Reply STOP to stop receiving these e-mails. / Responda SAIR para não receber mais.'
  return { assunto: t.assunto, corpo: `${t.en(nick)}\n\n---\n\n${t.pt(nick)}\n\n---\n${rodape}` }
}
