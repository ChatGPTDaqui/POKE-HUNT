// Mede e fotografa a interface real em telas de celular, sem conta e sem rede externa.
//
//   node scripts/harness/medir-celular.mjs --saida pasta [--url http://127.0.0.1:5191]
//        [--telas 360x640,390x844] [--menus equipe,mochila] [--sem-foto] [--idioma pt] [--tema dark] [--chat-fechado]
//        [--prototipo b|c]  mede o HTML de prototipo-celular/dist em vez do jogo
//
// Precisa do Vite aberto (npx vite --port 5191) com VITE_* de mentira. Abre o Brave
// sem janela, com perfil descartavel, e usa a bancada jornada-completa.
// Para cada tela mede: area livre do campo, alvos menores que 44 px, texto menor
// que 12 px, controles que se sobrepoem e conteudo que sai da tela.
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

// Roda dentro da pagina. So conta o que esta visivel e recebe toque de verdade.
const MEDIR = `(() => {
  const W = innerWidth, H = innerHeight
  const nome = (e) => (e.getAttribute('aria-label') || e.innerText || e.className?.toString() || e.tagName).replace(/\\s+/g, ' ').trim().slice(0, 40)
  const visivel = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.opacity !== '0' && r.bottom > 0 && r.right > 0 && r.top < H && r.left < W }
  const noTopo = (e) => { const r = e.getBoundingClientRect(); const x = Math.min(W - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(H - 1, Math.max(0, r.top + r.height / 2)); const t = document.elementFromPoint(x, y); return t && (e.contains(t) || t.contains(e)) }
  const raiz = document.querySelector('.hud-root')
  const alvos = [...raiz.querySelectorAll('button,a[href],input,select,[role=button],[role=tab]')].filter((e) => visivel(e))
  const pequenos = alvos.filter(noTopo).map((e) => { const r = e.getBoundingClientRect(); return { nome: nome(e), w: Math.round(r.width), h: Math.round(r.height) } }).filter((a) => a.w < 44 || a.h < 44)
  const cobertos = alvos.filter((e) => !noTopo(e)).map(nome)
  const textos = {}, miudos = {}
  const it = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT)
  while (it.nextNode()) { const t = it.currentNode, e = t.parentElement; if (!t.data.trim() || !visivel(e)) continue; const px = Math.round(parseFloat(getComputedStyle(e).fontSize) * 10) / 10; textos[px] = (textos[px] || 0) + 1; if (px < 12) miudos[(e.className?.toString() || e.tagName).slice(0, 60)] = t.data.trim().slice(0, 20) }
  const cortados = [...raiz.querySelectorAll('*')].filter((e) => e.children.length === 0 && visivel(e) && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible' && getComputedStyle(e).textOverflow === 'ellipsis').map(nome)
  const foraDaTela = alvos.filter((e) => { const r = e.getBoundingClientRect(); return r.right > W + 1 || r.left < -1 }).map(nome)
  // Campo livre: malha de 8 px; livre e onde o toque cai no fundo.
  let livre = 0, total = 0
  const faixa = []
  for (let y = window.__barra + 4; y < H; y += 8) { let l = 0, c = 0; for (let x = 4; x < W; x += 8) { c++; const pilha = document.elementsFromPoint(x, y).filter((e) => raiz.contains(e) && e !== raiz && e.id !== 'camada-hud' && !e.classList.contains('p-campo')); const pinta = pilha.some((e) => { const s = getComputedStyle(e); return (s.backgroundColor !== 'rgba(0, 0, 0, 0)' && !/, 0\\)$/.test(s.backgroundColor)) || s.backgroundImage !== 'none' || e.tagName === 'IMG' || e.tagName === 'CANVAS' }); if (!pinta) l++ } livre += l; total += c; faixa.push(l / c) }
  let melhor = 0, atual = 0; for (const f of faixa) { atual = f > 0.95 ? atual + 8 : 0; melhor = Math.max(melhor, atual) }
  return { campoLivre: Math.round(100 * livre / total), faixaLimpaPx: melhor, controles: alvos.length, pequenos, cobertos, textos, miudos, cortados, foraDaTela, fonteBase: getComputedStyle(raiz).fontSize }
})()`

const relatorio = {}
const PROTO = o.prototipo && pathToFileURL(path.resolve('scripts/harness/prototipo-celular/dist/index.html')).href
const CHAT = 'novo-poke-idle:chat-aberto'
const BARRA = PROTO ? 0 : 44
try {
  const { targetInfos } = await cdp('Target.getTargets')
  sessao = (await cdp('Target.attachToTarget', { targetId: targetInfos.find((t) => t.type === 'page').targetId, flatten: true })).sessionId
  await cdp('Page.enable'); await cdp('Runtime.enable')
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('poke.idioma', '${o.idioma}')${o['chat-fechado'] ? `; localStorage.setItem('${CHAT}', '0')` : ''}` })
  for (const tela of o.telas.split(',')) {
    const [w, h] = tela.split('x').map(Number)
    // A bancada tem uma barra propria de 44 px no alto: soma na altura e corta na foto.
    await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h + BARRA, deviceScaleFactor: 2, mobile: true })
    await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
    if (!PROTO) await cdp('Page.navigate', { url: `${o.url}/scripts/harness/jornada-completa.html` })
    if (!PROTO) for (let i = 0; !(await js(`!!document.querySelector('.hud-root button')`).catch(() => false)); i++) { if (i > 600) throw new Error('a bancada nao abriu'); await dormir(100) }
    if (!PROTO) await dormir(1200)
    // A bancada nao passa pelo main.tsx, que e quem liga a traducao.
    if (!PROTO && o.idioma !== 'pt') await js(`(async () => (await import('/src/features/traducao/traducaoNaTela.ts')).iniciarTraducao())()`)
    if (!PROTO && o.tema) await js(`document.documentElement.dataset.uiTheme = '${o.tema}'`)
    relatorio[tela] = {}
    for (const menu of o.menus.split(',')) {
      const abrir = { campo: '', mais: 'u.setMoreOpen(true)', chat: 'u.setChatEmTela(true)', auto: 'u.setAutoOpen(true)', perfil: 'u.setPerfilOpen(true)',
        poke: `const { SPECIES } = await import('/src/data/pokes.ts'); const p = (await import('/src/stores/gameStateStore.ts')).useGameStateStore.getState().team[0]; (await import('/src/stores/pokeProfileStore.ts')).usePokeProfileStore.getState().showProfile(p, SPECIES[p.speciesId])` }[menu] ?? `u.openScreen('${menu}')`
      try {
        if (PROTO) { await cdp('Page.navigate', { url: `${PROTO}?quadro=1&conceito=${o.prototipo}&tema=${o.tema ?? 'light'}&tela=${menu === 'auto' ? 'campo&auto=1' : menu}` }); await dormir(900) } else await js(`(async () => { const { useUiStore } = await import('/src/stores/uiStore.ts'); useUiStore.setState({ currentScreen: null, moreOpen: false, autoOpen: false, perfilOpen: false, analyzerOpen: false, chatEmTela: false }); (await import('/src/stores/pokeProfileStore.ts')).usePokeProfileStore.getState().close?.(); const u = useUiStore.getState(); await new Promise(r => setTimeout(r, 250)); ${abrir}; })()`)
        await dormir(menu === 'campo' ? 300 : 1500)
        await js(`window.__barra = ${BARRA}`)
        relatorio[tela][menu] = await js(MEDIR)
        if (!o['sem-foto']) {
          const { data } = await cdp('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: BARRA, width: w, height: h, scale: 1 } })
          fs.writeFileSync(path.join(o.saida, `${tela}-${menu}.png`), Buffer.from(data, 'base64'))
        }
      } catch (e) { relatorio[tela][menu] = { erro: String(e.message).slice(0, 200) } }
    }
  }
  fs.writeFileSync(path.join(o.saida, 'relatorio.json'), JSON.stringify(relatorio, null, 1))
  for (const [tela, menus] of Object.entries(relatorio)) for (const [menu, r] of Object.entries(menus)) {
    if (r.erro) { console.log(tela, menu, 'ERRO', r.erro); continue }
    const miudo = Object.entries(r.textos).filter(([px]) => px < 12).reduce((s, [, q]) => s + q, 0), todos = Object.values(r.textos).reduce((s, q) => s + q, 0)
    console.log(tela, menu.padEnd(9), `livre ${r.campoLivre}%  faixa ${r.faixaLimpaPx}px  controles ${r.controles}  <44px ${r.pequenos.length}  cobertos ${r.cobertos.length}  texto<12px ${miudo}/${todos}  cortados ${r.cortados.length}  fora ${r.foraDaTela.length}`)
  }
} finally {
  ws.close(); nav.kill()
  await dormir(500)
  try { fs.rmSync(perfil, { recursive: true, force: true }) } catch { /* o Brave ainda solta arquivos */ }
}
