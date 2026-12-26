// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { SPECIES } from '@/data/pokes'
import { ITEMS } from '@/data/items'
import { STARTER_HUNT_ID } from '@/data/huntSpawnOverrides'
import { MAPS } from '@/data/maps'
import { TETOS_DA_DEMO } from '@/data/remote/concluirDemo'
import { definirDemo } from '@/lib/modoDemo'
import { servidorAtivo } from '@/data/remote/servidor'
import {
  COMPRA, KIT, NIVEL_MAXIMO_DA_DEMO, NIVEL_MAXIMO_DO_TREINADOR, PASSOS_DA_DEMO, ROTEIRO, alvosDoPasso, foraDoLugar, passoAoRetomar, proximoPasso, tarefaNaJanela, type Retrato,
} from './roteiro'
import { cobertoPorJanela } from './medir'
import { TEXTOS_DA_DEMO } from './textos'
import { INICIAIS_NA_VITRINE } from './vitrine'
import { RIVAL } from './jogoLocal'
import { retomarCopia } from './demoStore'
import { useUiStore } from '@/stores/uiStore'

const nada: Retrato = {
  emHunt: false, tela: null, autoAberto: false, abates: 0, pokes: 1, pokeBolas: 6, pocoes: 5,
  compradas: { poke_ball: 0, potion: 0 }, autoCatch: false, caido: false, pertoDoProfessor: false,
  explorou: false, confirmado: false, segundos: 0,
}
const com = (r: Partial<Retrato>): Retrato => ({ ...nada, ...r })

afterEach(() => definirDemo(false))

describe('roteiro da demo', () => {
  it('nenhum passo comeca ja cumprido, e cada um tem um estado que o cumpre', () => {
    const cumpre: Record<string, Partial<Retrato>> = {
      andar: { pertoDoProfessor: true }, kit: { confirmado: true }, 'abrir-hunt': { emHunt: true },
      'primeira-vitoria': { emHunt: true, abates: 1 }, 'ligar-bot': { emHunt: true, autoCatch: true },
      'primeira-captura': { emHunt: true, pokes: 2 }, explorar: { emHunt: true, explorou: true },
      cacar: { emHunt: true, pokeBolas: 0 },
      comprar: { compradas: { poke_ball: COMPRA, potion: COMPRA } },
      rival: { emHunt: true, caido: true }, enfermeira: { caido: false },
      metas: { confirmado: true }, cadastro: { confirmado: true },
    }
    for (const [id, r] of Object.entries(cumpre)) {
      expect(ROTEIRO[id as keyof typeof ROTEIRO].feito(com(r)), id).toBe(true)
      if (id !== 'enfermeira') expect(ROTEIRO[id as keyof typeof ROTEIRO].feito(nada), id).toBe(false)
    }
    expect(ROTEIRO.voltar.feito(com({ emHunt: true, caido: true }))).toBe(false)
    expect(ROTEIRO.voltar.feito(com({ emHunt: false }))).toBe(true)
    expect(ROTEIRO.enfermeira.feito(com({ caido: true }))).toBe(false)
  })

  it('quem sai da hunt no meio do passo e levado de volta', () => {
    expect(foraDoLugar('cacar', nada)).toBe(true)
    expect(alvosDoPasso('cacar', nada)).toEqual(['[data-journey-hunt]'])
    expect(alvosDoPasso('cacar', com({ tela: 'hunts' }))[0]).toBe(`[data-alvo="entrar-${STARTER_HUNT_ID}"]`)
    expect(alvosDoPasso('enfermeira', com({ emHunt: true }))).toEqual(['[data-alvo="doca-hospital"]'])
  })

  it('a Loja pede um item de cada vez, e o ouro do kit chega na primeira compra', () => {
    expect(alvosDoPasso('comprar', com({ tela: 'loja' }))[0]).toContain('poke_ball')
    expect(alvosDoPasso('comprar', com({ tela: 'loja', compradas: { poke_ball: 10, potion: 0 } }))[0]).toContain('potion')
    expect(KIT.ouro).toBeGreaterThanOrEqual(COMPRA * (ITEMS.poke_ball as { buyPrice: number }).buyPrice)
  })

  it('termina no jogo livre e retoma sem o POKE caido', () => {
    expect(proximoPasso('cadastro')).toBe('livre')
    expect(proximoPasso('livre')).toBe('livre')
    expect(passoAoRetomar('enfermeira')).toBe('metas')
    expect(passoAoRetomar('comprar')).toBe('comprar')
  })

  it('cada passo com tarefa tem o texto nos tres idiomas, e as falas cabem na caixa', () => {
    const nomes = { poke: 'Charmander', capturado: 'Zigzagoon', rival: 'Raticate' }
    for (const [idioma, t] of Object.entries(TEXTOS_DA_DEMO)) {
      for (const id of PASSOS_DA_DEMO) {
        if (!ROTEIRO[id].painel) expect(t.tarefas[id], `${idioma}:${id}`).toBeTruthy()
        const falas = t.falas[id]?.(nomes) ?? []
        expect(falas.length, `${idioma}:${id}`).toBeLessThanOrEqual(3)
        for (const f of falas) expect(f.texto.length, f.texto).toBeLessThanOrEqual(110)
      }
      expect(Object.keys(t).sort(), idioma).toEqual(Object.keys(TEXTOS_DA_DEMO.pt).sort())
    }
  })

  it('a vitrine dos iniciais repete o catalogo', () => {
    for (const p of INICIAIS_NA_VITRINE) {
      expect(SPECIES[p.id].name).toBe(p.nome)
    }
  })

  it('a demo para de dar EXP no mesmo nivel que a conta recebe', () => {
    expect(NIVEL_MAXIMO_DA_DEMO).toBe(TETOS_DA_DEMO.nivelMaximo)
    expect(NIVEL_MAXIMO_DO_TREINADOR).toBe(TETOS_DA_DEMO.nivelDoTreinador)
  })

  it('copia estragada ou de outra versao comeca do zero em vez de travar', () => {
    for (const c of [{ em: Date.now(), inicial: 'charmander', passo: 'passo-que-saiu', jogo: { team: [{ speciesId: 'charmander' }] } }, { em: Date.now(), inicial: 'mew' }, 'x']) {
      localStorage.setItem('poke-demo:v1', JSON.stringify(c))
      expect(retomarCopia()).toBe(false)
      expect(localStorage.getItem('poke-demo:v1')).toBeNull()
    }
  })

  it('na demo o perfil e o analyzer nao abrem: eles escondem o botao do Bot', () => {
    definirDemo(true)
    useUiStore.getState().setPerfilOpen(true)
    useUiStore.getState().setAnalyzerOpen(true)
    expect(useUiStore.getState()).toMatchObject({ perfilOpen: false, analyzerOpen: false })
  })

  it('o rival existe e usa um encontro da propria rota', () => {
    expect(SPECIES[RIVAL.especie]).toBeTruthy()
    expect(MAPS[STARTER_HUNT_ID].enemyPool).toContain(RIVAL.encontro)
  })

  it('com a demo ligada o jogo nao fala com o servidor', () => {
    vi.stubEnv('VITE_SERVIDOR_URL', 'https://exemplo.test')
    definirDemo(true)
    expect(servidorAtivo()).toBe(false)
    vi.unstubAllEnvs()
  })

  it('o funil do banco conhece todos os passos', () => {
    for (const f of ['20261224140000_funil_da_demo_public', '20261224140001_funil_da_demo_dev']) {
      const sql = readFileSync(`supabase/migrations/${f}.sql`, 'utf8')
      for (const id of [...PASSOS_DA_DEMO, 'abriu', 'visual', 'inicial', 'conta-criada']) expect(sql, id).toContain(`'${id}'`)
    }
  })
})

describe('dica com menu aberto', () => {
  it('so fica quando a tarefa se faz na janela aberta', () => {
    expect(tarefaNaJanela('andar', com({ tela: 'equipe' }))).toBe(false)
    expect(tarefaNaJanela('andar', com({ tela: 'hunts' }))).toBe(false)
    expect(tarefaNaJanela('abrir-hunt', com({ tela: 'hunts' }))).toBe(true)
    expect(tarefaNaJanela('cacar', com({ tela: 'hunts' }))).toBe(true)
    expect(tarefaNaJanela('comprar', com({ tela: 'loja' }))).toBe(true)
    expect(tarefaNaJanela('comprar', com({ tela: 'mochila' }))).toBe(false)
    expect(tarefaNaJanela('ligar-bot', com({ emHunt: true, autoAberto: true }))).toBe(true)
    expect(tarefaNaJanela('cacar', com({ emHunt: true, autoAberto: true }))).toBe(false)
  })

  it('a seta some atras de uma janela, mas aponta para o que esta dentro dela', () => {
    document.body.innerHTML = '<div id="doca"></div><section data-window="panel"><button id="comprar"></button></section>'
    const caixa = { left: 0, top: 0, width: 10, height: 10 }
    const naFrente = (sel: string) => { document.elementFromPoint = () => document.querySelector(sel) }
    naFrente('#comprar')
    expect(cobertoPorJanela('@professor', caixa)).toBe(true)
    expect(cobertoPorJanela('#doca', caixa)).toBe(true)
    expect(cobertoPorJanela('#comprar', caixa)).toBe(false)
    naFrente('#doca')
    expect(cobertoPorJanela('@professor', caixa)).toBe(false)
    document.body.innerHTML = ''
  })
})
