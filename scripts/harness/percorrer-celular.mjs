// Percorre a demo REAL (canvas, motor, HUD) em pe, com toque de verdade: hunt,
// Auto, Loja, pinca e volta ao Hospital. Mesmas opcoes de medir-celular.mjs.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const o = { url: 'http://127.0.0.1:5191', saida: 'medicao-celular', telas: '360x640,375x667,390x664,390x844,430x932,844x390', idioma: 'pt',
  menus: 'campo,mais,auto,perfil,poke,equipe,mochila,loja,hunts,mercado,pokedex,social,missoes,ranking,pvp,wiki,config' }
for (let i = 2; i < process.argv.length; i++) {
  const k = process.argv[i].slice(2)
  if (['sem-foto', 'chat-fechado'].includes(k)) o[k] = true
  else o[k] = process.argv[++i]
}
fs.mkdirSync(o.saida, { recursive: true })
const exe = [process.env.NAVEGADOR, path.join(process.env.LOCALAPPDATA ?? '', 'BraveSoftware/Brave-Browser/Application/brave.exe'),
  'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe'].find((p) => p && fs.existsSync(p))
if (!exe) throw new Error('Brave nao encontrado; defina NAVEGADOR')
const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'celular-'))
const nav = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
const wsUrl = await new Promise((ok, erro) => {
  let s = ''
  nav.stderr.on('data', (d) => { s += d; const m = s.match(/DevTools listening on (ws:\S+)/); if (m) ok(m[1]) })
  setTimeout(() => erro(new Error('navegador nao abriu: ' + s)), 20000)
})
const ws = new WebSocket(wsUrl)
await new Promise((ok) => { ws.onopen = ok })
let n = 0, sessao
const espera = new Map()
ws.onmessage = (m) => {
  const d = JSON.parse(m.data)
  if (!d.id) return
  const p = espera.get(d.id); espera.delete(d.id)
  if (d.error) p[1](new Error(d.error.message)); else p[0](d.result)
}
const cdp = (method, params = {}) => new Promise((ok, erro) => { const id = ++n; espera.set(id, [ok, erro]); ws.send(JSON.stringify({ id, method, params, sessionId: sessao })) })
const js = async (expression) => {
  const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
  return r.result.value
}
const dormir = (ms) => new Promise((r) => setTimeout(r, ms))


const foto = async (nome) => { const { data } = await cdp('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(o.saida, nome + '.png'), Buffer.from(data, 'base64')) }
const LOJA = `(await import('/src/stores/uiStore.ts')).useUiStore`
const tocar = async (sel) => { const p = await js(`(() => { const r = document.querySelector(${JSON.stringify(sel)})?.getBoundingClientRect(); return r && { x: r.left + r.width / 2, y: r.top + r.height / 2, dono: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest(${JSON.stringify(sel)}) != null } })()`); if (!p) throw new Error('sem ' + sel); if (!p.dono) console.log('COBERTO', sel); await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] }); await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await dormir(700) }
const camera = () => js(`(async () => { const r = (await import('/src/stores/rendererStore.ts')).useRendererStore.getState().renderer; const u = ${LOJA}.getState(); return { ancora: +r.ancoraY.toFixed(3), zoom: +r.zoom.toFixed(2), topo: u.trilhoHeight, rodape: u.footerHeight, nav: u.navHeight } })()`)
try {
  const { targetInfos } = await cdp('Target.getTargets')
  sessao = (await cdp('Target.attachToTarget', { targetId: targetInfos.find((t) => t.type === 'page').targetId, flatten: true })).sessionId
  await cdp('Page.enable'); await cdp('Runtime.enable')
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('poke.idioma', '${o.idioma}'); window.__erros = []; addEventListener('error', e => __erros.push(e.message))` })
  for (const tela of o.telas.split(',')) {
    const [w, h] = tela.split('x').map(Number)
    await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true })
    await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
    await cdp('Page.navigate', { url: o.url + '/demo' }); await dormir(6000)
    await js(`(async () => { const d = (await import('/src/features/demo/demoStore.ts')).useDemoStore.getState(); d.escolherVisual('red', 'red'); d.escolherInicial('charmander'); d.irParaOJogo() })()`)
    await dormir(6000); await foto(tela + '-1-hospital')
    await js(`(async () => { (await import('/src/features/demo/demoStore.ts')).useDemoStore.getState().irPara('ligar-bot', false); await (await import('/src/engine/controller.ts')).controller.enterMap((await import('/src/data/huntSpawnOverrides.ts')).STARTER_HUNT_ID) })()`)
    await dormir(9000); await foto(tela + '-2-hunt'); console.log(tela, 'hunt', JSON.stringify(await camera()))
    await tocar('[data-auto-toggle]'); await dormir(1500); await foto(tela + '-3-auto'); console.log('auto', JSON.stringify(await camera()))
    await tocar('[data-alvo="doca-loja"]'); await dormir(600); await foto(tela + '-4-loja'); console.log('loja', JSON.stringify(await js(`(async()=>{const u=${LOJA}.getState();return [u.currentScreen,u.autoOpen]})()`)))
    await tocar('[data-alvo="doca-loja"]'); console.log('loja de novo', JSON.stringify(await js(`(async()=>${LOJA}.getState().currentScreen)()`)))
    await dormir(1200)
    const m = h * .4
    await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: w/2-90, y: m, id: 1 }, { x: w/2+90, y: m, id: 2 }] })
    for (let i = 1; i <= 8; i++) { await cdp('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: w/2-90+i*6, y: m, id: 1 }, { x: w/2+90-i*6, y: m, id: 2 }] }); await dormir(30) }
    await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await dormir(800); await foto(tela + '-5-pinca'); console.log('pinca', JSON.stringify(await camera()))
    await tocar('[data-alvo="doca-hospital"]'); await dormir(1500); await foto(tela + '-6-volta')
    console.log('erros', JSON.stringify(await js('__erros')))
  }
} finally { ws.close(); nav.kill(); await dormir(500); try { fs.rmSync(perfil, { recursive: true, force: true }) } catch {} }
