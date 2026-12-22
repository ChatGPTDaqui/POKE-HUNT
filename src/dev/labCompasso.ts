// Bancada do conceito "Compasso" (lab-compasso.html) — `vite dev` e staging,
// nunca producao. Hoje × Compasso lado a lado, no mesmo relogio.
// Plano: docs/planos/2026-12-22-batalha-do-zero-brainstorm.md
import { iniciarQuadroDeVfx } from '@/render/vfx/orcamento'
import { Cena, imagem, NUMEROS, type Lado, type Roteiro } from './compasso/cena'

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const escolha = {
  numero: el<HTMLSelectElement>('golpe'), modo: el<HTMLSelectElement>('modo'), peso: el<HTMLSelectElement>('peso'),
  velocidade: el<HTMLSelectElement>('velocidade'), empilhado: el<HTMLInputElement>('empilhado'), reduzido: el<HTMLInputElement>('reduzido'),
}
const botao = el<HTMLButtonElement>('pausa'), regua = el<HTMLInputElement>('regua'), relogio = el('relogio')
for (const [id, n] of Object.entries(NUMEROS)) escolha.numero.add(new Option(n.nome, id))

// O endereco guarda a escolha: da pra mandar o link de uma cena.
const url = new URLSearchParams(location.search)
for (const k of ['numero', 'modo', 'peso', 'velocidade'] as const) {
  const v = url.get(k)
  if (v && [...escolha[k].options].some((o) => o.value === v)) escolha[k].value = v
}
escolha.reduzido.checked = url.has('reduzido') ? url.get('reduzido') === '1' : matchMedia('(prefers-reduced-motion: reduce)').matches
escolha.empilhado.checked = url.get('empilhado') === '1'

const ZOOM = 2.5
const fundo = imagem('assets/hunt-backgrounds/plains.jpg')
/** A clareira do spawn, a mesma do lab de VFX. */
const CHAO = { x: 730, y: 838, escala: 0.8, ox: -162.4, oy: -149.6 }

const palcos = (['hoje', 'compasso'] as Lado[]).map((lado) => ({ lado, canvas: el<HTMLCanvasElement>(lado), fase: el(`fase-${lado}`), cena: null as Cena | null }))
let t = 0
let parado = false

async function montar(): Promise<void> {
  const roteiro: Roteiro = {
    numero: escolha.numero.value, modo: escolha.modo.value as Roteiro['modo'], peso: escolha.peso.value as Roteiro['peso'],
    empilhado: escolha.empilhado.checked, reduzido: escolha.reduzido.checked,
  }
  escolha.empilhado.disabled = roteiro.modo === 'campo'
  const cenas = palcos.map((p) => new Cena(p.lado, roteiro))
  await Promise.all(cenas.flatMap((c) => c.folhas()).map((u) => imagem(u).decode().catch(() => undefined)))
  palcos.forEach((p, k) => { p.cena = cenas[k] })
  t = 0
  regua.max = String(cenas[0].ciclo)
  history.replaceState(null, '', `?${new URLSearchParams({
    numero: roteiro.numero, modo: roteiro.modo, peso: roteiro.peso, velocidade: escolha.velocidade.value,
    empilhado: roteiro.empilhado ? '1' : '0', reduzido: roteiro.reduzido ? '1' : '0',
  })}`)
}

function desenhar(): void {
  iniciarQuadroDeVfx()
  for (const { canvas, cena, fase } of palcos) {
    if (!cena) continue
    const d = devicePixelRatio || 1
    const w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d)
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    const ctx = canvas.getContext('2d')!
    const Z = ZOOM * d, cam = cena.camera(t)
    const vw = w / Z, vh = h / Z, esq = CHAO.x - vw / 2 - cam.x, topo = CHAO.y - vh / 2 - 12 - cam.y
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.imageSmoothingEnabled = true
    if (fundo.naturalWidth) ctx.drawImage(fundo, (esq - CHAO.ox) / CHAO.escala, (topo - CHAO.oy) / CHAO.escala, vw / CHAO.escala, vh / CHAO.escala, 0, 0, w, h)
    ctx.setTransform(Z, 0, 0, Z, (vw / 2 + cam.x) * Z, (vh / 2 + 12 + cam.y) * Z)
    cena.meiaLargura = vw / 2
    cena.desenhar(ctx, t)
    const f = cena.fases(t)
    fase.textContent = f ? `${f.quem}: ${f.nome}` : 'respiro'
    fase.dataset.fase = f?.nome ?? ''
  }
  regua.value = String(t)
  relogio.textContent = `${(t / 1000).toFixed(2)} s`
}

function pausar(v: boolean): void { parado = v; botao.textContent = v ? 'Continuar' : 'Pausar' }
botao.onclick = () => pausar(!parado)
regua.oninput = () => { pausar(true); t = Number(regua.value) }
for (const c of Object.values(escolha)) c.addEventListener('change', () => { if (c !== escolha.velocidade) void montar() })

let antes = performance.now()
function laco(agora: number): void {
  const dt = Math.min(66, agora - antes)
  antes = agora
  if (!parado && palcos[0].cena) t = (t + dt * Number(escolha.velocidade.value)) % palcos[0].cena.ciclo
  desenhar()
  requestAnimationFrame(laco)
}
void montar().then(() => requestAnimationFrame(laco))

/** Pra conferencia quadro a quadro. */
;(window as unknown as { labCompasso: unknown }).labCompasso = {
  get pronto(): boolean { return palcos[0].cena !== null },
  irPara(ms: number): void { pausar(true); t = ms; desenhar() },
}
