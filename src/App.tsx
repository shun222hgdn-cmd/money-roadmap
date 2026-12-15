import { CalendarRange, Cloud, CloudOff, House, List, LoaderCircle, Plus, Settings as Cog } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { ItemForm } from './components/ItemForm'
import { Modal, cx } from './components/ui'
import { Home } from './pages/Home'
import { Login } from './pages/Login'
import { Months } from './pages/Months'
import { Records } from './pages/Records'
import { Settings } from './pages/Settings'
import { Setup } from './pages/Setup'
import { useStore } from './state/store'

type Route = 'home' | 'records' | 'months' | 'settings'

const NAV: { route: Route; label: string; icon: ReactNode; page: () => ReactNode }[] = [
  { route: 'home', label: 'ホーム', icon: <House size={20} />, page: () => <Home /> },
  { route: 'records', label: '収支', icon: <List size={20} />, page: () => <Records /> },
  { route: 'months', label: '月ごと', icon: <CalendarRange size={20} />, page: () => <Months /> },
  { route: 'settings', label: '設定', icon: <Cog size={20} />, page: () => <Settings /> },
]

function useRoute(): Route {
  const read = () => {
    const r = location.hash.replace('#/', '') as Route
    return NAV.some((n) => n.route === r) ? r : 'home'
  }
  const [route, setRoute] = useState<Route>(read)
  useEffect(() => {
    const on = () => {
      setRoute(read())
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

export default function App() {
  const { data, toasts, saveError, auth, sync, syncNow } = useStore()
  const route = useRoute()
  const [adding, setAdding] = useState(false)
  if (auth === 'checking')
    return (
      <div className="flex min-h-dvh items-center justify-center text-slate-400">
        <LoaderCircle className="animate-spin" />
      </div>
    )
  if (auth === 'signedOut') return <Login />
  if (!data) return <Setup />
  const page = NAV.find((n) => n.route === route)!

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-[#f6f8fb]/85 backdrop-blur dark:border-white/5 dark:bg-[#0b1220]/85">
        <div className="mx-auto flex max-w-4xl items-center gap-2 px-4 py-3">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="h-7 w-7" />
          <span className="font-bold tracking-tight text-navy-900 dark:text-white">Money Roadmap</span>
          {auth === 'ready' && <SyncBadge state={sync} onRetry={syncNow} />}
          <nav className="ml-auto hidden gap-1 sm:flex">
            {NAV.map((n) => (
              <a key={n.route} href={`#/${n.route}`} className={cx('rounded-xl px-3 py-1.5 text-sm font-medium', route === n.route ? 'bg-navy-800 text-white dark:bg-navy-500' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10')}>
                {n.label}
              </a>
            ))}
            <button onClick={() => setAdding(true)} className="ml-2 inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-500">
              <Plus size={16} />
              追加
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-5 pb-32 sm:pb-12">
        {saveError && <div className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">保存に失敗しました。バックアップを書き出してください。</div>}
        {page.page()}
      </main>

      {/* スマホ: 片手で押せる下部タブと追加ボタン */}
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/80 bg-white/95 backdrop-blur sm:hidden dark:border-white/5 dark:bg-[#0d1626]/95">
        <div className="grid grid-cols-5 items-end px-2">
          {NAV.slice(0, 2).map((n) => <Tab key={n.route} n={n} active={route === n.route} />)}
          <div className="flex justify-center">
            <button onClick={() => setAdding(true)} aria-label="収支を追加" className="-mt-6 mb-1 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 active:scale-95">
              <Plus size={26} />
            </button>
          </div>
          {NAV.slice(2).map((n) => <Tab key={n.route} n={n} active={route === n.route} />)}
        </div>
      </nav>

      <Modal open={adding} onClose={() => setAdding(false)} title="収支を追加">
        {adding && <ItemForm target={{ type: 'variable' }} onDone={() => setAdding(false)} />}
      </Modal>

      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 sm:bottom-6">
        {toasts.map((t) => (
          <div key={t.id} role="status" className="rounded-full bg-navy-900 px-4 py-2 text-sm font-medium text-white shadow-lg dark:bg-navy-600">
            {t.text}
          </div>
        ))}
      </div>
    </div>
  )
}

function Tab({ n, active }: { n: (typeof NAV)[number]; active: boolean }) {
  return (
    <a href={`#/${n.route}`} className={cx('flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold', active ? 'text-navy-800 dark:text-white' : 'text-slate-400')}>
      {n.icon}
      {n.label}
    </a>
  )
}

function SyncBadge({ state, onRetry }: { state: 'synced' | 'saving' | 'offline' | 'error'; onRetry: () => void }) {
  const m = {
    synced: { icon: <Cloud size={14} />, text: '同期済み', cls: 'text-slate-400' },
    saving: { icon: <LoaderCircle size={14} className="animate-spin" />, text: '保存中', cls: 'text-slate-400' },
    offline: { icon: <CloudOff size={14} />, text: 'オフライン', cls: 'text-amber-600' },
    error: { icon: <CloudOff size={14} />, text: '同期できません（再試行）', cls: 'text-rose-600' },
  }[state]
  return (
    <button onClick={onRetry} className={cx('ml-1 inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[11px] font-medium', m.cls)} title="今すぐ同期">
      {m.icon}
      {m.text}
    </button>
  )
}
