// Pokedex, Hunt e golpes em pe: abre cada tela e ficha com toque de verdade,
// confere o Voltar, fotografa e mede alvo < 44 px, texto < 12 px, corte e altura da grade.
// Mesmas opcoes de medir-celular.mjs, mais --tema.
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
const tocar = async (sel) => { await js(`document.querySelector(${JSON.stringify(sel)})?.scrollIntoView({block:'center'})`); await dormir(120); const p = await js(`(() => { const r = document.querySelector(${JSON.stringify(sel)})?.getBoundingClientRect(); return r && { x: r.left + r.width / 2, y: r.top + r.height / 2, dono: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest(${JSON.stringify(sel)}) != null } })()`); if (!p) throw new Error('sem ' + sel); if (!p.dono) console.log('COBERTO', sel); await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] }); await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await dormir(700) }
const camera = () => js(`(async () => { const r = (await import('/src/stores/rendererStore.ts')).useRendererStore.getState().renderer; const u = ${LOJA}.getState(); return { ancora: +r.ancoraY.toFixed(3), zoom: +r.zoom.toFixed(2), topo: u.trilhoHeight, rodape: u.footerHeight, nav: u.navHeight } })()`)
try {
  const { targetInfos } = await cdp('Target.getTargets')
  sessao = (await cdp('Target.attachToTarget', { targetId: targetInfos.find((t) => t.type === 'page').targetId, flatten: true })).sessionId
  await cdp('Page.enable'); await cdp('Runtime.enable')
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('poke.idioma', '${o.idioma}'); window.__erros = []; addEventListener('error', e => __erros.push(e.message))` })

  const U = (x) => js(`(async()=>{const S=(await import('/src/stores/uiStore.ts')).useUiStore; const u=S.getState(); ${x}})()`)
  const texto = async (t, raiz = 'document') => { const ok = await js(`(()=>{const b=[...${raiz}.querySelectorAll('button')].filter(b=>b.offsetParent&&b.textContent.trim().startsWith(${JSON.stringify(t)}))[0]; if(!b) return null; b.setAttribute('data-toque-teste',''); return 1})()`); if (!ok) return console.log('SEM BOTAO', t); await tocar('[data-toque-teste]'); await js(`document.querySelectorAll('[data-toque-teste]').forEach(b=>b.removeAttribute('data-toque-teste'))`) }
  const rolar = async () => { await js(`(()=>{const w=[...document.querySelectorAll('[data-window]')].at(-1); const e=[w,...w.querySelectorAll('*')].filter(e=>e.scrollHeight>e.clientHeight+20&&/auto|scroll/.test(getComputedStyle(e).overflowY)).sort((a,b)=>b.clientHeight-a.clientHeight)[0]; e?.scrollBy(0,e.clientHeight*.85)})()`); await dormir(400) }
  const tela1 = () => js(`(async()=>JSON.stringify([[...document.querySelectorAll('[data-window]')].map(e=>e.dataset.window),(await import('/src/stores/uiStore.ts')).useUiStore.getState().currentScreen]))()`)
  const aba = (k) => tocar(`.abas-cheias button:nth-child(${k})`)
  const medir = async (nome) => { await foto(nome); console.log(nome, JSON.stringify(await js(`(()=>{const W=innerWidth,raiz=[...document.querySelectorAll('[data-window]')].at(-1); if(!raiz) return 'sem janela'; const vis=e=>{const r=e.getBoundingClientRect();return r.width>1&&r.height>1&&r.bottom>0&&r.top<innerHeight}; const pequenos=[...raiz.querySelectorAll('button,input,select')].filter(vis).map(e=>[(e.getAttribute('aria-label')||e.textContent||e.type).slice(0,24),e.getBoundingClientRect()]).filter(([,r])=>r.width<43.5||r.height<43.5).map(([n,r])=>n+' '+Math.round(r.width)+'x'+Math.round(r.height)); const miudo=new Set(),fora=new Set(),corta=new Set(); const w=document.createTreeWalker(raiz,NodeFilter.SHOW_TEXT); while(w.nextNode()){const t=w.currentNode,p=t.parentElement; if(!t.data.trim()||!vis(p)||p.closest('.sr-only')) continue; const s=getComputedStyle(p); if(parseFloat(s.fontSize)<11.9&&parseFloat(s.fontSize)>0) miudo.add(t.data.trim().slice(0,20)); const r=p.getBoundingClientRect(); if(r.right>W+1) fora.add(t.data.trim().slice(0,20)); if(p.scrollWidth>p.clientWidth+1&&s.overflowX==='hidden') corta.add(t.data.trim().slice(0,24))} const g=raiz.querySelector('.inventory-grid,.journey-dex-grid'); const gr=g?.getBoundingClientRect(); return {pequenos:[...new Set(pequenos)].slice(0,8),miudo:[...miudo].slice(0,8),fora:[...fora].slice(0,5),corta:[...corta].slice(0,8),grade:gr&&[Math.round(gr.top),Math.round(gr.bottom),Math.round(g.scrollHeight),g.children.length]}})()`))) }
  await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  for (const tela of o.telas.split(',')) {
    const [w, h] = tela.split('x').map(Number)
    await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h + 44, deviceScaleFactor: 2, mobile: true })
    await cdp('Page.navigate', { url: o.url + '/scripts/harness/jornada-completa.html' })
    for (let i = 0; !(await js(`!!document.querySelector('.hud-root button')`).catch(() => false)) && i < 400; i++) await dormir(100)
    await dormir(1500)
    if (o.idioma !== 'pt') await js(`(async () => (await import('/src/features/traducao/traducaoNaTela.ts')).iniciarTraducao())()`)
    if (o.tema) await js(`document.documentElement.dataset.uiTheme = '${o.tema}'`)
    await js(`(async()=>{const G=(await import('/src/stores/gameStateStore.ts')).useGameStateStore; const P=(await import('/src/data/pokes.ts')).SPECIES; const kills={...G.getState().pokedexKills}; Object.keys(P).forEach((id,i)=>{if(i%3)kills[id]={normal:i*7,shiny:i%5}}); G.setState({pokedexKills:kills,biomaProgress:{...G.getState().biomaProgress,marinho:3,mata:6}})})()`)
    const n = (x) => tela + '-' + x
    await U("u.openScreen('pokedex')"); await dormir(1500); await medir(n('01-pokedex'))
    await tocar('.journey-dex-choice:nth-child(4)'); await medir(n('02-ficha')); await rolar(); await medir(n('03-ficha-meio')); await rolar(); await medir(n('04-ficha-fim'))
    await js('history.back()'); await dormir(500); console.log('voltar da ficha:', await tela1())
    await U("u.openScreen('hunts')"); await dormir(900); await medir(n('05-hunt-mapa')); await tocar('[data-ponto="lance"]'); await dormir(600); await medir(n('06-hunt-ponto'))
    await U("u.setHuntVista('lista')"); await dormir(700); await medir(n('07-hunt-lista'))
    await U("u.setHuntVista('mapa')"); await dormir(500); await tocar('[data-bioma="marinho"]'); await dormir(900); await medir(n('08-trilha'))
    await tocar('[aria-label="Estágio 2"],[aria-label="Stage 2"],[aria-label="Etapa 2"],[aria-label="Fase 2"]').catch((e) => console.log(String(e))); await medir(n('09-estagio')); await rolar(); await medir(n('10-estagio-fim'))
    await js('history.back()'); await dormir(500); console.log('voltar da trilha:', await tela1())
    await U("u.openScreen('equipe')"); await dormir(700)
    await js(`(async()=>{const G=(await import('/src/stores/gameStateStore.ts')).useGameStateStore.getState(); const S=(await import('/src/data/pokes.ts')).SPECIES; (await import('/src/stores/pokeProfileStore.ts')).usePokeProfileStore.getState().showProfile(G.team[0],S[G.team[0].speciesId],'golpes')})()`)
    await dormir(700); await medir(n('11-golpes')); await rolar(); await medir(n('12-golpes-fim'))
    await tocar('.linha-golpe:not([data-ativo]) .linha-golpe-info'); await tocar('.linha-golpe:not([data-ativo]) .linha-golpe-corpo'); await medir(n('13-golpes-cheio'))
    await js(`(async()=>{const G=(await import('/src/stores/gameStateStore.ts')).useGameStateStore; G.setState({currentMapId:'mata_1'})})()`); await dormir(400); await medir(n('14-golpes-em-hunt'))
    await tocar('.celular-tela:last-of-type .celular-voltar'); console.log('seta da ficha do POKE:', await tela1())
    await U("u.setHuntContinent('nightmare');u.openScreen('hunts')"); await js(`(async()=>{const G=(await import('/src/stores/gameStateStore.ts')).useGameStateStore; G.setState({unlockedContinents:['biomas','nightmare']})})()`); await dormir(700); await tocar('[data-bioma="mata"]'); await dormir(700); await medir(n('15-pesadelo')); await rolar(); await medir(n('15b-pesadelo-fim'))
    await tocar('.celular-voltar'); console.log('seta da trilha:', await tela1(), await js("document.querySelector('.trilha-barra')==null"))
    await U("u.setHuntContinent('ginasios')"); await dormir(700); await medir(n('16-ginasios'))
    await U("u.openScreen('pokedex')"); await dormir(900); await tocar('.journey-dex-choice:nth-child(16)'); await medir(n('17-pidgey'))
    await js("[...document.querySelectorAll('.folha-detalhe button')].filter(b=>/Lv \\d+-\\d+/.test(b.textContent))[1].click()"); await dormir(900); await medir(n('18-da-pokedex-ao-estagio'))
    console.log('erros', JSON.stringify(await js('__erros')))
  }
} finally { ws.close(); nav.kill(); await dormir(500); try { fs.rmSync(perfil, { recursive: true, force: true }) } catch {} }
