// A experiencia unica e canonica de "clicar num POKE pra ver o perfil": Equipe,
// Mochila, Loja, Pokedex, Calculadora e o card do POKE ativo no HUD abrem
// exatamente esta janela. Quem quer abrir so escreve no pokeProfileStore.
//
// O cabecalho (ProfileHero, com a sprite gen5 animada) fica FORA do corpo
// trocado pelas abas: se ele fosse remontado a cada clique de aba, a animacao
// do GIF reiniciaria do zero. Ele tambem e a alca de arraste da janela.
import { useEffect, useState } from 'react'
import { CaretLeft, CaretRight } from '@phosphor-icons/react'
import { Painel } from '@/components/game/Painel'
import { ProfileHero, StatDetail, MovesetTable } from '@/components/shared/PokeStatDetail'
import { TypeWeaknessSection } from '@/components/shared/TypeWeaknessSection'
import { usePokeProfileStore, type AbaDoPerfil, type PokeProfileTarget } from '@/stores/pokeProfileStore'
import { usePokeVivo } from '@/hooks/usePokeVivo'
import { GameButton, SegmentedTabs } from '@/components/game/controls'
import { useDeviceMode } from '@/stores/uiStore'
import { cn } from '@/lib/utils'


export function PokeProfileModal() {
  const open = usePokeProfileStore((s) => s.open)
  const close = usePokeProfileStore((s) => s.close)
  if (!open) return null
  // `key` pelo uid: trocar de POKE remonta o corpo inteiro (o vanilla
  // recriava o modal inteiro, entao a aba voltar pra Status vinha de graca) —
  // sem isso um `useEffect` resetando `activeTab` corria DEPOIS do primeiro
  // render com o POKE novo, e a aba antiga piscava na tela por um frame antes
  // de corrigir. Trocar so de ABA (mesmo uid) nao remonta, preserva estado.
  return <PokeProfileModalBody key={open.poke.uid} open={open} close={close} />
}

function PokeProfileModalBody(
  { open, close }: { open: PokeProfileTarget; close: () => void },
) {
  // Quem abriu pode ter pedido uma aba (a Equipe tem botao direto pros
  // golpes); sem pedido, Status, como sempre.
  const [activeTab, setActiveTab] = useState<AbaDoPerfil>(open.aba ?? 'status')
  const { species } = open
  // PH-155 — resolvido UMA VEZ, aqui, e nao dentro de cada filho.
  //
  // `open.poke` e o snapshot que `showProfile` gravou no clique e que nunca
  // mais muda. A correcao anterior tratou isso so dentro da `MovesetTable`, e o
  // resultado foi um modal meio vivo: a tabela de golpes acompanhava o POKE e o
  // cabecalho nao, entao subir de nivel com o perfil aberto deixava o `Lv` no
  // numero antigo ate fechar e reabrir.
  //
  // Resolvendo no pai, os tres filhos (`ProfileHero`, `StatDetail`,
  // `MovesetTable`) recebem a MESMA instancia viva e nao ha como um deles
  // ficar pra tras de novo.
  const poke = usePokeVivo(open.poke)
  const emPe = useDeviceMode().mode === 'compacto'
  const irPara = usePokeProfileStore((s) => s.irPara)
  const total = open.vizinhos?.length ?? 0
  const posicao = open.vizinhos?.findIndex((p) => p.uid === open.poke.uid) ?? -1

  useEffect(() => {
    function aoTeclar(e: KeyboardEvent) {
      const alvo = e.target as HTMLElement | null
      if (alvo?.closest('input, textarea, select')) return
      if (e.key === 'ArrowLeft') irPara(-1, activeTab)
      if (e.key === 'ArrowRight') irPara(1, activeTab)
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [irPara, activeTab])

  const setas = total > 1 && posicao >= 0 && (
    <nav className="flex items-center justify-between gap-[.5em] px-[.7em] pt-[.4em] text-[.85em]" aria-label="Trocar de POKE">
      <GameButton variant="ghost" className="min-h-[36px] min-w-[44px] justify-center" aria-label="POKE anterior"
        disabled={posicao === 0} onClick={() => irPara(-1, activeTab)}><CaretLeft weight="bold" /></GameButton>
      <span className="text-menu-muted">{posicao + 1} de {total}</span>
      <GameButton variant="ghost" className="min-h-[36px] min-w-[44px] justify-center" aria-label="Próximo POKE"
        disabled={posicao === total - 1} onClick={() => irPara(1, activeTab)}><CaretRight weight="bold" /></GameButton>
    </nav>
  )

  return (
    <Painel
      winKey="profile"
      widthEm={30}
      defaultTop="8vh"
      zIndex={46}
      backdropZIndex={45}
      onClose={close}
      title={emPe ? 'Ficha do POKE' : undefined}
      header={<ProfileHero poke={poke} species={species} />}
      subheader={<>{setas}{emPe ? (
        <div className="px-[12px] pt-[10px]">
          <SegmentedTabs<AbaDoPerfil> value={activeTab} onChange={setActiveTab}
            options={[{ value: 'status', label: 'Status' }, { value: 'golpes', label: 'Golpes' }]} />
        </div>
      ) : (
        <div className="flex gap-[.65em] border-b border-menu-line px-[.7em]">
          {(['status', 'golpes'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={cn(
                'cursor-pointer border-b-2 bg-transparent px-[.2em] py-[.4em] font-[inherit] text-[.9em]',
                activeTab === tab
                  ? 'border-menu-brand text-menu-ink'
                  : 'border-transparent text-menu-muted hover:text-menu-ink',
              )}
            >
              {tab === 'status' ? 'Status' : 'Golpes'}
            </button>
          ))}
        </div>
      )}</>}
    >
      {activeTab === 'status' ? (
        <StatDetail poke={poke} weaknessSection={<TypeWeaknessSection species={species} />} />
      ) : (
        <MovesetTable poke={poke} species={species} />
      )}
    </Painel>
  )
}
