import { createRoot } from 'react-dom/client'
import { useEffect, useRef } from 'react'
import '@/index.css'
import { createRng } from '@/core/rng'
import { createPokeInstance, SPECIES } from '@/data/pokes'
import { RARITY_ORDER, RARITIES, textoDaCor } from '@/data/rarity'
import { GOLPES_COM_ATRASO, GOLPES_COM_PREPARO } from '@/data/golpesDeDoisTurnos'
import { createEnemyEntity } from '@/engine/entity'
import type { WorldEntity, WorldState } from '@/engine/types'
import { drawEntity } from '@/render/sprites'
import { updateAnimations } from '@/engine/systems/animationSystem'
import { corpoPreparando, desenharGolpesAtrasados, desenharPreparo } from '@/render/preparoDoGolpe'
import { PokeSwatch } from '@/components/shared/PokeSwatch'
import { ProfileHero } from '@/components/shared/PokeStatDetail'

if (location.hash.includes('escuro')) document.documentElement.classList.add('dark')
const poke = (rarity: string, especie = 'charizard') => ({ ...createPokeInstance(createRng(3), especie, 40), rarity }) as ReturnType<typeof createPokeInstance>

const SEGUNDOS = 3
function Cena({ golpe }: { golpe: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!
    const counters = { entity: 1, effect: 1, pendingHit: 1 }
    const e = createEnemyEntity(counters, { poke: poke('comum', 'arcanine'), x: 60, y: 70, encounterId: 'route_46_rattata' })
    const atraso = GOLPES_COM_ATRASO[golpe]
    const mundo = { player: null, enemies: [e], pendingHits: [], effects: [] } as unknown as WorldState
    let antes = 0
    let raf = 0
    const quadro = (ms: number) => {
      const t = (ms / 1000) % (SEGUNDOS + 0.7)
      updateAnimations(mundo, Math.min(0.1, (ms - antes) / 1000)); antes = ms
      ctx.setTransform(2, 0, 0, 2, 0, 0)
      ctx.imageSmoothingEnabled = false
      ctx.fillStyle = '#7fae62'; ctx.fillRect(0, 0, 120, 120)
      const ativo = t < SEGUNDOS
      e.preparando = ativo && !atraso ? { abilityId: golpe, uid: e.poke.uid, turnos: 1, dano: golpe === 'bide' ? t * 60 : 0, idade: t } : undefined
      corpoPreparando(ctx, e as WorldEntity, golpe === 'sky_drop' ? e : null, () => drawEntity(ctx, e))
      desenharPreparo(ctx, e, false)
      if (atraso && ativo) desenharGolpesAtrasados(ctx, { player: null, enemies: [e], pendingHits: [{ atrasadoDe: 'x', targetId: e.id, timer: SEGUNDOS - t, ability: { id: golpe } }] } as unknown as WorldState, false)
      raf = requestAnimationFrame(quadro)
    }
    raf = requestAnimationFrame(quadro)
    return () => cancelAnimationFrame(raf)
  }, [golpe])
  return <figure style={{ margin: 0 }}><canvas ref={ref} width={240} height={240} style={{ width: 240 }} /><figcaption style={{ fontSize: 12 }}>{golpe}</figcaption></figure>
}

function Pagina() {
  return (
    <div data-appearance="journey" style={{ padding: 12, background: 'var(--color-menu-paper)', color: 'var(--color-menu-ink)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap', marginBottom: 14 }}>
        {RARITY_ORDER.map((r) => (
          <div key={r} style={{ textAlign: 'center' }}>
            <PokeSwatch species={SPECIES.charizard} poke={poke(r)} size={4.2} />
            <div style={textoDaCor(RARITIES[r].color)}><b>{RARITIES[r].label}</b></div>
          </div>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))', gap: 10, marginBottom: 14 }}>
        {RARITY_ORDER.map((r) => <ProfileHero key={r} poke={poke(r)} species={SPECIES.charizard} />)}
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {[...Object.keys(GOLPES_COM_PREPARO), ...Object.keys(GOLPES_COM_ATRASO)].map((g) => <Cena key={g} golpe={g} />)}
      </div>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Pagina />)
