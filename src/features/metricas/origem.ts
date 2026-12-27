// De onde o jogador veio e em que aparelho joga (27/12/2026). Só o NOME do site
// e o tipo de aparelho: nada de endereço completo, IP ou modelo.
const CHAVE = 'poke.origem'
const HOSTS_DO_SITE = ['pokeinspiration.pages.dev', 'jogar-pokeinspiration.pages.dev']

export interface Acesso { origem: string; aparelho: 'celular' | 'tablet' | 'pc'; modo: 'app' | 'navegador' }

function limpar(v: string | null | undefined): string | null {
  const s = (v ?? '').toLowerCase().replace(/^www\./, '').replace(/[^a-z0-9._-]/g, '').slice(0, 40)
  return s || null
}

/** `?de=` (posto pelo site) ou `utm_source` vencem o endereço anterior. */
export function origemDaVisita(busca: string, referrer: string): string {
  const q = new URLSearchParams(busca)
  const marcada = limpar(q.get('de')) ?? limpar(q.get('utm_source'))
  if (marcada) return marcada
  let host = ''
  try { host = new URL(referrer).hostname } catch { /* sem referrer */ }
  if (!host) return 'direto'
  if (HOSTS_DO_SITE.includes(host)) return 'site'
  return limpar(host) ?? 'direto'
}

let daVisita: string | null = null

/** Chamar antes do roteador mexer no endereço. A PRIMEIRA origem fica guardada. */
export function anotarOrigem(): void {
  daVisita = origemDaVisita(window.location.search, document.referrer)
  try {
    if (!localStorage.getItem(CHAVE)) localStorage.setItem(CHAVE, daVisita)
  } catch { /* modo privado: vale só nesta aba */ }
}

export function tipoDeAparelho(agente: string, toques: number): Acesso['aparelho'] {
  if (/ipad|tablet/i.test(agente) || (/android/i.test(agente) && !/mobile/i.test(agente))) return 'tablet'
  // iPad novo se apresenta como Mac.
  if (/macintosh/i.test(agente) && toques > 1) return 'tablet'
  return /mobi|iphone|android/i.test(agente) ? 'celular' : 'pc'
}

export function lerAcesso(): Acesso {
  let guardada: string | null = null
  try { guardada = localStorage.getItem(CHAVE) } catch { /* sem armazenamento */ }
  return {
    origem: limpar(guardada) ?? daVisita ?? 'direto',
    aparelho: tipoDeAparelho(navigator.userAgent, navigator.maxTouchPoints ?? 0),
    modo: window.matchMedia?.('(display-mode: standalone)').matches ? 'app' : 'navegador',
  }
}
