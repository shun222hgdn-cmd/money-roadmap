import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { todayJST } from '../domain/dates'
import { forecast, type Forecast } from '../domain/engine'
import type { AppData } from '../domain/types'
import { storage } from '../storage/storage'
import { decrypt, deriveKey, encrypt, exportKey, importKey } from '../sync/crypto'
import { syncOnce } from '../sync/engine'
import { pull, push, removeRemote, sb, syncEnabled, toEmail } from '../sync/remote'

/** local=同期なしのビルド / checking=確認中 / signedOut=要ログイン / ready=使える */
export type AuthState = 'local' | 'checking' | 'signedOut' | 'ready'
export type SyncState = 'synced' | 'saving' | 'offline' | 'error'

interface Store {
  data: AppData | null
  today: string
  fc: Forecast | null
  update: (fn: (d: AppData) => AppData, message?: string) => void
  replace: (d: AppData | null, message?: string) => void
  toast: (text: string) => void
  toasts: { id: number; text: string }[]
  saveError: boolean
  auth: AuthState
  sync: SyncState
  signIn: (id: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
  syncNow: () => void
}

const Ctx = createContext<Store | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData | null>(() => storage.load())
  const [today, setToday] = useState(() => todayJST())
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([])
  const [saveError, setSaveError] = useState(false)
  const [auth, setAuth] = useState<AuthState>(syncEnabled ? 'checking' : 'local')
  const [sync, setSync] = useState<SyncState>('synced')
  const seq = useRef(0)
  const dataRef = useRef(data)
  const keyRef = useRef<CryptoKey | null>(null)
  const userRef = useRef<string | null>(null)
  const busy = useRef(false)
  const again = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const toast = useCallback((text: string) => {
    const id = ++seq.current
    setToasts((t) => [...t, { id, text }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800)
  }, [])

  useEffect(() => {
    const t = setInterval(() => setToday(todayJST()), 60_000)
    return () => clearInterval(t)
  }, [])

  // 端末内には変更のたびに保存
  useEffect(() => {
    dataRef.current = data
    if (!data) return
    try {
      storage.save(data)
      setSaveError(false)
    } catch {
      setSaveError(true)
    }
  }, [data])

  // ---- 同期 ----
  const meta = () => storage.meta() ?? { userId: userRef.current ?? '', version: 0, dirty: false }

  /** サーバーと突き合わせる：新しい方を採用し、手元が新しければ送る */
  const runSync = useCallback(async () => {
    if (!keyRef.current || !userRef.current) return
    if (busy.current) {
      again.current = true
      return
    }
    busy.current = true
    try {
      const key = keyRef.current
      const uid = userRef.current
      await syncOnce({
        pull,
        push,
        encrypt: (t) => encrypt(key, t),
        decrypt: (p) => decrypt(key, p),
        getLocal: () => dataRef.current,
        setLocal: (d) => {
          dataRef.current = d
          setData(d)
        },
        getMeta: () => meta(),
        setMeta: (m) => storage.setMeta({ userId: uid, ...m }),
        onSaving: () => setSync('saving'),
      })
      setSync('synced')
    } catch (e) {
      console.error(e)
      setSync(navigator.onLine ? 'error' : 'offline')
    } finally {
      busy.current = false
      if (again.current) {
        again.current = false
        void runSync()
      }
    }
  }, [])

  const scheduleSync = useCallback(() => {
    if (!keyRef.current) return
    storage.setMeta({ ...meta(), dirty: true })
    setSync('saving')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => void runSync(), 700)
  }, [runSync])

  // 起動時：ログイン状態と鍵を確認
  useEffect(() => {
    if (!sb) return
    let alive = true
    ;(async () => {
      const { data: s } = await sb.auth.getSession()
      const k = storage.key()
      const uid = s.session?.user.id
      if (!alive) return
      if (!uid || !k || storage.meta()?.userId !== uid) {
        setAuth('signedOut')
        return
      }
      keyRef.current = await importKey(k)
      userRef.current = uid
      setAuth('ready')
      void runSync()
    })()
    return () => {
      alive = false
    }
  }, [runSync])

  // ほかの端末の変更を取り込む：画面に戻ったとき・オンラインになったとき・1分ごと
  useEffect(() => {
    if (auth !== 'ready') return
    const on = () => document.visibilityState === 'visible' && void runSync()
    document.addEventListener('visibilitychange', on)
    window.addEventListener('online', on)
    const t = setInterval(on, 60_000)
    return () => {
      document.removeEventListener('visibilitychange', on)
      window.removeEventListener('online', on)
      clearInterval(t)
    }
  }, [auth, runSync])

  const signIn = useCallback(
    async (id: string, password: string) => {
      if (!sb) return '同期が設定されていません'
      const { data: s, error } = await sb.auth.signInWithPassword({ email: toEmail(id), password })
      if (error || !s.user) return 'ID かパスワードが違います'
      const key = await deriveKey(password, `money-roadmap:${s.user.id}`)
      const prev = storage.meta()
      if (prev && prev.userId !== s.user.id) {
        // 別のユーザーのデータは持ち越さない
        storage.clear()
        dataRef.current = null
        setData(null)
      }
      try {
        const row = await pull()
        if (row) await decrypt(key, row.payload)
      } catch {
        await sb.auth.signOut()
        return 'データを復号できませんでした（パスワードを変えた場合は、前のパスワードが必要です）'
      }
      keyRef.current = key
      userRef.current = s.user.id
      storage.setKey(await exportKey(key))
      // 手元にデータがあれば（ログイン前に使っていた分）未送信として扱う
      storage.setMeta({ userId: s.user.id, version: prev?.userId === s.user.id ? prev.version : 0, dirty: dataRef.current !== null })
      setAuth('ready')
      await runSync()
      return null
    },
    [runSync],
  )

  const signOut = useCallback(async () => {
    clearTimeout(timer.current)
    await sb?.auth.signOut()
    keyRef.current = null
    userRef.current = null
    storage.setKey(null)
    storage.setMeta(null)
    storage.clear()
    dataRef.current = null
    setData(null)
    setAuth('signedOut')
  }, [])

  const update = useCallback(
    (fn: (d: AppData) => AppData, message?: string) => {
      setData((d) => {
        const next = d ? { ...fn(d), updatedAt: new Date().toISOString() } : d
        dataRef.current = next
        return next
      })
      scheduleSync()
      if (message) toast(message)
    },
    [toast, scheduleSync],
  )

  const replace = useCallback(
    (d: AppData | null, message?: string) => {
      const next = d ? { ...d, updatedAt: new Date().toISOString() } : null
      if (next === null) {
        storage.clear()
        if (keyRef.current) {
          // 初期化はすべての端末から消す
          void removeRemote().then(() => storage.setMeta({ ...meta(), version: 0, dirty: false }))
        }
      }
      dataRef.current = next
      setData(next)
      if (next) scheduleSync()
      if (message) toast(message)
    },
    [toast, scheduleSync],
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

  const syncNow = useCallback(() => void runSync(), [runSync])

  return (
    <Ctx.Provider value={{ data, today, fc, update, replace, toast, toasts, saveError, auth, sync, signIn, signOut, syncNow }}>
      {children}
    </Ctx.Provider>
  )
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
