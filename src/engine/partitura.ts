// A PARTITURA DO GOLPE — conceito "Compasso", aprovado pelo dono em 22/12/2026
// (docs/planos/2026-12-22-batalha-do-zero-brainstorm.md).
//
// O motor le os INSTANTES (engine/tempoDoGolpe.ts: dano no contato, trava do
// corpo); o desenho le o resto (render/encenacao.ts). Sem DOM nem `render/`:
// roda no servidor igual ao cliente.
//
// Todo golpe e uma frase de cinco tempos:
//
//   intencao → entrega → CONTATO → consequencia → retomada
//
// Dois relogios. O TEMPO DA FRASE e o que as funcoes daqui recebem; ele PARA nas
// pausas de contato (hitstop). `relogioDaFrase` converte o relogio da tela no da
// frase. Assim corpo de quem bate, corpo de quem apanha e VFX congelam juntos,
// sem nenhum deles saber que existe pausa.
//
// Tudo puro: mesmo instante, mesmo quadro.

export type Modo = 'duelo' | 'campo'
/** `canal` = canaliza sem sair do lugar: status e golpe em area. */
export type Arquetipo = 'contato' | 'projetil' | 'feixe' | 'rajada' | 'canal'
/** Bate encostado no alvo; os outros soltam o golpe de onde estao. */
export const encosta = (a: Arquetipo) => a === 'contato' || a === 'rajada'
export type Peso = 'comum' | 'forte' | 'climax'

/** O que o VFX do golpe diz sobre si (ms desde o nascimento dele). */
export interface VfxDoGolpe { impactos: readonly number[]; duracao: number }

export interface Pausa { em: number; dura: number }

export interface Partitura {
  modo: Modo
  arquetipo: Arquetipo
  peso: Peso
  /** Fim da intencao: o corpo dispara (contato) ou o golpe sai dele (distancia). */
  entrega: number
  /** Nascimento do VFX. */
  soltura: number
  /** Primeiro impacto. */
  contato: number
  /** Instante de cada impacto. */
  impactos: readonly number[]
  ultimo: number
  fimDaConsequencia: number
  fim: number
  pausas: readonly Pausa[]
  /** Quanto a frase dura na tela, com as pausas. */
  duracao: number
}

/** ms. No duelo a acao tem os 3 s so pra ela; no campo os lados os dividem. */
const TEMPOS: Record<Modo, { entrega: number; contato: number; consequencia: number; retomada: number; preparoMinimo: number }> = {
  duelo: { entrega: 700, contato: 1000, consequencia: 850, retomada: 400, preparoMinimo: 500 },
  campo: { entrega: 350, contato: 550, consequencia: 450, retomada: 300, preparoMinimo: 220 },
}
export const PAUSA_POR_PESO: Record<Modo, Record<Peso, number>> = {
  duelo: { comum: 80, forte: 140, climax: 200 },
  campo: { comum: 60, forte: 110, climax: 190 },
}
/** Impacto do meio de um golpe de varios acertos. */
export const PAUSA_DO_MEIO = 60
/** Chuva de impactos (Eruption) nao para a cada um: viraria camera lenta. */
const PAUSAS_DO_MEIO_NO_MAXIMO = 4
/** ms da frase sem as pausas: o turno (3 s) menos a maior soma delas, com folga. */
const FRASE_MAXIMA = 2460
/** A pausa congela a faisca ja aberta, dois quadros depois do toque — no quadro do toque o VFX ainda esta vazio. */
export const FAISCA_ABRE = 35

/**
 * A frase como ela sai no DISPARO: sem pausa, porque ainda nao se sabe se o
 * golpe acerta nem com que forca. Quem resolve o golpe chama `comPeso`.
 */
export function escreverPartitura(modo: Modo, arquetipo: Arquetipo, vfx: VfxDoGolpe): Partitura {
  const T = TEMPOS[modo]
  const voo = vfx.impactos[0] ?? 0
  // Projetil lento: o contato atrasa, pra intencao nunca sumir.
  const contato = Math.max(T.contato, voo + T.preparoMinimo)
  const soltura = contato - voo
  const deLonge = !encosta(arquetipo)
  const entrega = deLonge ? soltura : contato - (T.contato - T.entrega)
  const impactos = (vfx.impactos.length ? vfx.impactos : [0]).map((i) => contato + i - voo)
  const ultimo = impactos[impactos.length - 1]
  // O feixe continua queimando depois de bater: a consequencia espera ele.
  const queima = arquetipo === 'feixe' ? soltura + vfx.duracao * 0.75 : 0
  // Golpe de impactos espalhados (Outrage) encurta a consequencia: a frase
  // inteira, com as pausas, acaba antes de o turno do outro comecar.
  const fimDaConsequencia = Math.max(ultimo + 150, Math.min(Math.max(ultimo + T.consequencia, queima), FRASE_MAXIMA - T.retomada))
  const fim = fimDaConsequencia + T.retomada
  return {
    modo, arquetipo, peso: 'comum', entrega, soltura, contato, impactos, ultimo, fimDaConsequencia, fim, pausas: [],
    duracao: fim,
  }
}

/**
 * O golpe acertou: entram as pausas de contato. `acertos` corta a sequencia
 * quando o alvo cai antes do ultimo.
 */
export function comPeso(p: Partitura, peso: Peso, acertos = p.impactos.length): Partitura {
  const impactos = p.impactos.slice(0, Math.max(1, acertos))
  const ultimo = impactos[impactos.length - 1]
  const comMeio = impactos.length - 1 <= PAUSAS_DO_MEIO_NO_MAXIMO
  const pausas = impactos.filter((em) => comMeio || em === ultimo)
    .map((em) => ({ em: em + FAISCA_ABRE, dura: em === ultimo ? PAUSA_POR_PESO[p.modo][peso] : PAUSA_DO_MEIO }))
  return { ...p, peso, impactos, ultimo, pausas, duracao: p.fim + pausas.reduce((s, q) => s + q.dura, 0) }
}

/** Instante da frase em que o corpo de quem bate volta ao lugar. */
export function corpoLivre(p: Partitura): number {
  if (encosta(p.arquetipo)) return p.ultimo + SEGURA_O_CONTATO + VOLTA[p.modo]
  if (p.arquetipo === 'feixe') return p.fim
  return Math.max(p.soltura + SOLTA_DE_LONGE, p.ultimo) + VOLTA[p.modo] * 0.5
}

/** Relogio da tela → tempo da frase. `pausa` = 0..1 dentro da pausa em curso. */
export function relogioDaFrase(p: Pick<Partitura, 'pausas'>, real: number): { t: number; pausa: number | null } {
  let atraso = 0
  for (const { em, dura } of p.pausas) {
    if (real < em + atraso) break
    if (real < em + atraso + dura) return { t: em, pausa: (real - em - atraso) / dura }
    atraso += dura
  }
  return { t: real - atraso, pausa: null }
}

/** Tempo da frase → relogio da tela (o comeco da pausa, quando cai nela). */
export function instanteNaTela(p: Partitura, t: number): number {
  return t + p.pausas.reduce((s, q) => s + (q.em < t ? q.dura : 0), 0)
}

const limitar = (v: number) => Math.min(1, Math.max(0, v))
const suave = (u: number) => u * u * (3 - 2 * u)
const saida = (u: number) => 1 - (1 - u) ** 3

export interface Corpo {
  /** px de mundo no eixo do golpe: positivo = no sentido dele. */
  ao: number
  /** Altura do salto. */
  salto: number
  /** Esticar/achatar, com o pe no chao. */
  sx: number
  sy: number
}
const PARADO: Readonly<Corpo> = Object.freeze({ ao: 0, salto: 0, sx: 1, sy: 1 })

/** Quanto o corpo recolhe na intencao. */
const RECUO_DO_PREPARO: Record<Modo, number> = { duelo: 9, campo: 6 }
/** Quanto quem encostou segura a pose depois do ultimo impacto. */
export const SEGURA_O_CONTATO = 170
/** Quanto a pose de quem solta de longe fica aberta depois da soltura. */
const SOLTA_DE_LONGE = 220
const VOLTA: Record<Modo, number> = { duelo: 420, campo: 300 }
const ATERRISSAGEM = 130

function amassoDoPouso(desde: number): { sx: number; sy: number } {
  if (desde < 0 || desde >= ATERRISSAGEM) return { sx: 1, sy: 1 }
  const k = Math.sin(Math.PI * (desde / ATERRISSAGEM)) * 0.12
  return { sx: 1 + k, sy: 1 - k }
}

/** O corpo de quem bate. `alcance` = quanto falta pra encostar no alvo. */
export function corpoDeQuemBate(p: Partitura, t: number, alcance: number): Corpo {
  if (t <= 0 || t >= p.fim) return PARADO
  const recuo = RECUO_DO_PREPARO[p.modo]
  if (p.arquetipo === 'canal') {
    // Junta no lugar e explode pra cima: nada de coice num golpe sem direcao.
    if (t < p.soltura) {
      const u = saida(limitar(t / (p.soltura * 0.7)))
      return { ao: 0, salto: 0, sx: 1 + 0.08 * u, sy: 1 - 0.1 * u }
    }
    const d = limitar((t - p.soltura) / 240)
    const k = Math.sin(Math.PI * d)
    const resto = 1 - suave(limitar((t - p.soltura) / 80))
    return { ao: 0, salto: 5 * k, sx: 1 + 0.08 * resto - 0.05 * k, sy: 1 - 0.1 * resto + 0.07 * k }
  }
  if (!encosta(p.arquetipo)) {
    if (t < p.soltura) {
      const u = saida(limitar(t / (p.soltura * 0.7)))
      return { ao: -recuo * 0.6 * u, salto: 0, sx: 1 + 0.08 * u, sy: 1 - 0.1 * u }
    }
    const d = t - p.soltura
    // O corpo joga o golpe pra frente e so entao leva o coice.
    const empurra = d < 70 ? Math.sin((d / 70) * (Math.PI / 2)) : Math.max(0, 1 - (d - 70) / 90)
    const estica = { sx: 1 - 0.08 * empurra, sy: 1 + 0.1 * empurra }
    const de = d < 70 ? -recuo * 0.6 * (1 - d / 70) : 0
    if (p.arquetipo === 'feixe') {
      // Sustenta: escorrega pra tras enquanto o feixe dura.
      const sustenta = p.fimDaConsequencia - p.soltura
      if (d < sustenta) return { ao: de + 4 * empurra - 8 * suave(limitar(d / sustenta)), salto: 0, ...estica }
      return { ao: -8 * (1 - suave(limitar((d - sustenta) / (p.fim - p.fimDaConsequencia)))), salto: 0, sx: 1, sy: 1 }
    }
    const coice = d < 70 ? 0 : -7 * saida(limitar((d - 70) / 80)) * (1 - suave(limitar((d - 180) / 320)))
    return { ao: de + 5 * empurra + coice, salto: 0, ...estica }
  }
  if (t < p.entrega) {
    // Recolhe cedo e SEGURA: e a parte parada que o olho le.
    const u = saida(limitar(t / (p.entrega * 0.6)))
    return { ao: -recuo * u, salto: 0, sx: 1 + 0.1 * u, sy: 1 - 0.13 * u }
  }
  if (t < p.contato) {
    const u = (t - p.entrega) / (p.contato - p.entrega)
    const e = Math.sin(Math.PI * u)
    return { ao: -recuo + (alcance + recuo) * u ** 3, salto: 3 * e, sx: 1 + 0.1 * e, sy: 1 - 0.05 * e }
  }
  const solta = p.ultimo + SEGURA_O_CONTATO
  if (t < solta) {
    // Entre um acerto e o outro o corpo afasta e volta a bater.
    for (let k = 0; k + 1 < p.impactos.length; k++) {
      if (t >= p.impactos[k] && t < p.impactos[k + 1]) {
        const u = (t - p.impactos[k]) / (p.impactos[k + 1] - p.impactos[k])
        return { ao: alcance - (p.arquetipo === 'rajada' ? 6 : 8) * Math.sin(Math.PI * u), salto: 0, sx: 1, sy: 1 }
      }
    }
    return { ao: alcance, salto: 0, sx: 1, sy: 1 }
  }
  const u = limitar((t - solta) / VOLTA[p.modo])
  return { ao: alcance * (1 - suave(u)), salto: 9 * Math.sin(Math.PI * u), ...amassoDoPouso(t - solta - VOLTA[p.modo]) }
}

/** Arremesso de quem levou, em px de mundo. */
const ARREMESSO: Record<Peso, number> = { comum: 6, forte: 12, climax: 18 }
const FATOR_DO_CAMPO = 0.75

/** O corpo de quem leva: percebe, se firma, sofre, volta. */
export function corpoDeQuemLeva(p: Partitura, t: number): Corpo {
  const percebe = p.entrega * 0.5
  if (t < percebe || t >= p.fim) return PARADO
  if (t < p.contato) {
    const u = suave(limitar((t - percebe) / ((p.contato - percebe) * 0.7)))
    return { ao: 1.5 * u, salto: 0, sx: 1 + 0.05 * u, sy: 1 - 0.07 * u }
  }
  const total = ARREMESSO[p.peso] * (p.modo === 'campo' ? FATOR_DO_CAMPO : 1)
  if (t < p.ultimo) {
    // Acertos do meio: um tranco cada, o ultimo e que arremessa.
    let k = 0
    while (k + 1 < p.impactos.length && t >= p.impactos[k + 1]) k++
    const tranco = 3 * Math.exp(-(t - p.impactos[k]) / 70)
    return { ao: 1.5 + k * 0.8 + tranco, salto: 0, sx: 1, sy: 1 }
  }
  const d = t - p.ultimo
  const voa = saida(limitar(d / 130))
  const salto = p.peso === 'comum' ? 0 : 6 * Math.sin(Math.PI * limitar(d / 210))
  const de = 1.5 + (p.impactos.length - 1) * 0.8
  // Nocaute nao volta: o corpo fica onde caiu.
  const volta = p.peso === 'climax' ? 0 : suave(limitar((t - p.fimDaConsequencia + 150) / (p.fim - p.fimDaConsequencia + 100)))
  return { ao: (de + (total - de) * voa) * (1 - volta), salto, ...(p.peso === 'comum' ? { sx: 1, sy: 1 } : amassoDoPouso(d - 210)) }
}

/** Nocaute em tres tempos: silencio, queda, reacao de quem venceu (ms depois do ultimo impacto). */
export const SILENCIO_DO_NOCAUTE = 280
export const REACAO_DO_VENCEDOR = 700

/** Em que trecho da arte de ataque o corpo esta. `u` = 0..1 dentro do trecho. */
export function trechoDaPose(p: Partitura, t: number): { trecho: 'preparo' | 'entrega' | 'contato' | 'volta'; u: number } | null {
  if (t < 0 || t >= p.fim) return null
  const deLonge = !encosta(p.arquetipo)
  const bate = deLonge ? p.soltura : p.contato
  const arma = deLonge ? p.soltura - 60 : p.entrega
  if (t < arma) return { trecho: 'preparo', u: limitar(t / (arma * 0.5)) }
  if (t < bate) return { trecho: 'entrega', u: (t - arma) / (bate - arma) }
  if (!deLonge && t < p.ultimo) {
    let k = 0
    while (k + 1 < p.impactos.length && t >= p.impactos[k + 1]) k++
    const u = (t - p.impactos[k]) / (p.impactos[k + 1] - p.impactos[k])
    return u < 0.55 ? { trecho: 'contato', u: u / 0.55 } : { trecho: 'entrega', u: (u - 0.55) / 0.45 }
  }
  const segura = p.arquetipo === 'feixe' ? p.fimDaConsequencia : (deLonge ? bate + SOLTA_DE_LONGE : p.ultimo + SEGURA_O_CONTATO)
  if (t < segura) return { trecho: 'contato', u: (t - (deLonge ? bate : p.ultimo)) / (segura - (deLonge ? bate : p.ultimo)) }
  const u = (t - segura) / VOLTA[p.modo]
  return u >= 1 ? null : { trecho: 'volta', u }
}

/** Quanta energia o corpo juntou (0..1): sobe na intencao, some na entrega. */
export function cargaDaIntencao(p: Partitura, t: number): number {
  if (t <= 0) return 0
  if (t < p.entrega) return suave(limitar(t / (p.entrega * 0.85)))
  return Math.max(0, 1 - (t - p.entrega) / 120)
}
