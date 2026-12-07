import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { useSecureStorage } from '@/hooks/useSecureStorage'

export type UiTheme = 'light' | 'dark'
// v2 (06/12/2026, pedido do dono): o tema CLARO virou o oficial. A chave nova
// faz todo mundo comecar no claro uma vez — a v1 guardava 'dark' ate pra quem
// nunca escolheu nada, porque o provider grava o tema ao montar. Quem quiser o
// escuro escolhe de novo em Configuracoes, e a escolha fica salva aqui.
export const UI_THEME_STORAGE_KEY = 'poke-hunt:ui-theme:v2'
const ThemeContext = createContext<{ theme: UiTheme; setTheme: (theme: UiTheme) => void } | null>(null)

/** Só altera tokens CSS. Canvas, partida e árvore de menus não são recriados. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const { getItem, setItem } = useSecureStorage()
  const [theme, setTheme] = useState<UiTheme>(() => getItem(UI_THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light')

  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.uiTheme = theme
    root.classList.toggle('dark', theme === 'dark')
    root.style.colorScheme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#15181d' : '#f5ecd5')
  }, [theme])

  useEffect(() => { setItem(UI_THEME_STORAGE_KEY, theme) }, [theme, setItem])
  const value = useMemo(() => ({ theme, setTheme }), [theme])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useUiTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useUiTheme requer ThemeProvider')
  return context
}
