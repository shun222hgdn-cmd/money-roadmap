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
  if (auth === 'signedOut' || auth === 'mfa') return <Login />
  if (!data) return <Setup />
  const page = NAV.find((n) => n.route === route)!

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 bg-[#f4f7fb]/70 backdrop-blur-xl dark:bg-[#0a101c]/70">
        <div className="mx-auto flex max-w-md items-center gap-2.5 px-5 py-3.5">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="h-8 w-8 rounded-xl shadow-sm" />
          <span className="text-[17px] font-bold tracking-tight text-navy-900 dark:text-white">Money Roadmap</span>
          <div className="ml-auto flex items-center gap-1">
            {auth === 'ready' && <SyncBadge state={sync} onRetry={syncNow} />}
            {/* 下のタブは最小限。収支の一覧と設定はここから */}
            {NAV.filter((n) => n.route === 'records' || n.route === 'settings').map((n) => (
              <a
                key={n.route}
                href={`#/${n.route}`}
                aria-label={n.label}
                title={n.label}
                aria-current={route === n.route ? 'page' : undefined}
                className={cx(
                  'flex h-9 w-9 items-center justify-center rounded-xl transition',
                  route === n.route ? 'bg-navy-100 text-navy-800 dark:bg-white/10 dark:text-white' : 'text-slate-400 hover:bg-slate-200/60 hover:text-slate-600 dark:hover:bg-white/5 dark:hover:text-slate-200',
                )}
              >
                {n.icon}
              </a>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-md px-4 pt-3 pb-36">
        {saveError && <div className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">保存に失敗しました。バックアップを書き出してください。</div>}
        {page.page()}
      </main>

      {/* 下部タブと追加ボタン（PCも同じ） */}
      <nav className="safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-3">
        <div className="pointer-events-auto mx-auto grid max-w-[280px] grid-cols-3 items-center rounded-[26px] border border-slate-200/70 bg-white/80 px-1.5 py-1.5 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.35)] backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#111b2e]/80 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_16px_40px_-12px_rgba(0,0,0,0.8)]">
          <Tab n={NAV.find((n) => n.route === 'home')!} active={route === 'home'} />
          <div className="flex justify-center">
            <button onClick={() => setAdding(true)} aria-label="収支を追加" className="flex h-[52px] w-[52px] items-center justify-center rounded-[20px] bg-gradient-to-b from-emerald-400 to-emerald-600 text-white shadow-[0_8px_20px_-6px_rgba(5,150,105,0.7),inset_0_1px_0_rgba(255,255,255,0.3)] transition active:scale-95">
              <Plus size={26} strokeWidth={2.5} />
            </button>
          </div>
          <Tab n={NAV.find((n) => n.route === 'months')!} active={route === 'months'} />
        </div>
      </nav>

      <Modal open={adding} onClose={() => setAdding(false)} title="収支を追加">
        {adding && <ItemForm target={{ type: 'variable' }} onDone={() => setAdding(false)} />}
      </Modal>

      <div className="pointer-events-none fixed inset-x-0 bottom-28 z-[60] flex flex-col items-center gap-2">
        {toasts.map((t) => (
          <div key={t.id} role="status" className="rounded-full bg-navy-900/95 px-4 py-2 text-sm font-medium text-white shadow-lg backdrop-blur dark:bg-navy-600/95">
            {t.text}
          </div>
        ))}
      </div>
    </div>
  )
}

function Tab({ n, active }: { n: (typeof NAV)[number]; active: boolean }) {
  return (
    <a href={`#/${n.route}`} aria-current={active ? 'page' : undefined} className={cx('mx-0.5 flex flex-col items-center gap-0.5 rounded-[20px] py-2 text-[10px] font-semibold transition', active ? 'bg-navy-50 text-navy-800 dark:bg-white/[0.08] dark:text-white' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200')}>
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
    <button onClick={onRetry} className={cx('inline-flex items-center gap-1 rounded-full bg-white/60 px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset ring-slate-200/70 dark:bg-white/[0.04] dark:ring-white/[0.08]', m.cls)} title="今すぐ同期">
      {m.icon}
      {m.text}
    </button>
  )
}
