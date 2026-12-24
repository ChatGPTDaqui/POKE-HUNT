// Um icone por efeito da lista unica (data/efeitosVisiveis.ts), pra coluna ao
// lado do POKE, pro simbolo do instante e pro numero de dano. O MESMO icone em
// todos: quem aprende um le os outros.
import type { ElementType } from '@/data/generated/types'
import type { StatDeEstagio } from '@/data/statusEffects'
import { PELES } from '../vfx/paletas'
import { VISUAL_DO_CAMPO, VISUAL_DO_ESTAGIO, VISUAL_DO_TEMPORARIO } from './estados'
import { carimbarSigilo } from './sigilos'

export interface Icone { icone: string; cor: ElementType }

/** Id em `efeitosVisiveis` -> chave do estado que ele representa (estados.ts). */
const CHAVE: Record<string, string> = {
  preso: 'presoAte', atracao: 'atracaoRestante', semente: 'seeded', maldicao: 'curseDot', pesadelo: 'nightmareDot',
  provocado: 'silenciadoAte', repetindo: 'forcedAbilityUntil', bloqueado: 'disabledAbilityUntil', tormento: 'tormentedUntil',
  embargo: 'embargoRestante', curaBloqueada: 'curaBloqueadaAte', perishSong: 'perishCountdown', bocejo: 'yawnTurnos',
  revelado: 'revelado', mirado: 'mirado', tipoForcado: 'tipoForcado', semHabilidade: 'traitAnulada', folga: 'truantDeFolga',
  reflect: 'reflect', lightScreen: 'lightScreen', substituto: 'substitutoHp', safeguard: 'safeguard', mist: 'mist',
  luckyChant: 'luckyChant', wideGuard: 'wideGuard', endure: 'enduraAtiva', regeneracao: 'regenPercent', imuneAoTipo: 'imuneAoTipoVolatil',
  foco: 'estagioDeCritico', flashFire: 'flashFireAtivo', protegido: 'protegida', criticoCerto: 'proximoGolpeCriticoGarantido',
  destinyBond: 'destinyBondAtiva', bastao: 'bastao', golpesCopiados: 'golpesCopiados', atributosDivididos: 'razaoDeAtributos',
  tipoEmBatalha: 'tiposEmBatalha', habilidadeTrocada: 'traitTrocada',
}

export const chaveDoEfeito = (id: string): string | undefined => CHAVE[id]

/** Quem tem desenho no corpo (parede, domo, vinha) nao usa o nome do desenho como icone. */
const ICONE_DO_DESENHO: Record<string, string> = {
  parede: 'escudo', parede_externa: 'cristal', veu: 'escudo', nevoa: 'nuvem', arco: 'escudo', domo: 'escudo', chama: 'chama',
  regeneracao: 'mais', ima: 'asa', grilhao: 'grade', vinha: 'broto', sombras: 'caveira', vento: 'vento', alvo: 'mira',
  holofote: 'sol', teia: 'grade', miragem: 'vulto', espinhos: 'escudo',
}

const SOLTOS: Record<string, Icone> = {
  preparando: { icone: 'repetir', cor: 'NORMAL' }, cansado: { icone: 'gota', cor: 'WATER' }, habilidade: { icone: 'estrela', cor: 'FAIRY' },
  'status-burn': { icone: 'chama', cor: 'FIRE' }, 'status-poison': { icone: 'caveira', cor: 'POISON' }, 'status-paralysis': { icone: 'raio', cor: 'ELECTRIC' },
  'status-sleep': { icone: 'sonolento', cor: 'PSYCHIC' }, 'status-freeze': { icone: 'cristal', cor: 'ICE' }, 'status-confusion': { icone: 'estrela', cor: 'ELECTRIC' },
}

export function iconeDoEfeito(id: string): Icone | null {
  if (SOLTOS[id]) return SOLTOS[id]
  if (id.startsWith('estagio-')) return VISUAL_DO_ESTAGIO[id.slice(8) as StatDeEstagio] ?? null
  const receita = id.startsWith('temp-') ? VISUAL_DO_TEMPORARIO[id.slice(5)] : VISUAL_DO_CAMPO[CHAVE[id]]
  if (!receita) return null
  return { icone: receita.vaga === 'orbita' ? receita.desenho : ICONE_DO_DESENHO[receita.desenho] ?? 'orbe', cor: receita.cor }
}

/** Causa do dano (types.ts#WorldEffect.causas) -> o icone do efeito que a gerou. Sem entrada, o numero escreve o nome. */
const EFEITO_DA_CAUSA: Record<string, string> = {
  Envenenado: 'status-poison', Queimado: 'status-burn', Confusão: 'status-confusion', Semente: 'semente', Maldição: 'maldicao',
  Pesadelo: 'pesadelo', 'Perish Song': 'perishSong', 'Destiny Bond': 'destinyBond',
}
export function iconeDaCausa(causa: string): Icone | null {
  return EFEITO_DA_CAUSA[causa] ? iconeDoEfeito(EFEITO_DA_CAUSA[causa]) : null
}

const prontos = new Map<string, HTMLCanvasElement>()

/** Carimba o icone centrado, de um bitmap pronto: sao 81 retangulos por icone. */
export function desenharIcone(ctx: CanvasRenderingContext2D, { icone, cor }: Icone, x: number, y: number): void {
  const p = PELES[cor], cores = [p.contorno, p.base, p.meio, p.nucleo] as const
  if (typeof document === 'undefined') { carimbarSigilo(ctx, icone, x, y, cores); return }
  const chave = `${icone}:${cor}`
  let tela = prontos.get(chave)
  if (!tela) {
    tela = document.createElement('canvas')
    tela.width = tela.height = 9
    const c = tela.getContext('2d')
    if (!c) return
    carimbarSigilo(c, icone, 4, 4, cores)
    prontos.set(chave, tela)
  }
  const antes = ctx.imageSmoothingEnabled
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(tela, Math.round(x) - 4, Math.round(y) - 4)
  ctx.imageSmoothingEnabled = antes
}
