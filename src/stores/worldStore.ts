// Arvore de estado EFEMERA de combate — porta o `currentWorld`/`world` de
// main.js. Nunca persistida (reconstruida do zero a cada troca de cena, ver
// buildHospitalWorld/buildMapWorld no original). Separada de
// gameStateStore.ts (persistente) de proposito — vidas/frequencias de
// update bem diferentes (world muda a 60/s, gameState muda em eventos
// discretos do jogador/economia).
//
// Fase 3 do plano: so a FORMA do estado + o mecanismo de update. Era immer; desde
// 24/12/2026 e `atualizarMundo`, com a mesma semantica e sem Proxy.
// As funcoes de sistema (movimento/combate/auto/captura) que de fato mutam
// isso todo tick sao Fase 4 (engine/systems/*.ts) — elas vao chamar
// `useWorldStore.getState().update(draft => { ... })` (ou uma acao mais
// especifica que eu adicionar la) pra escrever no draft imer com a mesma
// ergonomia de mutacao direta que o codigo vanilla ja tinha
// (`draft.enemies[i].x = novoX`), so que produzindo estado imutavel por
// baixo.
//
// O desenho no canvas (Fase 5) le `useWorldStore.getState()` direto dentro
// do proprio loop de rAF do componente <GameCanvas> — NAO via hook/selector
// — pra nao disparar re-render do React 60x/s so pra redesenhar pixel (ver
// "Decisao de implementacao: estado do motor" no plano). Componentes de UI
// que precisam saber de um campo especifico (ex: HP do poke ativo pro HUD)
// usam selector normal (`useWorldStore(s => s.player?.poke.hp)`) e so
// re-renderizam quando aquele campo muda de verdade.
import { create } from 'zustand'
import type { ClimaTipo, SalaAtiva, WorldState } from '@/engine/types'
import { atualizarMundo } from './atualizarMundo'
import { reconciliarSalaDaAutoridade } from '@/engine/systems/salaSystem'
import type { Rng } from '@/core/rng'

// `emptyWorldState` mora em `engine/worldState.ts` desde PH-148 — ela e a forma
// do estado do MOTOR, e este arquivo puxa React por causa do `create`. Reexportada
// aqui pra os call sites do cliente continuarem apontando pro mesmo lugar.
import { emptyWorldState } from '@/engine/worldState'
export { emptyWorldState }

export interface WorldStore extends WorldState {
  // Troca o mundo inteiro (equivalente a `currentWorld = buildXWorld()` no
  // original) — usado nas transicoes de cena (Hospital <-> hunt).
  setWorld: (world: WorldState) => void
  resetWorld: () => void
  // Escotilha generica pros sistemas da Fase 4 mutarem o draft imer direto,
  // com a mesma ergonomia de mutacao em lugar que o codigo vanilla ja tinha.
  update: (recipe: (draft: WorldState) => void) => void
  // Sorteia usando o Rng do mundo E persiste o avanco da sequencia.
  //
  // Necessario porque `getState().rng` e estado publicado (congelado em desenvolvimento) e
  // `nextFloat` muta o estado do gerador — passar o rng congelado direto pra
  // qualquer helper de sorteio estoura com "Cannot assign to read only property
  // 'state'". Foi um bug real: `chooseStarter` fazia exatamente isso e quebrava
  // a criacao do primeiro POKE. Dentro do `update` o rng e um draft mutavel,
  // entao o avanco da sequencia fica gravado em vez de se perder.
  sortear: <T>(fn: (rng: Rng) => T) => T
  // Sobrescreve a sala com a AUTORITATIVA do servidor. A simulacao local
  // sorteia a propria (ela e predicao e tem sequencia de sorteio propria), e
  // quem decidiu o pool e o loot creditados foi o servidor.
  definirSala: (sala: SalaAtiva | null, clima?: ClimaTipo | null) => void
}

export const useWorldStore = create<WorldStore>()((publicar) => {
  // `true`: troca o estado inteiro, para uma chave apagada na receita sumir mesmo.
  const set = (receita: (draft: WorldStore) => void) => publicar((atual) => atualizarMundo(atual, receita), true)
  return {
    ...emptyWorldState(),

    setWorld: (world) =>
      set((draft) => {
        Object.assign(draft, world)
      }),

    resetWorld: () =>
      set((draft) => {
        Object.assign(draft, emptyWorldState())
      }),

    update: (recipe) => set((draft) => recipe(draft)),

    sortear: (fn) => {
      let resultado: ReturnType<typeof fn>
      set((draft) => { resultado = fn(draft.rng) })
      return resultado!
    },

    definirSala: (sala, clima) =>
      set((draft) => {
        // Resposta atrasada da cacada: a arena nao tem sala. Sem isto o fundo do
        // sub-bioma entrava no meio do duelo (`backgroundParaSala`).
        if (draft.arena) return
        // A REGRA mora no motor (salaSystem.ts#reconciliarSalaDaAutoridade), e
        // nao aqui: trocar de sala e trocar mapa, grade de colisao, ponto de
        // nascimento e inimigos em campo — cadeia que ja existe pra transicao
        // local. Este store escrevia `draft.sala` direto, e era exatamente isso
        // que deixava o HUD numa sala e o desenho em outra.
        reconciliarSalaDaAutoridade(draft, sala, clima)
      }),
  }
})
