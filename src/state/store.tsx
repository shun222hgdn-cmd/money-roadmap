import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { todayJST } from '../domain/dates'
import { forecast, type Forecast } from '../domain/engine'
import type { AppData } from '../domain/types'
import { storage } from '../storage/storage'

interface Store {
  data: AppData | null
  today: string
  fc: Forecast | null
  update: (fn: (d: AppData) => AppData, message?: string) => void
  replace: (d: AppData | null, message?: string) => void
  toast: (text: string) => void
  toasts: { id: number; text: string }[]
  saveError: boolean
}

const Ctx = createContext<Store | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData | null>(() => storage.load())
  const [today, setToday] = useState(() => todayJST())
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([])
  const [saveError, setSaveError] = useState(false)
  const seq = useRef(0)

  useEffect(() => {
    const t = setInterval(() => setToday(todayJST()), 60_000)
    return () => clearInterval(t)
  }, [])

  // 変更のたびに自動保存
  useEffect(() => {
    if (!data) return
    try {
      storage.save(data)
      setSaveError(false)
    } catch {
      setSaveError(true)
    }
  }, [data])

  const toast = useCallback((text: string) => {
    const id = ++seq.current
    setToasts((t) => [...t, { id, text }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800)
  }, [])

  const update = useCallback(
    (fn: (d: AppData) => AppData, message?: string) => {
      setData((d) => (d ? { ...fn(d), updatedAt: new Date().toISOString() } : d))
      if (message) toast(message)
    },
    [toast],
  )

  const replace = useCallback(
    (d: AppData | null, message?: string) => {
      if (d === null) storage.clear()
      setData(d)
      if (message) toast(message)
    },
    [toast],
  )

  const fc = useMemo(() => (data ? forecast(data, today) : null), [data, today])

  useEffect(() => {
    const theme = data?.theme ?? 'system'
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && mq.matches))
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [data?.theme])

  return <Ctx.Provider value={{ data, today, fc, update, replace, toast, toasts, saveError }}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('AppProvider がありません')
  return s
}

export function useApp() {
  const s = useStore()
  if (!s.data || !s.fc) throw new Error('データが未設定です')
  return { ...s, data: s.data, fc: s.fc }
}
