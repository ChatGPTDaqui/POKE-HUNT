// Que menu abre com qual objetivo da Jornada do Novato (10/10/2026; refeito em
// 24/12/2026 com os capítulos).
//
// 12/12/2026: menu trancado ABRE para olhar (VitrineTrancada); o objetivo só
// libera o USO. A Calculadora saiu da lista: nasce liberada.
//
// O jogador novo via 19 destinos no minuto 1 (PvP, Mercado, Troca, Ranking,
// Treinamento Lv 60...). Decisão do dono: os avançados aparecem COM CADEADO e
// o requisito escrito — o jogador vê o que vem pela frente, e isso vira meta.
//
// É REVELAÇÃO, NÃO SEGURANÇA: o cadeado vive só no cliente. O que precisa de
// trava de verdade (gate de estágio, Lance, Pesadelo) continua no servidor.
//
// "Liberado" = o objetivo foi cumprido, coletado ou não. Conta antiga que já
// passou daquele ponto nunca acorda com menu trancado: todo requisito daqui é
// igual ou mais leve que o da cadeia anterior.
//
// Mercado e Troca ficavam atrás do estágio 2, que quase ninguém alcança na
// primeira semana; agora abrem com o primeiro Lord.
//
// Todo objetivo que pede um menu tem esse menu aberto ANTES dele na jornada.
import { PRIMEIROS_PASSOS } from './primeirosPassos'

export type TelaComCadeado =
  | 'tasks' | 'especialidades' | 'profissoes' | 'mercado' | 'troca' | 'bestiario' | 'pvp' | 'ranking' | 'treinamento'

/** Tela → id do objetivo que a libera. */
export const DESBLOQUEIO_POR_TELA: Record<TelaComCadeado, string> = {
  tasks: 'equipe_de_dois',
  bestiario: 'cinco_especies',
  pvp: 'treinador_10',
  ranking: 'treinador_10',
  especialidades: 'primeiro_lord',
  profissoes: 'primeiro_lord',
  mercado: 'primeiro_lord',
  troca: 'primeiro_lord',
  // A hunt de Treinamento (Lv 60): não é tela, mas entra na mesma regra.
  treinamento: 'tres_biomas',
}

/** O nome que o jogador lê no menu. */
export const NOME_DA_TELA: Record<TelaComCadeado, string> = {
  tasks: 'Contratos', bestiario: 'Bestiário', pvp: 'PvP', ranking: 'Ranking',
  especialidades: 'Especialidades', profissoes: 'Profissões', mercado: 'Mercado', troca: 'Troca', treinamento: 'Treinamento',
}

export function passoQueLibera(tela: string): string | null {
  return (DESBLOQUEIO_POR_TELA as Record<string, string>)[tela] ?? null
}

/** Nomes dos menus que este objetivo abre. */
export function telasQueOPassoAbre(passoId: string): string[] {
  return (Object.keys(DESBLOQUEIO_POR_TELA) as TelaComCadeado[])
    .filter(t => DESBLOQUEIO_POR_TELA[t] === passoId).map(t => NOME_DA_TELA[t])
}

/** Nomes dos menus que um capítulo inteiro abre, na ordem dos objetivos. */
export function telasQueOCapituloAbre(capitulo: number): string[] {
  return PRIMEIROS_PASSOS.filter(p => p.capitulo === capitulo).flatMap(p => telasQueOPassoAbre(p.id))
}

/** O requisito de um cadeado: cita o objetivo pelo nome, e o capítulo em que ele está. */
export function textoDoRequisito(passoId: string, curto = false, paraUsar = false): string {
  const p = PRIMEIROS_PASSOS.find(x => x.id === passoId)
  if (!p) return ''
  if (curto) return `Cap. ${p.capitulo}`
  return paraUsar
    ? `Você pode olhar à vontade. Para usar, conclua o objetivo “${p.titulo}” (Capítulo ${p.capitulo}).`
    : `Abre ao concluir o objetivo “${p.titulo}” (Capítulo ${p.capitulo}).`
}
