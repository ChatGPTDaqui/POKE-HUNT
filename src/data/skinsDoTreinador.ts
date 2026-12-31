// Skins do TREINADOR em campo (o boneco que anda atras do POKE, 08/10).
//
// Cada skin e uma pasta em `assets/treinadores/campo/<id>/` com `Walk-Anim.webp`
// e `Idle-Anim.webp` (sem perda, de scripts/tiras-para-webp.mjs) com recortes RGBA na resolução original (8 direções).
// Geometria gerada por scripts/arte/importar-treinadores-sem-perda.cjs.
//
// Nao confundir com a FOTO de perfil (`avatares.ts`): a foto e social, os
// outros jogadores veem; a skin so aparece no campo do proprio jogador.

import quadros from './quadrosDoTreinador.json'

// SKIN DESBLOQUEAVEL (decisao do dono, 17/10/2026): gratis sao so as que a
// franquia da de graca — os protagonistas jogaveis (Red, May, Dawn) e o
// Mochileiro generico. As outras pedem MERITO: uma conquista do jogador. Nunca
// compradas, coerente com as conquistas (so cosmetico, mérito proprio).
//
// O SERVIDOR E QUEM DECIDE: `definir_skin_treinador` recusa skin trancada, e
// a regra de cada uma esta escrita la tambem. `skinsDesbloqueaveis.test.ts`
// compara os dois lados — skin nova entra aqui E na migration.
//
// Skin nova (o dono faz as sprites e introduz aos poucos): uma linha em
// SKINS_PLANEJADAS e a regra na proxima migration de skins. Ela so aparece no jogo
// depois de scripts/arte/treinadores-de-campo.json + importador.
export type DesbloqueioDeSkin =
  | { t: 'gratis' }
  /** Desbloqueia quando o jogador tem a conquista. `dica` e o texto da tela. */
  | { t: 'conquista'; id: string; dica: string }
  /** Vale enquanto o talento de marco da profissao estiver ativo (o reset tira). */
  | { t: 'marco'; id: string; dica: string }

export interface SkinDoTreinador {
  id: string
  nome: string
  desbloqueio: DesbloqueioDeSkin
}

/** Todas as skins com regra decidida, inclusive as que esperam a arte. */
export const SKINS_PLANEJADAS: readonly SkinDoTreinador[] = [
  { id: 'mochila', nome: 'Mochileiro', desbloqueio: { t: 'gratis' } },
  { id: 'red', nome: 'Red', desbloqueio: { t: 'gratis' } },
  { id: 'may', nome: 'May', desbloqueio: { t: 'gratis' } },
  { id: 'dawn', nome: 'Dawn', desbloqueio: { t: 'gratis' } },
  { id: 'carvalho', nome: 'Professor Carvalho', desbloqueio: { t: 'conquista', id: 'assistente_do_professor', dica: 'Registre 100 espécies na Pokédex.' } },
  { id: 'jessie', nome: 'Jessie', desbloqueio: { t: 'conquista', id: 'decolando_de_novo', dica: 'Conquista secreta da Equipe Rocket.' } },
  { id: 'brock', nome: 'Brock', desbloqueio: { t: 'conquista', id: 'primeira_insignia', dica: 'Conquiste uma insígnia de ginásio.' } },
  { id: 'misty', nome: 'Misty', desbloqueio: { t: 'conquista', id: 'psyduck_nunca_evolui', dica: 'Tenha um Psyduck nível 100.' } },
  { id: 'lance', nome: 'Lance', desbloqueio: { t: 'conquista', id: 'campeao', dica: 'Vença o Campeão Lance.' } },
  { id: 'cynthia', nome: 'Cynthia', desbloqueio: { t: 'conquista', id: 'mestre_pokemon', dica: 'Conquiste a platina: Mestre Pokémon.' } },
  // Uma para cada foto de perfil (24/12/2026). A regra ja vale no servidor; a skin
  // aparece sozinha quando o importador gravar a folha dela em quadrosDoTreinador.json.
  // Em 25/12/2026 chegaram 23 e em 30/12 Blaine e Agatha; Serena e N ainda esperam a folha.
  { id: 'blue', nome: 'Blue', desbloqueio: { t: 'conquista', id: 'time_do_blue', dica: 'Tenha na equipe Pidgeot, Alakazam, Rhydon, Arcanine, Exeggutor e Gyarados.' } },
  { id: 'giovanni', nome: 'Giovanni', desbloqueio: { t: 'conquista', id: 'liga_elite_completa', dica: 'Conquiste as 18 insígnias da Liga Elite.' } },
  { id: 'agatha', nome: 'Agatha', desbloqueio: { t: 'conquista', id: 'elite_four_de_kanto', dica: 'Derrote 1.000 POKEs de cada tipo: Gelo, Lutador, Fantasma e Dragão.' } },
  { id: 'blaine', nome: 'Blaine', desbloqueio: { t: 'conquista', id: 'fosseis_vivos', dica: 'Tenha Omanyte, Kabuto e Aerodactyl ao mesmo tempo.' } },
  { id: 'steven', nome: 'Steven Stone', desbloqueio: { t: 'conquista', id: 'pedras_do_steven', dica: 'Tenha um Metagross nível 100.' } },
  { id: 'wallace', nome: 'Wallace', desbloqueio: { t: 'conquista', id: 'feebas_bela', dica: 'Evolua um Feebas até Milotic.' } },
  { id: 'maxie', nome: 'Maxie', desbloqueio: { t: 'conquista', id: 'cacador_de_tempestades', dica: 'Cace 5 horas em cada clima: chuva, sol, granizo, areia, neve e névoa.' } },
  { id: 'ash', nome: 'Ash', desbloqueio: { t: 'conquista', id: 'pikachu_na_cabeca', dica: 'Cace por 100 horas com um Pikachu como POKE ativo.' } },
  { id: 'james', nome: 'James', desbloqueio: { t: 'conquista', id: 'decolando_de_novo', dica: 'Conquista secreta da Equipe Rocket.' } },
  { id: 'recruta-rocket', nome: 'Recruta Rocket', desbloqueio: { t: 'conquista', id: 'cem_milhoes', dica: 'Ganhe 100.000.000 de ouro caçando.' } },
  { id: 'recruta-rocket-f', nome: 'Recruta Rocket (ela)', desbloqueio: { t: 'conquista', id: 'dez_mil_capturas', dica: 'Capture 10.000 POKEs.' } },
  { id: 'archer', nome: 'Archer', desbloqueio: { t: 'conquista', id: 'terror_dos_guardioes', dica: 'Derrote 2.000 Guardiões ou Lords.' } },
  { id: 'ariana', nome: 'Ariana', desbloqueio: { t: 'conquista', id: 'divisao_ouro', dica: 'Chegue à divisão Ouro do PvP ranqueado.' } },
  { id: 'leaf', nome: 'Leaf', desbloqueio: { t: 'conquista', id: 'pokedex_de_kanto', dica: 'Registre todas as espécies de Kanto do jogo (menos lendárias).' } },
  { id: 'ethan', nome: 'Ethan', desbloqueio: { t: 'conquista', id: 'pokedex_de_johto', dica: 'Registre todas as espécies de Johto do jogo (menos lendárias).' } },
  { id: 'lyra', nome: 'Lyra', desbloqueio: { t: 'conquista', id: 'nove_iniciais', dica: 'Tenha os 9 iniciais de Kanto, Johto e Hoenn.' } },
  { id: 'silver', nome: 'Silver', desbloqueio: { t: 'conquista', id: 'cem_vitorias_pvp', dica: 'Vença 100 duelos PvP.' } },
  { id: 'serena', nome: 'Serena', desbloqueio: { t: 'conquista', id: 'eeveelucao', dica: 'Tenha Vaporeon, Jolteon, Flareon, Espeon e Umbreon ao mesmo tempo.' } },
  { id: 'n', nome: 'N', desbloqueio: { t: 'conquista', id: 'versatil', dica: 'Cace 1 hora com um POKE de cada um dos 18 tipos em campo.' } },
  { id: 'sabrina', nome: 'Sabrina', desbloqueio: { t: 'conquista', id: 'cinco_perfeitos', dica: 'Tenha um POKE com 5 atributos individuais no máximo (31).' } },
  { id: 'erika', nome: 'Erika', desbloqueio: { t: 'conquista', id: 'colecionador', dica: 'Tenha 150 espécies diferentes capturadas por você.' } },
  { id: 'koga', nome: 'Koga', desbloqueio: { t: 'conquista', id: 'scyther_ferido', dica: 'Tenha um Scyther de raridade Comum no nível 100.' } },
  { id: 'bruno', nome: 'Bruno', desbloqueio: { t: 'conquista', id: 'bruno_e_o_onix', dica: 'Derrote 1.000 Onix.' } },
  { id: 'lorelei', nome: 'Lorelei', desbloqueio: { t: 'conquista', id: 'insignia_sea_ruby', dica: 'Limpe o estágio 10 do bioma Gélido.' } },
  { id: 'whitney', nome: 'Whitney', desbloqueio: { t: 'conquista', id: 'tudo_cor_de_rosa', dica: 'Tenha 6 POKEs rosa na equipe.' } },
  { id: 'morty', nome: 'Morty', desbloqueio: { t: 'conquista', id: 'oculto_e_brilhante', dica: 'Tenha um shiny com a habilidade oculta.' } },
  { id: 'clair', nome: 'Clair', desbloqueio: { t: 'conquista', id: 'dragonite_invicto', dica: 'Limpe o estágio 10 de um bioma no Modo Pesadelo.' } },
  // Profissoes (30/12/2026): marcos de 60% e 100% de cada arvore.
  { id: 'mentor-60', nome: 'Mentor', desbloqueio: { t: 'marco', id: 'm_olhar', dica: 'Libere o marco de 60% da profissão Mentor.' } },
  { id: 'mentor-100', nome: 'Mestre da Academia', desbloqueio: { t: 'marco', id: 'm_turma', dica: 'Libere o marco de 100% da profissão Mentor.' } },
  { id: 'criador-60', nome: 'Criador', desbloqueio: { t: 'marco', id: 'c_heranca', dica: 'Libere o marco de 60% da profissão Criador.' } },
  { id: 'criador-100', nome: 'Guardião da Linhagem', desbloqueio: { t: 'marco', id: 'c_pura', dica: 'Libere o marco de 100% da profissão Criador.' } },
  { id: 'pesquisador-60', nome: 'Pesquisador', desbloqueio: { t: 'marco', id: 'p_isca', dica: 'Libere o marco de 60% da profissão Pesquisador.' } },
  { id: 'pesquisador-100', nome: 'Professor', desbloqueio: { t: 'marco', id: 'p_amuleto', dica: 'Libere o marco de 100% da profissão Pesquisador.' } },
]

/** O catalogo do jogo: so entra skin com arte importada. */
export const SKINS_DO_TREINADOR: readonly SkinDoTreinador[] = SKINS_PLANEJADAS.filter((s) => s.id in quadros)

/** A skin esta liberada pra quem tem estas conquistas e talentos? Gratis sempre. */
export function skinDesbloqueada(
  skin: SkinDoTreinador, conquistas: Readonly<Record<string, unknown>>,
  talentos: Readonly<Record<string, number>> = {},
): boolean {
  const d = skin.desbloqueio
  if (d.t === 'gratis') return true
  return d.t === 'marco' ? (talentos[d.id] ?? 0) > 0 : conquistas[d.id] != null
}

export const SKIN_PADRAO = 'mochila'

/** Id conhecido devolve ele mesmo; qualquer outro (chave antiga, lixo) cai na padrao. */
export function skinValida(id: string | null | undefined): string {
  return SKINS_DO_TREINADOR.some((s) => s.id === id) ? id! : SKIN_PADRAO
}

export function folhaDaSkin(id: string, anim: 'Walk' | 'Idle'): string {
  // `?v=`: a arte troca mantendo o nome, e /assets/* fica em cache por ate 7 dias
  // (public/_headers). Folha e geometria precisam mudar juntas.
  return `assets/treinadores/campo/${skinValida(id)}/${anim}-Anim.webp?v=${quadroDaSkin(id).versao}`
}

export function quadroDaSkin(id: string) {
  return quadros[skinValida(id) as keyof typeof quadros]
}
