// Descrição de cada espécie, nos três idiomas. São centenas de textos: cada idioma é um
// arquivo à parte, baixado só quando a primeira ficha abre (nunca na entrada do jogo).
// Os JSON são gerados por `npm run pokedex:descricoes`; não edite à mão.
import type { Idioma } from '@/features/auth/idioma'

type Descricoes = Record<string, string>

const ARQUIVOS: Record<Idioma, () => Promise<{ default: Descricoes }>> = {
  pt: () => import('./pt.json'),
  en: () => import('./en.json'),
  es: () => import('./es.json'),
}
const prontas: Partial<Record<Idioma, Descricoes>> = {}

/** O que já foi baixado, sem esperar. `undefined` = ainda não veio. */
export function descricoesProntas(idioma: Idioma): Descricoes | undefined {
  return prontas[idioma]
}

export async function carregarDescricoes(idioma: Idioma): Promise<Descricoes> {
  const pronta = prontas[idioma]
  if (pronta) return pronta
  // Falha aqui nao pode recarregar o jogo no meio da caçada: é só um texto a menos
  // (o `recuperar-build` do index.html ignora a falha enquanto isto está ligado).
  window.pokeBaixandoAoFundo = true
  try {
    return (prontas[idioma] = (await ARQUIVOS[idioma]()).default)
  } finally {
    window.pokeBaixandoAoFundo = false
  }
}
