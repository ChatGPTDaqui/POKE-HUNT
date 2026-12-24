// Descobre se saiu uma versao nova do jogo depois que esta aba abriu.
//
// Todo build publica `/build-info.json` com a assinatura do que o jogador baixa
// (scripts/build-info.mts) e grava a mesma assinatura no index.html. Se a
// publicada for outra, ha atualizacao. Sem numero de versao para manter a mao.

/** A assinatura do build que ESTA aba carregou, ou null fora do build de producao. */
export function versaoCarregada(doc: Document = document): string | null {
  return doc.querySelector<HTMLMetaElement>('meta[name="poke-build"]')?.content || null
}

export function haVersaoNova(carregada: string | null, publicada: string | null | undefined): boolean {
  return !!carregada && !!publicada && carregada !== publicada
}

export async function versaoPublicada(request: typeof fetch = fetch): Promise<string | null> {
  try {
    const r = await request(`/build-info.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!r.ok) return null
    const info = await r.json() as { build?: unknown }
    return typeof info.build === 'string' ? info.build : null
  } catch {
    return null
  }
}
