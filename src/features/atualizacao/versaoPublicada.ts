// Descobre se saiu uma versao nova do jogo depois que esta aba abriu.
//
// Todo build publica `/build-info.json` com o arquivo de entrada (`/build/x.js`,
// nome com hash). A aba sabe qual entrada carregou; se a publicada for outra,
// ha atualizacao. Sem numero de versao para manter a mao: toda publicacao conta.

/** A entrada que ESTA aba carregou, ou null fora do build de producao. */
export function entradaCarregada(doc: Document = document): string | null {
  const script = doc.querySelector<HTMLScriptElement>('script[type="module"][src*="/build/"]')
  if (!script) return null
  try { return new URL(script.src, doc.baseURI).pathname } catch { return null }
}

export function haVersaoNova(carregada: string | null, publicada: string | null | undefined): boolean {
  return !!carregada && !!publicada && carregada !== publicada
}

export async function entradaPublicada(request: typeof fetch = fetch): Promise<string | null> {
  try {
    const r = await request(`/build-info.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!r.ok) return null
    const info = await r.json() as { entry?: unknown }
    return typeof info.entry === 'string' ? info.entry : null
  } catch {
    return null
  }
}
