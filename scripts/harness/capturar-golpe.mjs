// Folha de quadros de um golpe magnifico, tirada da vitrine em navegador sem janela.
//
//   node scripts/harness/capturar-golpe.mjs <golpe> [--cena duelo|campo] [--saida arquivo.png]
//        [--tela 900x620] [--recorte 440x330] [--colunas 6] [--de -400] [--ate 2400] [--quadros 24]
//        [--reduzido] [--sem-build] [--dist pasta] [--medir] [--video pasta]
//
// Nao precisa de servidor: gera o build so da vitrine numa pasta temporaria e
// entrega os arquivos ao navegador por interceptacao (CDP). Usa o Edge/Chrome
// instalado, com perfil descartavel. Windows.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const args = process.argv.slice(2)
const golpes = []
const o = { cena: 'duelo', tela: '900x620', recorte: '440x330', colunas: '6', de: '-400', ate: '2400', quadros: '24' }
for (let i = 0; i < args.length; i++) {
  if (!args[i].startsWith('--')) golpes.push(args[i])
  else if (['reduzido', 'sem-build', 'medir', 'livre'].includes(args[i].slice(2))) o[args[i].slice(2)] = true
  else { o[args[i].slice(2)] = args[i + 1]; i++ }
}
const dist = o.dist ? path.resolve(o.dist) : fs.mkdtempSync(path.join(os.tmpdir(), 'vitrine-'))
if (!o['sem-build']) {
  // A vitrine nao fala com servidor nenhum: enderecos de mentira so para os modulos abrirem.
  Object.assign(process.env, { VITE_AUTH_STORAGE_KEY: 'vitrine-local', VITE_SUPABASE_URL: 'https://vitrine.test', VITE_SUPABASE_ANON_KEY: 'vitrine', VITE_SUPABASE_PUBLISHABLE_KEY: 'vitrine' })
  await build({
    root: RAIZ, configFile: path.join(RAIZ, 'vite.config.ts'), logLevel: 'error', mode: 'development',
    build: { outDir: dist, emptyOutDir: true, minify: false, copyPublicDir: false, rolldownOptions: { input: path.join(RAIZ, 'vitrine-golpes.html') } },
  })
}

const NAVEGADORES = [process.env.NAVEGADOR, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe']
const exe = NAVEGADORES.find((p) => p && fs.existsSync(p))
if (!exe) throw new Error('nenhum navegador encontrado; defina NAVEGADOR')
const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'captura-'))
const nav = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', '--hide-scrollbars', '--force-device-scale-factor=1', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
const wsUrl = await new Promise((ok, erro) => {
  let s = ''
  nav.stderr.on('data', (d) => { s += d; const m = s.match(/DevTools listening on (ws:\S+)/); if (m) ok(m[1]) })
  setTimeout(() => erro(new Error('navegador nao abriu: ' + s)), 20000)
})
const ws = new WebSocket(wsUrl)
await new Promise((ok) => { ws.onopen = ok })
let n = 0
const espera = new Map(), ouvintes = []
ws.onmessage = (m) => {
  const d = JSON.parse(m.data)
  if (d.id) { const p = espera.get(d.id); espera.delete(d.id); if (d.error) p[1](new Error(d.error.message)); else p[0](d.result) } else for (const f of ouvintes) f(d)
}
let sessao
const cdp = (method, params = {}) => new Promise((ok, erro) => { const id = ++n; espera.set(id, [ok, erro]); ws.send(JSON.stringify({ id, method, params, sessionId: sessao })) })
const { targetInfos } = await cdp('Target.getTargets')
sessao = (await cdp('Target.attachToTarget', { targetId: targetInfos.find((t) => t.type === 'page').targetId, flatten: true })).sessionId

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.json': 'application/json', '.woff2': 'font/woff2' }
const erros = []
ouvintes.push((d) => {
  if (d.method === 'Runtime.exceptionThrown') erros.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text)
  if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(d.params.type)) erros.push(d.params.args.map((a) => a.value ?? a.description).join(' '))
  if (d.method !== 'Fetch.requestPaused') return
  const u = new URL(d.params.request.url), rel = decodeURIComponent(u.pathname)
  const arq = [path.join(dist, rel), path.join(RAIZ, rel)].find((p) => (p.startsWith(dist) || p.startsWith(path.join(RAIZ, 'assets'))) && fs.existsSync(p) && fs.statSync(p).isFile())
  if (u.hostname === 'vitrine.test' && !arq) erros.push(`arquivo que falta: ${rel}`)
  if (u.hostname !== 'vitrine.test' || !arq) return void cdp('Fetch.fulfillRequest', { requestId: d.params.requestId, responseCode: 404 }).catch(() => {})
  cdp('Fetch.fulfillRequest', {
    requestId: d.params.requestId, responseCode: 200, body: fs.readFileSync(arq).toString('base64'),
    responseHeaders: [{ name: 'content-type', value: MIME[path.extname(arq)] ?? 'application/octet-stream' }],
  }).catch(() => {})
})
const js = async (expression) => {
  const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
  return r.result.value
}
try {
  const [w, h] = o.tela.split('x').map(Number)
  await cdp('Fetch.enable', { patterns: [{ urlPattern: '*' }] })
  await cdp('Runtime.enable')
  // A tela pedida e a da CENA: a barra de controles fica fora da conta.
  await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h + 130, deviceScaleFactor: 1, mobile: false })
  await cdp('Page.enable')
  await cdp('Page.navigate', { url: 'https://vitrine.test/vitrine-golpes.html' })
  for (let i = 0; !(await js('!!window.vitrine').catch(() => false)); i++) { if (i > 100) throw new Error('a vitrine nao abriu: ' + erros.join('\n')); await new Promise((r) => setTimeout(r, 100)) }
  await js(`(() => { const s = document.createElement('style'); s.textContent = '.barra{display:none!important}#tela{flex:none!important;height:${h}px!important}#ficha{display:none}'; document.head.append(s) })()`)
  await new Promise((r) => setTimeout(r, 300))
  const lista = golpes[0] === 'todos' ? await js('vitrine.ids') : golpes
  const [rw, rh] = o.recorte.split('x').map(Number)
  for (const golpe of lista) {
    if (!o.medir && !o.livre && !(await js(`vitrine.ids.includes(${JSON.stringify(golpe)})`))) { console.log(`${golpe}: ainda nao esta registrado em magnificos/`); continue }
    // Primeira passada so para carregar as artes que a cena pede.
    await js(`(async () => { for (let k = 0; k < 2; k++) { vitrine.abrir('${golpe}', '${o.cena}', ${!!o.reduzido}); for (let p = 0; p < 14; p++) { vitrine.avancar(450); await new Promise(r => setTimeout(r, 60)) } } vitrine.abrir('${golpe}', '${o.cena}', ${!!o.reduzido}) })()`)
    if (o.medir) {
      await js(`(() => { let i = 0; while (vitrine.instante() === null && i++ < 900) vitrine.avancar(16) })()`)
      const m = await js(`(() => { const r = []; for (let k = 0; k < 4; k++) { vitrine.abrir('${golpe}', '${o.cena}'); let i = 0; while (vitrine.instante() === null && i++ < 900) vitrine.avancar(16); r.push(vitrine.medir(150)) } return r.slice(1) })()`)
      const med = (k) => (m.reduce((a, b) => a + b[k], 0) / m.length).toFixed(2)
      console.log(`${golpe.padEnd(18)} media ${med('media')} ms  p95 ${med('p95')} ms  pior ${med('pior')} ms`)
      continue
    }
    const png = await js(`(() => {
      const Q = ${Number(o.quadros)}, C = ${Number(o.colunas)}, W = ${rw}, H = ${rh}, de = ${Number(o.de)}, ate = ${Number(o.ate)}
      const f = document.createElement('canvas'), L = Math.ceil(Q / C); f.width = C * W; f.height = L * H
      const x = f.getContext('2d'); x.font = 'bold 15px monospace'; x.lineWidth = 3
      let i = 0; while (vitrine.instante() === null && i++ < 900) vitrine.avancar(16)
      for (let k = 0; k < Q; k++) {
        const quero = de + (ate - de) * k / (Q - 1); let g = 0
        while ((vitrine.instante() ?? 1e9) < quero && g++ < 400) vitrine.avancar(16)
        const px = (k % C) * W, py = Math.floor(k / C) * H, t = vitrine.instante()
        x.drawImage(vitrine.quadro(W, H), px, py); x.strokeStyle = '#000'; x.strokeRect(px, py, W, H); x.strokeText(t + ' ms', px + 6, py + 18); x.fillStyle = '#fff'; x.fillText(t + ' ms', px + 6, py + 18)
      }
      return f.toDataURL('image/jpeg', 0.88)
    })()`)
    const saida = lista.length === 1 && o.saida ? path.resolve(o.saida) : path.join(path.resolve(o.saida ?? '.'), `${golpe}-${o.cena}.jpg`)
    fs.mkdirSync(path.dirname(saida), { recursive: true })
    fs.writeFileSync(saida, Buffer.from(png.split(',')[1], 'base64'))
    console.log(saida)
    if (o.video) {
      // Quadros soltos a 30 por segundo de cena, para montar video fora daqui.
      const pasta = path.join(path.resolve(o.video), golpe); fs.mkdirSync(pasta, { recursive: true })
      await js(`vitrine.abrir('${golpe}', '${o.cena}')`)
      await js(`(() => { let i = 0; while (vitrine.instante() === null && i++ < 900) vitrine.avancar(16) })()`)
      for (let k = 0; k < 105; k++) fs.writeFileSync(path.join(pasta, `q${String(k).padStart(3, '0')}.png`), Buffer.from((await js(`(() => { vitrine.avancar(33); return vitrine.quadro(${rw}, ${rh}).toDataURL('image/png') })()`)).split(',')[1], 'base64'))
    }
  }
  for (const e of [...new Set(erros)].slice(0, 6)) console.log('AVISO DO NAVEGADOR:', String(e).slice(0, 400))
} finally {
  await cdp('Browser.close').catch(() => {})
  nav.kill()
  if (!o.dist) fs.rmSync(dist, { recursive: true, force: true })
  setTimeout(() => { try { fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 3 }) } catch { /* o navegador ainda solta os arquivos */ } process.exit(0) }, 600)
}
