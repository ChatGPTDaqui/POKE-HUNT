// O chat do celular em pé: uma tela, aberta pelo botão do campo. A conversa, o
// rascunho e a aba vivem nas stores, então fechar não perde nada.
import { AbaCapturas } from '@/components/toasts/AbaCapturas'
import { AbaDicas } from '@/components/toasts/AbaDicas'
import { AbaRecados } from '@/components/toasts/AbaRecados'
import { AbaMundo, LinhasDaAba, PontoDaAba, TABS } from '@/components/toasts/ChatLog'
import { useUiStore } from '@/stores/uiStore'
import { TelaMovel } from './TelaMovel'

export function ChatEmTela() {
  const aberto = useUiStore((s) => s.chatEmTela)
  const abaGuardada = useUiStore((s) => s.chatTab)
  const setAba = useUiStore((s) => s.setChatTab)
  if (!aberto) return null
  const aba = abaGuardada === 'sistema' ? 'log' : abaGuardada
  return (
    <TelaMovel winKey="chat" zIndex={33} title="Chat" onClose={() => useUiStore.getState().setChatEmTela(false)}
      bodyClassName="celular-chat journey-chat flex flex-col overflow-hidden"
      subheader={(
        <div className="celular-seg">
          {TABS.map((t) => (
            <button key={t.key} type="button" aria-pressed={aba === t.key} onClick={() => setAba(t.key)}>{t.label}<PontoDaAba aba={t.key} /></button>
          ))}
        </div>
      )}
    >
      {aba === 'mundo' ? <AbaMundo /> : aba === 'trade' ? <AbaMundo canal="comercio" /> : aba === 'recados' ? <AbaRecados /> : aba === 'capturas' ? <AbaCapturas /> : aba === 'dicas' ? <AbaDicas /> : <LinhasDaAba tab={aba} />}
    </TelaMovel>
  )
}
