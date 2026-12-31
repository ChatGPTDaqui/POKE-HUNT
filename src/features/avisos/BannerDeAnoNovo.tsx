// O banner de Ano Novo: céu com fogos, o ovo no centro, o presente e o convite
// para a aba "Em construção". Sai sozinho em 04/01 (data/anoNovo.ts).
import { Painel } from '@/components/game/Painel'
import { GameButton } from '@/components/game/controls'
import { gen5SpriteUrl } from '@/data/gen5Sprites'
import { itemIconUrl } from '@/data/sprites'
import { OvoArte } from '@/features/ovos/OvoArte'
import './banner-de-ano-novo.css'

const FOGOS = [
  { left: '14%', top: '26%', cor: '#ffd84d', atraso: '0s' },
  { left: '82%', top: '22%', cor: '#ff5d8f', atraso: '.7s' },
  { left: '32%', top: '14%', cor: '#4dabf7', atraso: '1.3s' },
  { left: '66%', top: '34%', cor: '#69db7c', atraso: '1.9s' },
  { left: '50%', top: '10%', cor: '#b197fc', atraso: '.4s' },
]

const PRESENTES = [
  { titulo: 'Ovo Shiny Raro secreto', texto: '100% shiny. Ultra, Lendário ou Mítico.' },
  { titulo: 'Estrela de Natal', texto: 'Vida nova, IVs novos.', icone: 'estrela_de_natal' },
  { titulo: 'Menta da Natureza', texto: 'Hábitos novos, Natureza nova.', icone: 'menta_da_natureza' },
]

export function BannerDeAnoNovo({ fechar, verFuturo }: { fechar: () => void; verFuturo: () => void }) {
  return (
    <Painel
      winKey="avisos"
      widthEm={32}
      defaultTop="max(4vh, 3.5em)"
      zIndex={52}
      backdropZIndex={51}
      onClose={fechar}
      header={
        <div className="ano-novo-ceu" aria-hidden="true">
          {FOGOS.map((f) => (
            <span key={f.left} className="ano-novo-fogo" style={{ left: f.left, top: f.top, color: f.cor, animationDelay: f.atraso }} />
          ))}
          <strong className="ano-novo-numero">2027</strong>
          <img className="ano-novo-poke" style={{ left: '6%' }} src={gen5SpriteUrl('pikachu', true)} alt="" draggable={false} />
          <img className="ano-novo-poke" style={{ left: '24%' }} src={gen5SpriteUrl('togepi', true)} alt="" draggable={false} />
          <img className="ano-novo-poke" style={{ right: '24%' }} src={gen5SpriteUrl('eevee', true)} alt="" draggable={false} />
          <img className="ano-novo-poke" style={{ right: '6%' }} src={gen5SpriteUrl('dragonite', true)} alt="" draggable={false} />
        </div>
      }
      footer={
        <div className="flex items-center justify-end gap-[.4em]">
          <GameButton onClick={verFuturo}>Ver o que vem aí</GameButton>
          <GameButton variant="primary" onClick={fechar}>Feliz Ano Novo!</GameButton>
        </div>
      }
    >
      <div className="ano-novo flex flex-col gap-[.7em] text-menu-ink">
        <section className="text-center">
          <h2 className="ano-novo-titulo">Feliz Ano Novo, treinador!</h2>
          <p className="text-[.88em] leading-[1.5]">
            Obrigado por jogar com a gente e por cada sugestão de melhoria: muito do que o jogo é hoje nasceu das ideias de vocês.
          </p>
        </section>
        <p className="ano-novo-regra">Entrou entre 31/12 e 03/01? O presente chega sozinho para você:</p>
        <ul className="ano-novo-presentes">
          {PRESENTES.map((p) => (
            <li key={p.titulo}>
              {p.icone ? <img src={itemIconUrl(p.icone) ?? ''} alt="" draggable={false} /> : <OvoArte raridade="ultra" shiny tamanho={2.6} />}
              <b>{p.titulo}</b>
              <span>{p.texto}</span>
            </li>
          ))}
        </ul>
        <p className="text-center text-[.82em] text-menu-muted">
          Novidade: a aba "Em construção", nas Patch-notes, mostra as ideias que estamos preparando.
        </p>
      </div>
    </Painel>
  )
}
