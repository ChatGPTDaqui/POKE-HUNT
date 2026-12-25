// Golpes MAGNIFICOS (24/12/2026): os mais fortes, com palco proprio.
// Primeira leva 35; a segunda comeca pelos pilotos rosa, mandibula, tronco e materia.
// Como fazer mais um: docs/operacao/golpes-magnificos.md.
// Lista, corte e conceito de cada um: docs/planos/2026-12-24-golpes-magnificos.md.
import type { EntradaDeCoreografia } from '../tipos'
import { REFERENCIA } from './referencia'
import { BRASA } from './brasa'
import { CEU } from './ceu'
import { ESTRONDO } from './estrondo'
import { FURIA } from './furia'
import { INVESTIDA } from './investida'
import { MARE } from './mare'
import { MATA } from './mata'
import { MENTE } from './mente'
import { PEDRA } from './pedra'
import { PUNHO } from './punho'
import { ROSA } from './rosa'
import { MANDIBULA } from './mandibula'
import { TRONCO } from './tronco'
import { MATERIA } from './materia'
import { FORCA } from './forca'
import { DOJO } from './dojo'
import { TROVAO } from './trovao'
import { ARRANCADA } from './arrancada'
import { JARDIM } from './jardim'
import { VITRAL } from './vitral'
import { VENTO } from './vento'
import { PRISMA } from './prisma'
import { SONHO } from './sonho'
import { BRIGA } from './briga'

const FAMILIAS = [REFERENCIA, BRASA, CEU, ESTRONDO, FURIA, INVESTIDA, MARE, MATA, MENTE, PEDRA, PUNHO, TROVAO, ROSA, MANDIBULA, TRONCO, MATERIA, FORCA, DOJO, ARRANCADA, JARDIM, VITRAL, VENTO, PRISMA, SONHO, BRIGA]
const juntar = (qual: 'single' | 'area'): Record<string, EntradaDeCoreografia> => Object.assign({}, ...FAMILIAS.map((f) => f[qual]))

export const MAGNIFICOS: Readonly<Record<string, EntradaDeCoreografia>> = juntar('single')
export const MAGNIFICOS_DE_AREA: Readonly<Record<string, EntradaDeCoreografia>> = juntar('area')
