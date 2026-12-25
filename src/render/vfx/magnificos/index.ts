// Golpes MAGNIFICOS (24/12/2026): os 35 mais fortes, com palco proprio.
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
import { TROVAO } from './trovao'

const FAMILIAS = [REFERENCIA, BRASA, CEU, ESTRONDO, FURIA, INVESTIDA, MARE, MATA, MENTE, PEDRA, PUNHO, TROVAO]
const juntar = (qual: 'single' | 'area'): Record<string, EntradaDeCoreografia> => Object.assign({}, ...FAMILIAS.map((f) => f[qual]))

export const MAGNIFICOS: Readonly<Record<string, EntradaDeCoreografia>> = juntar('single')
export const MAGNIFICOS_DE_AREA: Readonly<Record<string, EntradaDeCoreografia>> = juntar('area')
