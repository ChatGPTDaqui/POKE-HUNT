// O mapa do mundo do menu Hunt (30/11/2026): os 12 biomas como regioes de um
// continente e os desafios como pontos nele. Tocar numa regiao abre a trilha de
// estagios daquele bioma; tocar num ponto mostra o cartao dele embaixo do mapa.
//
// SVG, E NAO CANVAS: e menu, mora no React como o resto da interface, escala com
// a janela sem recalcular nada e cada regiao vira um botao de verdade (foco por
// teclado, rotulo pra leitor de tela). A geografia mora em data/mapaDoMundo.ts,
// com teste de alinhamento.
//
// A ARTE DE CADA REGIAO E A MINIATURA QUE JA EXISTE (biome-selector/mini, 256px
// WebP, 241 KB as doze), recortada no contorno — nenhum arquivo novo no build.
import { useId, type KeyboardEvent, type ReactNode } from 'react'
import { Barbell, Buildings, Crown, Signpost, Skull } from '@phosphor-icons/react'
import { BIOMA_POR_CHAVE } from '@/data/biomas'
import { ESTAGIOS_POR_BIOMA, parseEstagioIdOuEspelho } from '@/data/estagios'
import { maiorEstagioLimpo, type ProgressoPorBioma } from '@/data/progressoDeBioma'
import {
  ALTURA_DO_MAPA, LARGURA_DO_MAPA, PONTOS_DO_MAPA, REGIOES_DO_MAPA,
  caixaDoContorno, caminhoDoContorno, type IdDoPonto, type PontoDoMapa,
} from '@/data/mapaDoMundo'
import { colorForType } from '@/data/typeColors'
import { urlDaMiniaturaDoBioma } from './TrilhaDeEstagios'

const COR_DA_AREIA = '#e8dcb0'
const COR_ATIVA = '#4ade80'
const COR_DESTAQUE = '#facc15'

function IconeDoGinasioNoMapa() {
  // O mesmo desenho de IconeDeGinasio, em unidades do mapa.
  return (
    <g transform="translate(-20 -20) scale(1.6667)" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.5 10.5 Q12 2 21.5 10.5 Z" />
      <circle cx="12" cy="7.8" r="1.9" strokeWidth="1.3" />
      <path d="M10.1 7.8 H13.9" strokeWidth="1.1" />
      <path d="M5 10.5 V19 M19 10.5 V19 M3 19.5 H21" />
      <path d="M9.5 19.5 V15 Q12 12.5 14.5 15 V19.5" />
    </g>
  )
}

function iconeDoPonto(id: IdDoPonto): ReactNode {
  const props = { x: -20, y: -20, width: 40, height: 40, weight: 'bold' as const }
  switch (id) {
    case 'rota46': return <Signpost {...props} />
    case 'cidade': return <Buildings {...props} />
    case 'treinamento': return <Barbell {...props} />
    case 'lance': return <Crown {...props} />
    case 'covis': return <Skull {...props} />
    case 'ginasios': return <IconeDoGinasioNoMapa />
  }
}

/** Enter/Espaco num <g role="button"> — o SVG nao da isso de graca. */
function aoTeclar(acao: () => void) {
  return (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); acao() }
  }
}

export interface MapaDoMundoProps {
  progresso: ProgressoPorBioma
  pesadelo: boolean
  /** O Modo Pesadelo ainda trancado (Campeao Lance nao derrotado). */
  trancado: boolean
  mapaAtivoId: string | null
  /** Pontos que existem nesta aba (Lance e Treinamento nao existem no Pesadelo). */
  pontosVisiveis: readonly IdDoPonto[]
  pontoSelecionado: IdDoPonto | null
  /** Busca/filtro de elemento: o que nao bate fica apagado. */
  regiaoBate: (bioma: string) => boolean
  pontoBate: (ponto: PontoDoMapa) => boolean
  /** "Comece aqui" na Rota 46, enquanto o jogador ainda e novato. */
  destacarRota46: boolean
  onBioma: (bioma: string) => void
  onPonto: (ponto: IdDoPonto) => void
}

export function MapaDoMundo({
  progresso, pesadelo, trancado, mapaAtivoId, pontosVisiveis, pontoSelecionado,
  regiaoBate, pontoBate, destacarRota46, onBioma, onPonto,
}: MapaDoMundoProps) {
  const prefixo = useId().replace(/:/g, '')
  const ativo = mapaAtivoId ? parseEstagioIdOuEspelho(mapaAtivoId) : null
  const biomaAtivo = ativo && ativo.pesadelo === pesadelo ? ativo.bioma : null
  const pontoAtivo = mapaAtivoId && !ativo
    ? PONTOS_DO_MAPA.find((p) => p.hunts(mapaAtivoId))?.id ?? null
    : null
  const pontos = PONTOS_DO_MAPA.filter((p) => pontosVisiveis.includes(p.id))

  return (
    <div className="relative overflow-hidden rounded-[.7em] border border-menu-line">
      <svg
        viewBox={`0 0 ${LARGURA_DO_MAPA} ${ALTURA_DO_MAPA}`}
        className="block h-auto w-full select-none"
        role="group"
        aria-label={pesadelo ? 'Mapa do mundo — Modo Pesadelo' : 'Mapa do mundo'}
      >
        <defs>
          <linearGradient id={`${prefixo}-mar`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={pesadelo ? '#1d1430' : '#1a4459'} />
            <stop offset="1" stopColor={pesadelo ? '#0b0814' : '#0b2131'} />
          </linearGradient>
          {REGIOES_DO_MAPA.map((r) => (
            <clipPath key={r.bioma} id={`${prefixo}-${r.bioma}`}>
              <path d={caminhoDoContorno(r.contorno)} />
            </clipPath>
          ))}
        </defs>

        {/* Mar, com algumas ondas. */}
        <rect width={LARGURA_DO_MAPA} height={ALTURA_DO_MAPA} fill={`url(#${prefixo}-mar)`} />
        <g fill="none" stroke="#ffffff" strokeOpacity=".07" strokeWidth="4" strokeLinecap="round">
          {[[60, 1000], [640, 1120], [820, 30], [40, 60], [860, 1100], [260, 1080]].map(([x, y]) => (
            <path key={`${x}-${y}`} d={`M${x} ${y} q20 -14 40 0 t40 0 t40 0`} />
          ))}
        </g>

        {/* Praia: o contorno de todas as regioes com traco grosso, por baixo.
            Entre vizinhos o traco some debaixo das duas artes; na costa sobra a
            metade de fora. */}
        <g fill={COR_DA_AREIA} stroke={COR_DA_AREIA} strokeWidth="22" strokeLinejoin="round" opacity={pesadelo ? 0.35 : 0.9}>
          {REGIOES_DO_MAPA.map((r) => <path key={r.bioma} d={caminhoDoContorno(r.contorno)} />)}
        </g>

        {/* As regioes. */}
        <g style={pesadelo ? { filter: 'hue-rotate(235deg) saturate(.75) brightness(.7)' } : undefined}>
          {REGIOES_DO_MAPA.map((r) => {
            const bioma = BIOMA_POR_CHAVE[r.bioma]
            if (!bioma) return null
            const caixa = caixaDoContorno(r.contorno)
            const limpo = maiorEstagioLimpo(progresso, r.bioma, pesadelo)
            const bate = regiaoBate(r.bioma)
            const abrir = () => onBioma(r.bioma)
            return (
              <g
                key={r.bioma}
                role="button"
                tabIndex={0}
                aria-label={`${r.linhas.join(' ')}: ${limpo} de ${ESTAGIOS_POR_BIOMA} estágios limpos`}
                data-bioma={r.bioma}
                className="group cursor-pointer outline-none transition-opacity duration-200"
                style={{ opacity: bate ? 1 : 0.28 }}
                onClick={abrir}
                onKeyDown={aoTeclar(abrir)}
              >
                <path d={caminhoDoContorno(r.contorno)} fill={bioma.bg.primary} />
                <image
                  href={urlDaMiniaturaDoBioma(r.bioma)}
                  x={caixa.x} y={caixa.y} width={caixa.w} height={caixa.h}
                  preserveAspectRatio="xMidYMid slice"
                  clipPath={`url(#${prefixo}-${r.bioma})`}
                />
                <path
                  d={caminhoDoContorno(r.contorno)}
                  fill={bioma.bg.primary}
                  className="opacity-30 transition-opacity group-hover:opacity-0 group-focus-visible:opacity-0"
                />
                <path
                  d={caminhoDoContorno(r.contorno)}
                  fill="none"
                  stroke="#f6efd6"
                  strokeLinejoin="round"
                  className="transition-all [stroke-opacity:.45] [stroke-width:3] group-hover:[stroke-opacity:1] group-hover:[stroke-width:7] group-focus-visible:[stroke-opacity:1] group-focus-visible:[stroke-width:7]"
                />
              </g>
            )
          })}
        </g>

        {/* Rotulos por cima de todas as regioes — senao a regiao desenhada
            depois tapa a borda do rotulo da vizinha. Nao pegam clique: o toque
            atravessa pra regiao de baixo. */}
        <g pointerEvents="none">
          {REGIOES_DO_MAPA.map((r) => {
            const bioma = BIOMA_POR_CHAVE[r.bioma]
            if (!bioma) return null
            const limpo = maiorEstagioLimpo(progresso, r.bioma, pesadelo)
            const completo = limpo >= ESTAGIOS_POR_BIOMA
            const cor = colorForType(bioma.tipo)
            const largura = Math.max(...r.linhas.map((l) => l.length)) * 17 + 34
            const altura = r.linhas.length * 34 + 40
            const [x, y] = r.rotulo
            const bate = regiaoBate(r.bioma)
            return (
              <g key={r.bioma} transform={`translate(${x} ${y})`} opacity={bate ? 1 : 0.35}>
                <rect x={-largura / 2} y={-altura / 2} width={largura} height={altura} rx="14" fill="#0b1118" fillOpacity=".78" stroke={cor} strokeOpacity=".8" strokeWidth="2.5" />
                {r.linhas.map((linha, i) => (
                  <text
                    key={linha}
                    x="0"
                    y={-altura / 2 + 32 + i * 34}
                    textAnchor="middle"
                    fontSize="30"
                    fontWeight="700"
                    fill="#f8f4e6"
                  >
                    {linha}
                  </text>
                ))}
                {/* Dez tracinhos, um por estagio — o mesmo canal do cartao antigo. */}
                {Array.from({ length: ESTAGIOS_POR_BIOMA }, (_, i) => {
                  const w = (largura - 36) / ESTAGIOS_POR_BIOMA
                  return (
                    <rect
                      key={i}
                      x={-largura / 2 + 18 + i * w + 1.5}
                      y={altura / 2 - 18}
                      width={w - 3}
                      height="7"
                      rx="3.5"
                      fill={i < limpo ? (completo ? COR_DESTAQUE : cor) : '#ffffff'}
                      fillOpacity={i < limpo ? 1 : 0.18}
                    />
                  )
                })}
                {biomaAtivo === r.bioma && (
                  <g transform={`translate(0 ${-altura / 2 - 22})`}>
                    <circle r="13" fill={COR_ATIVA}>
                      <animate attributeName="r" values="10;15;10" dur="1.6s" repeatCount="indefinite" />
                    </circle>
                    <text y="-22" textAnchor="middle" fontSize="22" fontWeight="700" fill={COR_ATIVA} stroke="#0b1118" strokeWidth="5" paintOrder="stroke">
                      EM CAÇADA
                    </text>
                  </g>
                )}
              </g>
            )
          })}
        </g>

        {/* Os pontos: desafios que nao sao bioma. */}
        {pontos.map((p) => {
          const [x, y] = p.posicao
          const selecionado = pontoSelecionado === p.id
          const bate = pontoBate(p)
          const novato = p.id === 'rota46' && destacarRota46
          const abrir = () => onPonto(p.id)
          return (
            <g
              key={p.id}
              role="button"
              tabIndex={0}
              aria-label={p.nome}
              aria-pressed={selecionado}
              data-ponto={p.id}
              transform={`translate(${x} ${y})`}
              className="group cursor-pointer outline-none"
              opacity={bate ? 1 : 0.3}
              onClick={abrir}
              onKeyDown={aoTeclar(abrir)}
            >
              {/* Alvo de toque maior que o desenho. */}
              <circle r="56" fill="transparent" />
              {(novato || pontoAtivo === p.id) && (
                <circle r="46" fill="none" stroke={pontoAtivo === p.id ? COR_ATIVA : COR_DESTAQUE} strokeWidth="5">
                  <animate attributeName="r" values="40;52;40" dur="1.6s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="1;.3;1" dur="1.6s" repeatCount="indefinite" />
                </circle>
              )}
              <circle
                r="36"
                fill="#0b1118"
                stroke={selecionado ? COR_DESTAQUE : '#f6efd6'}
                strokeWidth={selecionado ? 7 : 4}
                className="transition-all group-hover:[stroke:#facc15] group-focus-visible:[stroke:#facc15]"
              />
              <g color={p.id === 'lance' ? COR_DESTAQUE : p.id === 'covis' ? '#c084fc' : '#f6efd6'}>
                {iconeDoPonto(p.id)}
              </g>
              <text
                y="66"
                textAnchor="middle"
                fontSize="25"
                fontWeight="700"
                fill="#f8f4e6"
                stroke="#0b1118"
                strokeWidth="7"
                paintOrder="stroke"
                pointerEvents="none"
              >
                {novato ? 'Comece aqui' : p.nome}
              </text>
            </g>
          )
        })}

        {/* Rosa dos ventos, so de enfeite. */}
        <g transform="translate(70 1080)" opacity=".55" pointerEvents="none">
          <path d="M0 -42 L10 0 L0 42 L-10 0 Z M-42 0 L0 -10 L42 0 L0 10 Z" fill="#f6efd6" />
          <text y="-50" textAnchor="middle" fontSize="24" fontWeight="700" fill="#f6efd6">N</text>
        </g>
      </svg>

      {trancado && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[.6em] mx-auto w-fit max-w-[90%] rounded-[.5em] bg-n900/85 px-[.8em] py-[.5em] text-center text-[.85em] font-medium text-warn">
          Derrote o Campeão Lance para abrir o Modo Pesadelo
        </div>
      )}
    </div>
  )
}
