// Servidor de mentira da bancada (jornada-completa.html?cheio): responde as RPCs
// das telas que nascem vazias sem rede. Nada sai da maquina; escrita so diz "ok".
import type { QueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { createRng } from '@/core/rng'
import { SPECIES, averageIvPercent, createPokeInstance, type PokeInstance } from '@/data/pokes'
import { pokeToRow } from '@/data/remote/playerMapper'
import { FAIXAS_DE_GINASIO, TIPOS_DE_GINASIO, idDoGinasio } from '@/data/ginasios'
import { CATALOGO_DE_CONQUISTAS } from '@/data/generated/conquistas.generated'
import { useAuthStore } from '@/stores/authStore'
import { useConquistasStore } from '@/stores/conquistasStore'
import { useGameStateStore } from '@/stores/gameStateStore'

const EU = '00000000-0000-4000-8000-000000000001'
const NOMES = ['Misty_BR', 'Brock88', 'GaryOak', 'Lorelai', 'Treinador_nome_longo', 'Tracey']
const em = (h: number) => new Date(Date.now() + h * 3600_000).toISOString()

export function ligar(pokes: PokeInstance[], cliente: QueryClient) {
  const slot = (p: PokeInstance) => ({ pokemon_id: p.uid, golpes: null, rotacao: false, tatica: false })
  const cartao = (i: number, divisao: string, pdl: number) => ({ user_id: `u-${i}`, userId: `u-${i}`, nome: NOMES[i], avatar: null, titulo: null, bot: false, divisao, pdl, moldura: null, posicao: i + 1 })
  const daEquipe = (p: PokeInstance) => ({ species_id: p.speciesId, level: p.level, iv: [20, 20, 20, 20, 20, 20], rarity: p.rarity, is_shiny: p.isShiny, nature: null, active_abilities: p.activeAbilities, golpes_de_maquina: null })
  const contrato = (n: number, o: Record<string, unknown>) => ({ slot: n, speciesId: 'gastly', baseId: 'gastly', raridade: 'incomum', tipo: 'abates', alvo: 120, base: 0, reivindicado: false, chave: null, feito: null, ...o })
  const rpc: Record<string, unknown> = {
    meu_rank_pvp: { mmr: 1240, partidas: 79, pdl: 64, divisao: 'ouro_2', vitorias: 48, derrotas: 31, partidas_hoje: 2, reset_em: em(6) },
    minha_temporada_pvp: { temporada: '2026-12', termina_em: em(140), pico: 'ouro_2', molduras: ['prata', 'ouro'], equipada: 'ouro' },
    meus_presets_pvp: (['ataque', 'defesa'] as const).flatMap((tipo) => [1, 2, 3].map((posicao) => ({ tipo, posicao, nome: posicao === 1 ? 'Time principal' : '', slots: posicao === 1 ? pokes.slice(0, 5).map(slot) : [], ativo: posicao === 1, atualizado_em: em(-9) }))),
    top_da_liga_pvp: { divisao: 'ouro_2', posicao: 12, total: 40, top: [cartao(0, 'ouro_3', 97), cartao(1, 'ouro_3', 81), cartao(4, 'ouro_2', 70)] },
    cartao_pvp: cartao(0, 'ouro_2', 64),
    ginasios_estado: {
      ginasios: FAIXAS_DE_GINASIO.flatMap((f) => TIPOS_DE_GINASIO.map((t, i) => ({ id: idDoGinasio(t, f.nivel), tipo: t, faixa: f.nivel, taxa: 5000, taxaDestronar: 25000, liderId: i % 4 === 1 ? `u-${i % 6}` : null, liderNome: i % 4 === 1 ? NOMES[i % 6] : 'Brock', equipe: pokes.slice(0, 6).map(daEquipe), mandatoAte: em(50), ganhos: null, defesa: null, candidatoNome: i === 1 ? 'Lorelai' : null, candidatoTicks: i === 1 ? 1400 : null }))),
      insignias: TIPOS_DE_GINASIO.slice(0, 6).map((t) => idDoGinasio(t, FAIXAS_DE_GINASIO[0].nivel)), desafiosHoje: 1, desafiosPorDia: 2, pendentes: [],
    },
    historico_do_ginasio: [
      { desafiante: 'GaryOak', lider: 'Brock', liderHumano: false, duelo: 'insignia', resultado: 'vitoria', ticks: 900, repasse: 0, quando: em(-3) },
      { desafiante: 'Treinador_nome_longo', lider: 'Lorelai', liderHumano: true, duelo: 'destronar', resultado: 'derrota', ticks: 1500, repasse: 12500, quando: em(-30) },
    ],
    mural_de_lideres: {
      atuais: TIPOS_DE_GINASIO.slice(0, 5).map((t, i) => ({ ginasioId: idDoGinasio(t, FAIXAS_DE_GINASIO[0].nivel), liderId: `u-${i}`, liderNome: NOMES[i], mandatoAte: em(20 + i * 9) })),
      hall: NOMES.map((nome, i) => ({ userId: `u-${i}`, nome, defesas: 40 - i * 6, mandatos: 9 - i, ginasiosAtuais: i < 2 ? 2 - i : 0 })),
    },
    mural_de_contratos: { dia: '2026-12-25', refreshes: 0, trocaDeUso: true, contratos: [
      contrato(0, {}), contrato(1, { speciesId: 'pikachu', baseId: 'pichu', raridade: 'raro', tipo: 'shiny', alvo: 1 }),
      contrato(2, { speciesId: 'charizard', baseId: 'charmander', alvo: 200 }),
      contrato(3, { speciesId: 'abra', baseId: 'abra', tipo: 'uso_especie', alvo: 300, feito: 120, chave: 'dominio:abra' }),
      contrato(4, { speciesId: 'dratini', baseId: 'dratini', raridade: 'ultra', reivindicado: true }),
    ] },
  }
  // A mesa de troca funciona de verdade aqui: por, tirar, confirmar e cancelar.
  // ?troca=nada (sem mesa), ?troca=convite (convite recebido); ausente = mesa aberta.
  // `window.trocaFicticia` mexe no lado do outro jogador.
  const query = new URLSearchParams(location.search)
  const modo = query.get('cheio') === 'convite' ? 'convite' : query.get('troca')
  const troca: Record<string, unknown> = { id: 't-1', anfitriao_id: 'u-0', convidado_id: EU, estado: modo === 'convite' ? 'convidada' : modo === 'nada' ? 'cancelada' : 'aberta', criada_em: em(0), expira_em: em(0.2), encerrada_por: null, encerrada_em: null, versao: 3, versao_confirmada_anfitriao: 3, versao_confirmada_convidado: null }
  const RARIDADES = ['comum', 'incomum', 'raro', 'ultra', 'legendary', 'mythic'] as const
  const mochila = Object.keys(SPECIES).slice(0, 70).map((id, i) => ({ ...createPokeInstance(createRng(900 + i), id, 5 + i, { uid: `bag-${i}` }), rarity: RARIDADES[i % 6], isShiny: i % 6 === 4 && i % 4 === 0, locked: i % 11 === 3 }))
  useGameStateStore.setState((s) => ({ biomaProgress: { ...s.biomaProgress, marinho: 1 }, bagPokes: [...s.bagPokes, ...mochila], items: { ...s.items, leftovers: 1, fire_stone: 3 } }))
  const guardados = new Map(mochila.map((p) => [p.uid, p]))
  const linha = (p: PokeInstance) => ({ ...pokeToRow(EU, p, 'bag', null), original_trainer: 'Misty_BR', created_at: em(-40) })
  const oferta = (id: string, dono: string, o: Record<string, unknown>) => ({ id, sessao_id: 't-1', dono_id: dono, tipo: 'poke', poke_uid: id, item_id: null, quantidade: 1, species_id: null, level: null, is_shiny: false, rarity: null, iv_percent: null, poke: null, ...o })
  const ofertaDe = (p: PokeInstance, dono: string) => oferta(`of-${p.uid}`, dono, { poke_uid: p.uid, species_id: p.speciesId, level: p.level, is_shiny: p.isShiny, rarity: p.rarity, iv_percent: Math.round(averageIvPercent(p.ivs)), poke: linha(p) })
  const dele = [
    { ...createPokeInstance(createRng(77), 'dragonite', 62, { uid: 'dele-1' }), rarity: 'mythic', isShiny: true, itemSegurado: 'leftovers' } as PokeInstance,
    { ...createPokeInstance(createRng(78), 'gyarados', 47, { uid: 'dele-2' }), rarity: 'raro' } as PokeInstance,
  ]
  let mesa = [...dele.map((p) => ofertaDe(p, 'u-0')), oferta('of-item', 'u-0', { tipo: 'item', poke_uid: null, item_id: 'ultra_ball', quantidade: 25 })]
  let avisarTroca = () => {}
  const mudou = () => { troca.versao = Number(troca.versao) + 1; return { ...troca } }
  const daTroca: Record<string, (p: Record<string, unknown>) => unknown> = {
    minha_troca: () => ({ sessao: ['aberta', 'convidada'].includes(String(troca.estado)) ? { ...troca } : null, agora: em(0) }),
    aceitar_troca: () => { troca.estado = 'aberta'; return { ...troca } },
    encerrar_troca: () => { troca.estado = 'cancelada'; troca.encerrada_por = EU; mesa = []; return { ...troca } },
    por_poke_na_mesa: (p) => { mesa.push(ofertaDe(guardados.get(String(p.p_poke_id))!, EU)); return mudou() },
    tirar_poke_da_mesa: (p) => { mesa = mesa.filter((l) => l.poke_uid !== p.p_poke_id); return mudou() },
    por_item_na_mesa: (p) => { mesa.push(oferta(`of-${p.p_item_id}`, EU, { tipo: 'item', poke_uid: null, item_id: p.p_item_id, quantidade: p.p_quantidade })); return mudou() },
    tirar_item_da_mesa: (p) => { mesa = mesa.filter((l) => l.dono_id !== EU || l.item_id !== p.p_item_id); return mudou() },
    confirmar_troca: () => { troca.versao_confirmada_convidado = troca.versao; if (troca.versao_confirmada_anfitriao === troca.versao) troca.estado = 'concluida'; return { ...troca } },
    desconfirmar_troca: () => { troca.versao_confirmada_convidado = null; return { ...troca } },
  }
  Object.assign(window, { trocaFicticia: {
    esvaziar: () => { mesa = mesa.filter((l) => l.dono_id === EU); mudou(); avisarTroca() },
    confirmar: () => { troca.versao_confirmada_anfitriao = troca.versao; avisarTroca() },
    cancelar: () => { troca.estado = 'cancelada'; troca.encerrada_por = 'u-0'; mesa = []; avisarTroca() },
  } })
  const tabelas: Record<string, (unico: boolean) => unknown> = {
    troca_sessao: () => ({ ...troca }),
    troca_oferta: () => [...mesa],
    troca_log: () => [
      { id: 'l-1', anfitriao_id: EU, convidado_id: 'u-2', executada_em: em(-20), oferta: [{ dono: EU, ...ofertaDe(mochila[5], EU) }, { dono: 'u-2', ...ofertaDe(mochila[16], 'u-2') }, { dono: 'u-2', tipo: 'item', item_id: 'ultra_ball', quantidade: 12 }] },
      { id: 'l-2', anfitriao_id: 'u-3', convidado_id: EU, executada_em: em(-90), oferta: [{ dono: EU, tipo: 'poke', poke_uid: 'x', quantidade: 1 }] },
    ],
    pvp_historico: () => [0, 1, 2, 3, 4].map((i) => ({ id: `h-${i}`, sessao_id: `s-${i}`, anfitriao_id: i % 2 ? EU : `u-${i}`, convidado_id: i % 2 ? `u-${i}` : EU, vencedor_id: i === 2 ? null : i % 3 ? EU : `u-${i}`, encerrada_em: em(-i * 5), modo: 'ranqueado', pdl_delta_anfitriao: 18, pdl_delta_convidado: i % 3 ? 12 : -14 })),
    treinadores_publico: (unico) => (unico ? { user_id: 'u-0', trainer_name: NOMES[0], avatar: null, trainer_level: 42, trainer_exp: 1 } : NOMES.map((n, i) => ({ user_id: `u-${i}`, trainer_name: n, avatar: null }))),
  }
  class Consulta {
    private unico = false
    constructor(private tabela: string) {}
    maybeSingle() { this.unico = true; return this } single() { this.unico = true; return this }
    then<T>(ok: (v: { data: unknown; error: null }) => T) { return Promise.resolve().then(() => ok({ data: tabelas[this.tabela]?.(this.unico) ?? (this.unico ? null : []), error: null })) }
  }
  for (const m of ['select', 'eq', 'in', 'neq', 'is', 'gt', 'lt', 'gte', 'or', 'order', 'limit', 'ilike']) (Consulta.prototype as unknown as Record<string, unknown>)[m] = function (this: unknown) { return this }
  const canal = { on: (_t: string, _f: unknown, cb?: (m: unknown) => void) => { if (cb) { const antes = avisarTroca; avisarTroca = () => { antes(); cb({ event: 'UPDATE', payload: {} }) } } return canal }, subscribe: () => canal }
  Object.assign(supabase, { from: (t: string) => new Consulta(t), rpc: async (n: string, p?: Record<string, unknown>) => ({ data: daTroca[n]?.(p ?? {}) ?? rpc[n] ?? { mensagem: 'Feito.' }, error: null }), channel: () => canal, removeChannel: async () => 'ok' })
  Object.assign(supabase.auth, { getSession: async () => ({ data: { session: { user: { id: EU } } }, error: null }) })

  const fixar = () => { if (useAuthStore.getState().user?.id !== EU) useAuthStore.setState({ user: { id: EU } as never, loading: false }) }
  fixar(); useAuthStore.subscribe(fixar)
  const ids = CATALOGO_DE_CONQUISTAS.slice(0, 24).map((c) => c.id)
  useConquistasStore.setState({ carregado: true, titulo: 'esp:FIRE:7', vitrine: ids.slice(0, 3), desbloqueadas: Object.fromEntries(ids.map((i) => [i, '2026-11-01'])) })
  const st = useGameStateStore.getState()
  useGameStateStore.setState({
    especialidades: { ...st.especialidades, FIRE: { dano: 7, defesa: 4 }, WATER: { dano: 10, defesa: 10 }, GHOST: { dano: 3, defesa: 2 } },
    pokedexKills: { ...st.pokedexKills, gastly: { normal: 86, shiny: 0 }, pikachu: { normal: 30, shiny: 1 } },
    ovos: [{ id: 'o-1', speciesId: 'dratini', raridade: 'ultra', shiny: false, abatesRestantes: 340, naEquipe: false }, { id: 'o-2', speciesId: 'eevee', raridade: 'raro', shiny: false, abatesRestantes: 90, naEquipe: false }],
  })
  cliente.setQueryData(['perfil-publico', 'u-0'], { nome: NOMES[0] })
  cliente.setQueryData(['perfil'], { rank: 128, totalJogadores: 2417, segundosJogados: 412_380, contaCriadaEm: '2026-08-14T12:00:00Z', noHallDaFama: '2026-11-20T18:30:00Z' })
  cliente.setQueryData(['capturas-recentes'], pokes.map((p, i) => ({ ...p, capturedAt: em(-i * 24) })))
  cliente.setQueryData(['insignias', EU], new Set(TIPOS_DE_GINASIO.slice(0, 9).map((t) => idDoGinasio(t, FAIXAS_DE_GINASIO[0].nivel))))
}
