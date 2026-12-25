// Protótipo navegável do celular refeito (25/12/2026). NÃO é o jogo: dados fixos,
// arte e tokens reais, para o dono escolher o desenho antes de qualquer código.
//   ?conceito=c (campo vivo, telas cheias) ou b (palco e console) · ?tela= · ?tema=
import { useEffect, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft, Backpack, Barbell, BookOpen, CaretRight, ChartLineUp, ChatCircle, ChatsCircle, CheckSquare, Coins, CloudRain,
  Diamond, Flag, FirstAid, FunnelSimple, Gear, GraduationCap, Lightbulb, MagnifyingGlass, Newspaper, PaperPlaneRight,
  Robot, Scales, Sparkle, Strategy, Sword, Swap, Trophy, Calculator, User, X,
} from '@phosphor-icons/react'
import '@fontsource-variable/pixelify-sans'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import '@/components/game/journey.css'
import '@/components/game/themes.css'
import '@/components/game/identidade.css'
import './prototipo.css'
import { EquipmentArt, type ArtKind } from '@/components/game/JourneyArtwork'
import campo from './campo.jpg?inline'

const mapa = (g: Record<string, unknown>) => Object.fromEntries(Object.entries(g).map(([k, v]) => [k.split('/').pop()!.split('.')[0], v as string]))
const ROSTO = mapa(import.meta.glob('../../../assets/sprites-face/{magmar,blastoise,venusaur,pikachu,gengar,dragonite,lapras,scizor,snorlax,eevee,gardevoir,alakazam,arcanine,gyarados,machamp,jolteon,vaporeon,flareon,espeon,umbreon,absol,aggron,ampharos,altaria,heracross,tyranitar,salamence,metagross,milotic,breloom}.png', { eager: true, query: '?inline', import: 'default' }))
const GIF = mapa(import.meta.glob('../../../assets/gen5ani/{magmar,snorlax}.gif', { eager: true, query: '?inline', import: 'default' }))
const ITEM = mapa(import.meta.glob('../../../assets/item-icons/{poke_ball,great_ball,ultra_ball,potion,super_potion,hyper_potion,revive,max_revive}.png', { eager: true, query: '?inline', import: 'default' }))
const GOLPE = mapa(import.meta.glob('../../../assets/move-icons/{fire_blast,thunder_punch,psychic,cross_chop}.webp', { eager: true, query: '?inline', import: 'default' }))
const BIOMA = mapa(import.meta.glob('../../../assets/biome-selector/mini/*.webp', { eager: true, query: '?inline', import: 'default' }))

type Tela = 'campo' | 'equipe' | 'mochila' | 'hunt' | 'loja' | 'mais' | 'chat'
const q = new URLSearchParams(location.search)
const EQUIPE = [['blastoise', 82], ['venusaur', 40], ['pikachu', 100], ['gengar', 0], ['dragonite', 67]] as const
const GOLPES = [['fire_blast', 'Fire Blast', 110, 'Fogo', 1], ['thunder_punch', 'Thunder Punch', 75, 'Elétrico', .35], ['psychic', 'Psychic', 90, 'Psíquico', 1], ['cross_chop', 'Cross Chop', 100, 'Lutador', .7]] as const
const ABAS: [Tela, string, ArtKind][] = [['equipe', 'Equipe', 'team'], ['mochila', 'Mochila', 'bag'], ['hunt', 'Hunt', 'map'], ['loja', 'Loja', 'shop'], ['mais', 'Mais', 'more']]
const RARIDADE = ['#9aa5a0', '#4caf6a', '#4b8fe0', '#a064d8', '#e0a030']

function useTela() {
  const [t, setT] = useState({ w: innerWidth, h: innerHeight })
  useEffect(() => { const f = () => setT({ w: innerWidth, h: innerHeight }); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  return t
}

const Barra = ({ v, cor = 'var(--journey-success)', h = 8 }: { v: number; cor?: string; h?: number }) =>
  <span className="p-barra" style={{ height: h }}><i style={{ width: `${v}%`, background: v < 25 ? 'var(--journey-danger)' : cor }} /></span>

function Topo() {
  return <header className="p-topo">
    <button className="p-retrato" aria-label="Magmar em campo"><img src={ROSTO.magmar} alt="" /></button>
    <button className="p-vida"><b>Magmar <small>Lv 60</small></b><Barra v={78} /><Barra v={42} cor="var(--journey-exp)" h={4} /></button>
    <div className="p-carteira"><span><Coins weight="fill" color="var(--journey-warning)" />98,5k</span><span><Diamond weight="fill" color="#1c8c86" />420</span></div>
    <button className="p-retrato" aria-label="Perfil do treinador"><User weight="fill" /></button>
  </header>
}
function Sala({ abrir }: { abrir: () => void }) {
  return <div className="p-sala"><button className="p-chip"><b>Sala 3/3</b> Mata <span>7/30</span><CloudRain weight="fill" color="#9cc4ff" /></button>
    <button className="p-icone" aria-label="Missões" onClick={abrir}><Flag weight="fill" /><em>2</em></button></div>
}
function FileiraDaEquipe({ ir }: { ir: (t: Tela) => void }) {
  return <div className="p-equipe">
    {EQUIPE.map(([id, v]) => <button key={id} className="p-reserva" data-ko={v === 0 || undefined} aria-label={id}><img src={ROSTO[id]} alt="" />{v === 0 ? <b>KO</b> : <Barra v={v} h={4} />}</button>)}
    <i className="p-vao" />
    <button className="p-icone" aria-label="Chat" onClick={() => ir('chat')}><ChatCircle /><em>5</em></button>
    <button className="p-icone" aria-label="Hospital"><FirstAid weight="fill" color="var(--journey-primary)" /></button>
  </div>
}
function FileiraDosGolpes({ auto }: { auto: () => void }) {
  return <div className="p-golpes">
    {GOLPES.map(([id, nome, poder, , pronto]) => <button key={id} className="p-golpe" aria-label={nome}><img src={GOLPE[id]} alt="" />{pronto < 1 && <i style={{ height: `${(1 - pronto) * 100}%` }} />}<b>{poder}</b></button>)}
    <button className="p-golpe p-acao" onClick={auto}><Robot weight="fill" /><span>Auto</span></button>
    <button className="p-golpe p-acao"><Strategy /><span>Tática</span></button>
  </div>
}
function Abas({ tela, ir }: { tela: Tela; ir: (t: Tela) => void }) {
  return <nav className="p-abas">{ABAS.map(([id, nome, arte]) =>
    <button key={id} aria-pressed={tela === id} data-centro={id === 'hunt' || undefined} onClick={() => ir(tela === id ? 'campo' : id)}><EquipmentArt kind={arte} /><span>{nome}</span>{id === 'mais' && <em>3</em>}</button>)}</nav>
}
const Segmentos = ({ nomes, ativo = 0 }: { nomes: string[]; ativo?: number }) => {
  const [a, setA] = useState(ativo)
  return <div className="p-seg">{nomes.map((n, i) => <button key={n} aria-pressed={i === a} onClick={() => setA(i)}>{n}</button>)}</div>
}
function TelaCheia({ titulo, arte, abas, voltar, acoes, children, pe }: { titulo: string; arte?: ArtKind; abas?: string[]; voltar: () => void; acoes?: ReactNode; children: ReactNode; pe?: ReactNode }) {
  return <section className="p-tela">
    <header><button className="p-voltar" aria-label="Voltar" onClick={voltar}><ArrowLeft weight="bold" /></button>{arte && <EquipmentArt kind={arte} />}<h1>{titulo}</h1>
      <span className="p-minivida" title="POKE em campo"><img src={ROSTO.magmar} alt="" /><Barra v={78} h={6} /></span>{acoes}</header>
    {abas && <Segmentos key={titulo} nomes={abas} />}
    <div className="p-corpo">{children}</div>{pe}
  </section>
}

function Equipe() {
  const [sel, setSel] = useState('magmar')
  return <div className="p-duas"><div className="p-lista">{[['magmar', 78], ...EQUIPE].map(([id, v], i) => <button key={id} className="p-linha" aria-pressed={sel === id} onClick={() => setSel(String(id))}>
    <img src={ROSTO[id]} alt="" /><span><b>{String(id)[0].toUpperCase() + String(id).slice(1)}</b><small>Lv {60 - i * 3} · {i === 0 ? 'Em campo' : v === 0 ? 'Desmaiado' : `${v}% de HP`}</small><Barra v={Number(v)} h={6} /></span><CaretRight /></button>)}</div>
    <div className="p-ficha"><div className="p-heroi"><img src={GIF.magmar} alt="" /><div><b>Magmar</b><small>Lv 60 · Raro</small><span className="p-tipo" style={{ background: '#e8642c' }}>Fogo</span></div></div>
      <div className="p-atributos">{[['HP', 212], ['Ataque', 148], ['Defesa', 121], ['Atq. Esp.', 176], ['Def. Esp.', 139], ['Velocidade', 160]].map(([a, b]) => <span key={a}><small>{a}</small><b>{b}</b></span>)}</div></div></div>
}
function Mochila() {
  const ids = Object.keys(ROSTO), [sel, setSel] = useState<string | null>('snorlax')
  return <><div className="p-filtros"><label><MagnifyingGlass /><input placeholder="Buscar POKE" /></label><button className="p-botao"><FunnelSimple />Filtros</button></div>
    <div className="p-grade">{[...ids, ...ids].map((id, i) => <button key={i} aria-pressed={sel === id && i < ids.length} onClick={() => setSel(id)} style={{ '--r': RARIDADE[(i * 7) % 11 < 5 ? 0 : (i * 3) % 5] } as React.CSSProperties}><img src={ROSTO[id]} alt="" /><small>{12 + (i * 17) % 78}</small></button>)}</div>
    {sel && <div className="p-gaveta"><img src={GIF[sel] ?? ROSTO[sel]} alt="" /><div><b>{sel[0].toUpperCase() + sel.slice(1)}</b><small>Lv 48 · Épico · IV 81%</small></div><button className="p-botao p-forte">Pôr na equipe</button><button className="p-botao" aria-label="Fechar" onClick={() => setSel(null)}><X /></button></div>}</>
}
function Hunt() {
  const nomes: [string, string, string][] = [['mata', 'Mata', '9/12'], ['campo_aberto', 'Campo Aberto', '12/12'], ['aguas_interiores', 'Águas Interiores', '6/12'], ['urbano', 'Urbano', '4/12'], ['marinho', 'Marinho', '2/12'], ['subterraneo', 'Subterrâneo', '1/12'], ['gelido', 'Gélido', 'Lv 40'], ['igneo', 'Ígneo', 'Lv 45'], ['industrial', 'Industrial', 'Lv 50'], ['aridos', 'Áridos', 'Lv 55'], ['sombrio', 'Sombrio', 'Lv 60'], ['sagrado', 'Sagrado', 'Lv 70']]
  return <><button className="p-agora"><img src={BIOMA.mata} alt="" /><span><small>Caçando agora</small><b>Mata · estágio 9</b></span><CaretRight /></button>
    <div className="p-biomas">{nomes.map(([id, n, p], i) => <button key={id} data-trancado={i > 5 || undefined}><img src={BIOMA[id]} alt="" /><b>{n}</b><small>{p}</small></button>)}</div></>
}
function Loja() {
  const it: [string, string, number, number][] = [['poke_ball', 'Poké Ball', 60, 123], ['great_ball', 'Great Ball', 180, 82], ['ultra_ball', 'Ultra Ball', 240, 14], ['potion', 'Potion', 60, 25], ['super_potion', 'Super Potion', 210, 16], ['hyper_potion', 'Hyper Potion', 450, 8], ['revive', 'Revive', 2000, 5], ['max_revive', 'Max Revive', 4000, 0]]
  return <div className="p-lista p-loja">{it.map(([id, n, p, tem]) => <div key={id} className="p-linha"><img src={ITEM[id]} alt="" /><span><b>{n}</b><small>Você tem {tem}</small></span><button className="p-botao p-forte"><Coins weight="fill" />{p.toLocaleString('pt-BR')}</button></div>)}</div>
}
function Mais({ ir }: { ir: (t: Tela) => void }) {
  const G: [string, [string, ReactNode, number?][]][] = [
    ['Mais usados', [['Pokédex', <EquipmentArt kind="dex" />], ['Mercado', <EquipmentArt kind="market" />, 1], ['Social', <EquipmentArt kind="social" />, 2], ['PvP', <Sword />]]],
    ['Progresso', [['Missões', <Flag />], ['Contratos', <CheckSquare />], ['Especial.', <Sparkle />], ['Bônus', <ChartLineUp />], ['Conquistas', <Trophy />], ['Ginásios', <Barbell />], ['Ranking', <Trophy />], ['Troca', <Swap />]]],
    ['Ajuda e ajustes', [['Wiki', <BookOpen />], ['Tutoriais', <GraduationCap />], ['Cálculo', <Calculator />], ['Novidades', <Newspaper />], ['Sugestões', <Lightbulb />], ['Ajustes', <Gear />]]]]
  return <>{G.map(([t, l]) => <div key={t}><h2>{t}</h2><div className="p-destinos">{l.map(([n, i, s]) => <button key={n} onClick={() => n === 'Social' && ir('chat')}>{i}<span>{n}</span>{s && <em>{s}</em>}</button>)}</div></div>)}</>
}
const FALAS = [['Rafa_77', 'alguém troca um Scizor por Heracross?'], ['LuaNova', 'peguei meu primeiro shiny agora!!'], ['Bento', 'qual bioma dá mais Magnet?'], ['Kira', 'Industrial, estágio 7 pra cima'], ['Rafa_77', 'valeu, vou testar hoje']]
const Chat = () => <div className="p-falas">{FALAS.map(([n, t], i) => <p key={i}><b>{n}</b>{t}</p>)}</div>
const Digitar = () => <form className="p-digitar" onSubmit={(e) => e.preventDefault()}><input placeholder="Falar no mundo" /><button className="p-botao p-forte" aria-label="Enviar"><PaperPlaneRight weight="fill" /></button></form>
function Auto({ fechar }: { fechar: () => void }) {
  const R = [['Rotação de golpes', 'Golpe de mais dano em cada inimigo', 1], ['Auto-catch', 'Poké Ball ×123 · Shiny: Great Ball', 1], ['Auto-pot', 'HP abaixo de 70% · Potion', 1], ['Auto-revive', 'Revive ×5', 0]] as const
  return <aside className="p-folha"><header><Robot weight="fill" /><h1>Automações</h1><button className="p-voltar" aria-label="Fechar" onClick={fechar}><X weight="bold" /></button></header>{R.map(([a, b, l]) => <label key={a} className="p-rotina"><span><b>{a}</b><small>{b}</small></span><input type="checkbox" defaultChecked={!!l} /></label>)}</aside>
}

function App() {
  const { w, h } = useTela(), deitado = w > h && h < 520
  const [tela, ir] = useState<Tela>((q.get('tela') as Tela) || 'campo'), [auto, setAuto] = useState(q.has('auto'))
  const b = q.get('conceito') === 'b' && !deitado
  const voltar = () => ir('campo')
  // Centro da luta na foto: (482, 742). Ele vai para o meio da área livre.
  const baixo = b ? Math.round(h * .5) : deitado ? 0 : h < 700 ? 170 : 178, topo = h < 700 ? 52 : 56
  const livre = deitado ? { x: 60 + (w - 60 - 140) / 2, y: (h + 40) / 2 } : { x: w / 2, y: topo + 44 + (h - baixo - topo - 44) / 2 }
  const conteudo: Record<Exclude<Tela, 'campo'>, ReactNode> = {
    equipe: <TelaCheia titulo="Equipe" arte="team" abas={['Equipe', 'Montagens', 'Defesa']} voltar={voltar}><Equipe /></TelaCheia>,
    mochila: <TelaCheia titulo="Mochila" arte="bag" abas={['POKEs', 'Itens', 'TMs', 'Equipar', 'Ovos']} voltar={voltar}><Mochila /></TelaCheia>,
    hunt: <TelaCheia titulo="Hunt" arte="map" abas={['Biomas', 'Mapa', 'Pesadelo', 'Ginásios']} voltar={voltar}><Hunt /></TelaCheia>,
    loja: <TelaCheia titulo="Loja" arte="shop" abas={['Comprar', 'Vender', 'POKEs']} voltar={voltar}><Loja /></TelaCheia>,
    mais: <TelaCheia titulo="Mais" voltar={voltar}><Mais ir={ir} /></TelaCheia>,
    chat: <TelaCheia titulo="Chat" arte="social" abas={['Mundo', 'Comércio', 'Capturas', 'Log']} voltar={voltar} pe={<Digitar />}><Chat /></TelaCheia>,
  }
  return <div className="p-raiz hud-root" data-appearance="proto" data-deitado={deitado || undefined} data-baixo={h < 700 || undefined} data-conceito={b ? 'b' : 'c'} data-menu={tela !== 'campo' || undefined}>
    <div className="p-campo" style={{ backgroundImage: `url(${campo})`, backgroundPosition: `${livre.x - 482}px ${livre.y - 742}px` }} />
    {(tela === 'campo' || b) && <><Topo /><Sala abrir={() => ir('mais')} /></>}
    {tela !== 'campo' && conteudo[tela]}
    <div className="p-base">{tela === 'campo' && <><FileiraDaEquipe ir={ir} /><FileiraDosGolpes auto={() => setAuto((a) => !a)} />
      {b && <div className="p-extra"><ChatsCircle weight="fill" /><span><b>Rafa_77</b> valeu, vou testar hoje</span></div>}</>}
      {!deitado && <Abas tela={tela} ir={ir} />}</div>
    {deitado && <Abas tela={tela} ir={ir} />}
    {auto && tela === 'campo' && <Auto fechar={() => setAuto(false)} />}
  </div>
}
document.documentElement.dataset.uiTheme = q.get('tema') ?? 'light'

/** Em tela grande, os aparelhos lado a lado; no celular, o próprio protótipo. */
function Mesa() {
  const [conceito, setC] = useState('c'), [tema, setTema] = useState('light')
  const src = (x = '') => `${location.pathname}?quadro=1&conceito=${conceito}&tema=${tema}${x}`
  return <main className="p-mesa"><h1>Celular refeito do zero</h1><p>Protótipo com dados de mentira. Os aparelhos funcionam: toque nas abas, no chat e no robô.</p>
    <div className="p-escolha"><button aria-pressed={conceito === 'c'} onClick={() => setC('c')}>Campo vivo, telas cheias (recomendado)</button><button aria-pressed={conceito === 'b'} onClick={() => setC('b')}>Palco e console</button><button aria-pressed={tema === 'dark'} onClick={() => setTema((t) => t === 'dark' ? 'light' : 'dark')}>Tema Noite</button></div>
    <div className="p-aparelhos">{[[390, 844, ''], [390, 844, '&tela=mochila'], [360, 640, ''], [844, 390, ''], [844, 390, '&tela=mochila']].map(([w, h, x], i) => <figure key={i}><iframe title={`${w}×${h}`} width={w} height={h} src={src(String(x))} /><figcaption>{w} × {h}</figcaption></figure>)}</div></main>
}
createRoot(document.getElementById('root')!).render(innerWidth > 1000 && !q.has('quadro') ? <Mesa /> : <App />)
