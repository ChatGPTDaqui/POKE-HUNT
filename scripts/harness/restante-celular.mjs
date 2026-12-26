// Equipe, perfil e todas as telas do "Mais" em pe, com dados cheios: abre cada aba,
// ficha e folha com toque de verdade, fotografa e mede. Opcoes em celular-cdp.mjs;
// --so filtra pelo comeco do nome da foto.
import { U, abrir, dormir, fechar, js, medir, o, rolar, tela1, texto, tocar } from './celular-cdp.mjs'

const tela = (nome, espera = 900) => async () => { await U(`u.closeScreen(); u.setPerfilOpen(false)`); await dormir(250); await U(`u.openScreen('${nome}')`); await dormir(espera) }
const clique = (t) => async () => { await texto(t); await dormir(700) }
const toque = (sel) => async () => { await tocar(sel); await dormir(500) }
const aba = (v) => async () => { await U(`u.setPerfilOpen(false); u.setAbaDeMissoes('${v}'); u.openScreen('missoes')`); await dormir(900) }
const voltar = async () => { await js('history.back()'); await dormir(600) }
const perfil = (aba) => async () => { await js(`(async()=>{const G=(await import('/src/stores/gameStateStore.ts')).useGameStateStore.getState(); const S=(await import('/src/data/pokes.ts')).SPECIES; const P=(await import('/src/stores/pokeProfileStore.ts')).usePokeProfileStore.getState(); P.close(); P.showProfile(G.team[1],S[G.team[1].speciesId],'${aba}')})()`); await dormir(700) }
const fecharPerfil = async () => { await js(`(async()=>(await import('/src/stores/pokeProfileStore.ts')).usePokeProfileStore.getState().close())()`) }

const PASSOS = [
  ['jornada-completa.html?cheio', [
    ['equipe', tela('equipe')], ['equipe-outro', toque('.equipe-linha:nth-child(4)')], ['equipe-fim', rolar],
    ['poke-status', perfil('status')], ['poke-status-fim', rolar],
    ['treinador', async () => { await fecharPerfil(); await U('u.closeScreen(); u.setPerfilOpen(true)'); await dormir(700) }], ['treinador-fim', rolar],
    ['treinador-capturas', clique('Capturas')], ['treinador-aparencia', clique('Aparência')],
    ['missoes-diario', aba('diario')], ['missoes-diario-fim', rolar], ['missoes-objetivos', aba('objetivos')], ['missoes-objetivos-fim', rolar],
    ['conquistas', aba('conquistas')], ['conquistas-meio', rolar], ['bestiario', aba('bestiario')], ['bestiario-ficha', async () => { await js(`document.querySelector('.journey-bestiary-choice:nth-child(6)').scrollIntoView({block:'center'})`); await toque('.journey-bestiary-choice:nth-child(6)')() }],
    ['especialidades', tela('especialidades')], ['especialidades-ficha', toque('.esp-celula:nth-child(2)')], ['especialidades-ficha-fim', rolar],
    ['contratos', tela('tasks')], ['contratos-fim', rolar],
    ['pvp-arena', tela('pvp')], ['pvp-arena-fim', rolar], ['pvp-equipe', clique('Equipe PvP')], ['pvp-equipe-fim', rolar],
    ['pvp-golpes', clique('Golpes')], ['pvp-escolher', async () => { await voltar(); await clique('Trocar')() }], ['pvp-amistoso', async () => { await tela('pvp')(); await clique('Amistoso')() }],
    ['ginasios', async () => { await U("u.setHuntContinent('ginasios'); u.openScreen('hunts')"); await dormir(1200) }], ['ginasio-ficha', toque('[aria-label*="líder"]')], ['ginasio-ficha-fim', rolar], ['ginasio-ficha-fim2', rolar],
    ['ginasios-mural', async () => { await U("u.closeScreen()"); await dormir(300); await U("u.setHuntContinent('ginasios'); u.openScreen('hunts')"); await dormir(900); await clique('Mural')() }],
    ['troca', tela('troca')], ['herbalista', tela('herbalista')], ['mais', async () => { await U('u.closeScreen(); u.setMoreOpen(true)'); await dormir(600) }], ['bonus', clique('Bônus')], ['sugestoes', async () => { await voltar(); await clique('Sugestões')() }], ['mais-fim', async () => { await U('u.setFolhaDoMais(null); u.setMoreOpen(false)') }], ['calc', tela('calc')], ['calc-fim', rolar], ['wiki', tela('wiki')], ['wiki-mundo', clique('Mundo')], ['tutoriais', tela('tutoriais')], ['patch', tela('patch')], ['config', tela('config')], ['config-fim', rolar],
    ['auto', async () => { await U('u.closeScreen(); u.setAutoOpen(true)'); await dormir(700) }], ['auto-fim', rolar],
    ['analyzer', async () => { await js(`(async()=>{const G=(await import('/src/stores/gameStateStore.ts')).useGameStateStore; G.setState({perfStats:{...G.getState().perfStats,mobs:312,gold:48210,xp:91220,shinys:2,huntStartTime:Date.now()-5400000}})})()`); await U('u.setAutoOpen(false); u.setAnalyzerOpen(true)'); await dormir(700) }],
  ]],
  ['social.html', [['social', async () => {}], ['social-avisos', clique('Avisos')], ['social-amigos', clique('Amigos')], ['social-fio', async () => { await clique('Conversas')(); await tocar('.sc-conversa') ; await dormir(900) }], ['social-nova', async () => { await voltar(); console.log('voltar do fio', await tela1()); await clique('Nova conversa')() }]]],
  ['mercado.html', [['mercado', async () => {}], ['mercado-item', toque('.mc-grade > :nth-child(1), .mc-cartao')], ['mercado-poke', async () => { await tela('mercado')(); await clique('Pokémon')() }], ['mercado-poke-ficha', toque('.mc-cartao')], ['mercado-vender', clique('Vender')], ['mercado-ativos', clique('Ativos')], ['mercado-historico', clique('Histórico')]]],
  ['ranking.html', [['ranking', async () => {}], ['ranking-poke', clique('Pokémon')], ['ranking-hall', clique('Hall')], ['ranking-conquistas', clique('Conq')], ['perfil-publico', async () => { await clique('Treinadores')(); await clique('Lorelai')() }]]],
]
try {
  for (const t of o.telas.split(',')) for (const [pagina, passos] of PASSOS) {
    if (o.pagina && !pagina.startsWith(o.pagina)) continue
    await abrir(t, pagina, '[data-window],.hud-root button')
    for (const [nome, ir] of passos) {
      try { await ir(); if (!o.so || o.so.split(',').some((s) => nome.startsWith(s))) await medir(`${t}-${nome}`) } catch (e) { console.log(nome, 'ERRO', String(e.message).slice(0, 160)) }
    }
    console.log(pagina, 'erros', JSON.stringify(await js('__erros')))
  }
} finally { await fechar() }
