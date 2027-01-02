// O laboratorio do Prof. Carvalho: as falas de chegada, quem voce e, e o
// inicial. Casca LEVE de proposito: e o que o visitante ve um segundo depois de
// clicar em Jogar, enquanto o jogo (motor, canvas, catalogo) baixa por tras.
import { useEffect, useMemo, useState } from 'react'
import { Lock } from '@phosphor-icons/react'
import { useIdioma } from '@/features/auth/idioma'
import { AVATARES, avatarUrl } from '@/data/avatares'
import { SKINS_DO_TREINADOR, folhaDaSkin, quadroDaSkin } from '@/data/skinsDoTreinador'
import { gen5SpriteUrl } from '@/data/gen5Sprites'
import { CaixaDeFala } from './CaixaDeFala'
import { TEXTOS_DA_DEMO } from './textos'
import { INICIAIS_NA_VITRINE } from './vitrine'
import { useDemoStore } from './demoStore'
import { marcarPasso, marcarTrajeto } from './funil'
import { tocar } from './somDaDemo'

type Momento = 'intro' | 'visual' | 'ponte' | 'inicial' | 'saida'

/** As caras mais conhecidas primeiro; o resto atras de "Ver mais". */
const FOTOS_NA_FRENTE = ['red', 'leaf', 'ash', 'may', 'ethan', 'lyra', 'dawn', 'misty', 'brock', 'serena']

/**
 * Roupas trancadas na vitrine. Cada boneco baixa a folha inteira (~250 KB), e esta
 * e a primeira tela do visitante: as outras aparecem no Perfil, dentro do jogo.
 */
const TRANCADAS_NA_VITRINE = ['carvalho', 'jessie', 'brock', 'misty', 'lance', 'cynthia']
const ROUPAS_NA_VITRINE = SKINS_DO_TREINADOR.filter((s) => s.desbloqueio.t === 'gratis' || TRANCADAS_NA_VITRINE.includes(s.id))

/** O boneco andando no lugar, recortado da folha (linha 0 = de frente). */
function Boneco({ skin, parado = false }: { skin: string; parado?: boolean }) {
  const { frameWidth, frameHeight, walkFrames } = quadroDaSkin(skin)
  const [quadro, setQuadro] = useState(0)
  useEffect(() => {
    if (parado) return
    const id = window.setInterval(() => setQuadro((n) => (n + 1) % walkFrames), 150)
    return () => window.clearInterval(id)
  }, [parado, walkFrames])
  const k = 96 / frameHeight
  return (
    <span
      className="demo-boneco"
      aria-hidden="true"
      style={{
        width: frameWidth * k, height: 96,
        backgroundImage: `url(${folhaDaSkin(skin, 'Walk')})`,
        backgroundSize: `${frameWidth * walkFrames * k}px ${frameHeight * 8 * k}px`,
        backgroundPosition: `${-(parado ? 0 : quadro) * frameWidth * k}px 0`,
      }}
    />
  )
}

// Os nomes proprios ficam; estes dois a tela traduz por conta propria, porque a
// demo inteira esta fora do tradutor do jogo.
const NOME_DA_ROUPA: Record<string, Record<string, string>> = {
  en: { mochila: 'Backpacker', carvalho: 'Professor Oak' },
  es: { mochila: 'Mochilero', carvalho: 'Profesor Oak' },
}

function EscolhaDoVisual({ aoConfirmar }: { aoConfirmar: () => void }) {
  const idioma = useIdioma()
  const t = TEXTOS_DA_DEMO[idioma].visual
  const { skin, avatar, escolherVisual } = useDemoStore()
  const [todas, setTodas] = useState(false)
  // Enquanto a pessoa nao mexe na foto, ela acompanha a roupa.
  const [fotoPropria, setFotoPropria] = useState(false)
  const fotos = useMemo(() => {
    const ordem = [...AVATARES].sort((a, b) => {
      const p = (id: string) => (FOTOS_NA_FRENTE.indexOf(id) + 1) || 99
      return p(a.id) - p(b.id)
    })
    return todas ? ordem : ordem.slice(0, FOTOS_NA_FRENTE.length)
  }, [todas])
  const fotoDaSkin = (id: string) => (id === 'mochila' ? 'ethan' : id)

  return (
    <section className="demo-quadro" data-sem-traducao>
      <h1>{t.titulo}</h1>
      <h2>{t.roupa}</h2>
      <div className="demo-roupas" role="radiogroup" aria-label={t.roupa}>
        {ROUPAS_NA_VITRINE.map((s) => {
          const livre = s.desbloqueio.t === 'gratis'
          const nome = NOME_DA_ROUPA[idioma]?.[s.id] ?? s.nome
          return (
            <button
              key={s.id}
              type="button"
              role="radio"
              className="demo-roupa"
              aria-checked={skin === s.id}
              aria-label={livre ? nome : `${nome}: ${t.bloqueada}`}
              disabled={!livre}
              onClick={() => { tocar('escolher'); escolherVisual(s.id, fotoPropria ? avatar : fotoDaSkin(s.id)) }}
            >
              <Boneco skin={s.id} parado={skin !== s.id} />
              <span>{nome}</span>
              {!livre && <Lock weight="fill" className="demo-cadeado" aria-hidden />}
            </button>
          )
        })}
      </div>
      <p className="demo-legenda"><Lock weight="fill" aria-hidden /> {t.bloqueada}</p>

      <h2>{t.foto}</h2>
      <div className="demo-fotos" role="radiogroup" aria-label={t.foto}>
        {fotos.map((a) => (
          <button
            key={a.id}
            type="button"
            role="radio"
            aria-checked={avatar === a.id}
            aria-label={a.nome}
            className="demo-foto"
            onClick={() => { tocar('escolher'); setFotoPropria(true); escolherVisual(skin, a.id) }}
          >
            <img src={avatarUrl(a.id)!} alt="" draggable={false} />
          </button>
        ))}
        {!todas && <button type="button" className="demo-foto demo-foto-mais" onClick={() => setTodas(true)}>{t.mais}</button>}
      </div>
      <button type="button" className="demo-botao" onClick={() => { tocar('passo'); aoConfirmar() }}>{t.confirmar}</button>
    </section>
  )
}

function Barra({ rotulo, valor }: { rotulo: string; valor: number }) {
  return (
    <span className="demo-atributo">
      <span>{rotulo}</span>
      <i style={{ '--v': `${valor}%` } as React.CSSProperties} />
    </span>
  )
}

const NOME_DO_TIPO: Record<string, Record<string, string>> = {
  pt: { planta: 'Planta', fogo: 'Fogo', agua: 'Água' },
  en: { planta: 'Grass', fogo: 'Fire', agua: 'Water' },
  es: { planta: 'Planta', fogo: 'Fuego', agua: 'Agua' },
}

function EscolhaDoInicial({ aoConfirmar }: { aoConfirmar: (id: string) => void }) {
  const idioma = useIdioma()
  const t = TEXTOS_DA_DEMO[idioma].inicial
  const [olhando, setOlhando] = useState<string | null>(null)
  const alvo = INICIAIS_NA_VITRINE.find((p) => p.id === olhando)
  return (
    <section className="demo-quadro" data-sem-traducao>
      <h1>{t.titulo}</h1>
      <p className="demo-sub">{t.subtitulo}</p>
      <div className="demo-iniciais" role="radiogroup" aria-label={t.titulo}>
        {INICIAIS_NA_VITRINE.map((p) => (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={olhando === p.id}
            data-tipo={p.tipo}
            className="demo-inicial"
            onClick={() => { tocar('escolher'); setOlhando(p.id) }}
          >
            <span className="demo-inicial-palco">
              <img className="demo-inicial-bola" src="assets/item-icons/poke_ball.png" alt="" draggable={false} />
              <img className="demo-inicial-poke" src={gen5SpriteUrl(p.id)} alt="" draggable={false} />
            </span>
            <span className="demo-inicial-ficha">
              <b>{p.nome}</b>
              <span className="demo-tipo">{NOME_DO_TIPO[idioma][p.tipo]}</span>
              <span className="demo-dica">{t.dicas[p.id]}</span>
              <span className="demo-atributos">
                <Barra rotulo={t.stats.hp} valor={p.hp * 1.4} />
                <Barra rotulo={t.stats.ataque} valor={p.ataque * 1.4} />
                <Barra rotulo={t.stats.velocidade} valor={p.velocidade * 1.4} />
              </span>
            </span>
          </button>
        ))}
      </div>
      <button type="button" className="demo-botao" disabled={!alvo} onClick={() => { if (alvo) { tocar('captura'); aoConfirmar(alvo.id) } }}>
        {alvo ? t.escolher(alvo.nome) : t.titulo}
      </button>
    </section>
  )
}

export function LabDaDemo() {
  // Primeira tela na frente da pessoa; o tempo conta desde a abertura da pagina.
  useEffect(() => { marcarTrajeto('carregada', performance.now()) }, [])
  const t = TEXTOS_DA_DEMO[useIdioma()]
  const [momento, setMomento] = useState<Momento>('intro')
  const { inicial, escolherInicial, irParaOJogo } = useDemoStore()
  const nome = INICIAIS_NA_VITRINE.find((p) => p.id === inicial)?.nome ?? ''

  return (
    <div className="demo-lab" data-momento={momento}>
      <div className="demo-lab-fundo" aria-hidden="true" />
      {(momento === 'intro' || momento === 'ponte' || momento === 'saida') && (
        <div className="demo-lab-elenco" aria-hidden="true">
          {momento === 'saida'
            ? <><Boneco skin={useDemoStore.getState().skin} /><img src={gen5SpriteUrl(inicial ?? 'bulbasaur')} alt="" /></>
            : INICIAIS_NA_VITRINE.map((p) => <img key={p.id} src={gen5SpriteUrl(p.id)} alt="" />)}
        </div>
      )}
      {momento === 'intro' && <CaixaDeFala key="intro" falas={t.intro} aoTerminar={() => setMomento('visual')} />}
      {momento === 'visual' && <EscolhaDoVisual aoConfirmar={() => { marcarPasso('visual'); setMomento('ponte') }} />}
      {momento === 'ponte' && <CaixaDeFala key="ponte" falas={t.depoisDoVisual} aoTerminar={() => setMomento('inicial')} />}
      {momento === 'inicial' && (
        <EscolhaDoInicial aoConfirmar={(id) => { marcarPasso('inicial'); escolherInicial(id); setMomento('saida') }} />
      )}
      {momento === 'saida' && <CaixaDeFala key="saida" falas={t.depoisDoInicial(nome)} aoTerminar={irParaOJogo} />}
    </div>
  )
}
