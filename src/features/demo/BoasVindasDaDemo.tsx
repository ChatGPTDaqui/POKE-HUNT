// Primeira tela do jogo depois da demo: o Prof. Carvalho confirma que tudo veio
// junto e passa o bastao para a Jornada do Novato.
import { useIdioma } from '@/features/auth/idioma'
import { useGameStateStore } from '@/stores/gameStateStore'
import { CaixaDeFala } from './CaixaDeFala'
import { TEXTOS_DA_DEMO } from './textos'

export function BoasVindasDaDemo({ aoTerminar }: { aoTerminar: () => void }) {
  const t = TEXTOS_DA_DEMO[useIdioma()]
  const nome = useGameStateStore((s) => s.trainer.name)
  return <CaixaDeFala falas={t.boasVindas(nome)} aoTerminar={aoTerminar} />
}
