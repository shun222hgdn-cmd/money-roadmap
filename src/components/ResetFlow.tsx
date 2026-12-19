import { AlertTriangle, Check, Hand, ShieldAlert, Skull, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../state/store'
import { cx } from './ui'

const WORD = 'すべて消す'
const HOLD_MS = 3000

/**
 * 「すべて消して最初から」の確認。5回、それぞれ違う見た目で確かめる。
 * 1 下から出るシート → 2 中央の赤い警告 → 3 文字を打つ → 4 チェックを全部つける → 5 長押し
 * どこで「やめる」を押しても、すぐ全部閉じる。
 */
export function ResetFlow({ open, onClose, synced, onDone }: { open: boolean; onClose: () => void; synced: boolean; onDone: () => void }) {
  const { data } = useApp()
  const [step, setStep] = useState(1)
  const [word, setWord] = useState('')
  const [checks, setChecks] = useState([false, false, false])

  useEffect(() => {
    if (!open) return
    setStep(1)
    setWord('')
    setChecks([false, false, false])
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!open) return null
  const next = () => setStep((s) => s + 1)
  const where = synced ? 'この端末と、ほかのすべての端末・サーバー' : 'このブラウザ'
  const needed = synced ? 3 : 2

  const body = (() => {
    switch (step) {
      // 1：下から出るシート
      case 1:
        return (
          <div className="absolute inset-x-0 bottom-0 mx-auto max-w-md rounded-t-[28px] bg-white p-6 pb-8 shadow-2xl dark:bg-[#0f1828]">
            <Dots step={1} />
            <div className="mt-4 flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-400/10 dark:text-rose-300">
                <Trash2 size={20} />
              </span>
              <h2 className="text-lg font-bold">本当にすべて消しますか？</h2>
            </div>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">残高・収支・固定費・メモが、全部なくなります。</p>
            <div className="mt-6 grid grid-cols-2 gap-2">
              <button onClick={onClose} className="rounded-2xl bg-slate-100 py-3 text-sm font-semibold dark:bg-white/10">
                やめる
              </button>
              <button onClick={next} className="rounded-2xl bg-rose-600 py-3 text-sm font-semibold text-white">
                消す
              </button>
            </div>
          </div>
        )
      // 2：中央の赤い警告。ボタンの左右を入れ替えて、続けて同じ所を押しても進まないように
      case 2:
        return (
          <div className="absolute inset-0 flex items-center justify-center p-6">
            <div className="w-full max-w-sm rounded-3xl bg-gradient-to-b from-rose-600 to-rose-800 p-6 text-white shadow-2xl ring-1 ring-white/20">
              <Dots step={2} light />
              <ShieldAlert size={40} className="mx-auto mt-4" />
              <h2 className="mt-3 text-center text-xl font-bold">元に戻せません</h2>
              <ul className="mt-4 space-y-1.5 rounded-2xl bg-black/20 p-4 text-sm">
                <li>・固定の収支 {data.fixed.length}件</li>
                <li>・変動の収支 {data.variable.length}件</li>
                <li>・残高・目標・カードの引き落とし額</li>
                {data.memo?.trim() && <li>・メモ</li>}
              </ul>
              <p className="mt-3 text-center text-[13px] text-rose-100">{where}から消えます。</p>
              <div className="mt-5 flex flex-col gap-2">
                <button onClick={onClose} className="rounded-2xl bg-white py-3 text-sm font-bold text-rose-700">
                  やっぱりやめる
                </button>
                <button onClick={next} className="py-2 text-xs font-semibold text-rose-100 underline underline-offset-4">
                  わかったうえで、次へ
                </button>
              </div>
            </div>
          </div>
        )
      // 3：文字を打つ
      case 3:
        return (
          <div className="absolute inset-0 flex items-center justify-center p-6">
            <div className="w-full max-w-sm rounded-3xl border-2 border-dashed border-amber-400 bg-amber-50 p-6 shadow-2xl dark:bg-[#1c1608]">
              <div className="flex items-center justify-between">
                <Dots step={3} />
                <CloseX onClose={onClose} />
              </div>
              <AlertTriangle size={28} className="mt-3 text-amber-500" />
              <h2 className="mt-2 text-lg font-bold text-amber-900 dark:text-amber-100">確認の文字を入れてください</h2>
              <p className="mt-1 text-sm text-amber-800/80 dark:text-amber-200/80">
                下の欄に <b className="rounded bg-amber-200/70 px-1.5 py-0.5 text-amber-900 dark:bg-amber-400/20 dark:text-amber-100">{WORD}</b> と入れます。
              </p>
              <input
                autoFocus
                className="field mt-4 text-center font-bold"
                value={word}
                onChange={(e) => setWord(e.target.value)}
                autoComplete="off"
              />
              <button
                onClick={next}
                disabled={word.trim() !== WORD}
                className="mt-4 w-full rounded-2xl bg-amber-500 py-3 text-sm font-bold text-white transition disabled:opacity-30"
              >
                次へ
              </button>
            </div>
          </div>
        )
      // 4：チェックを全部つける
      case 4: {
        const items = ['必要ならバックアップを書き出した', '元に戻せないとわかっている', ...(synced ? ['ほかの端末からも消えるとわかっている'] : [])]
        const all = checks.slice(0, needed).every(Boolean)
        return (
          <div className="absolute inset-0 flex flex-col bg-slate-50 dark:bg-[#0a101c]">
            <div className="flex items-center justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-2">
              <Dots step={4} />
              <CloseX onClose={onClose} />
            </div>
            <div className="mx-auto w-full max-w-md flex-1 px-5">
              <h2 className="mt-4 text-2xl font-bold">さいごの確認の前に</h2>
              <p className="mt-1 text-sm text-slate-500">ぜんぶにチェックをつけてください。</p>
              <div className="mt-6 space-y-2">
                {items.map((t, i) => (
                  <button
                    key={t}
                    onClick={() => setChecks((c) => c.map((v, j) => (j === i ? !v : v)))}
                    className={cx(
                      'flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 text-left text-sm transition',
                      checks[i] ? 'border-violet-400 bg-violet-50 dark:bg-violet-400/10' : 'border-slate-200 bg-white dark:border-white/10 dark:bg-white/[0.03]',
                    )}
                    aria-pressed={checks[i]}
                  >
                    <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2', checks[i] ? 'border-violet-500 bg-violet-500 text-white' : 'border-slate-300 dark:border-white/20')}>
                      {checks[i] && <Check size={14} strokeWidth={3} />}
                    </span>
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <div className="safe-bottom mx-auto w-full max-w-md px-5 pb-6">
              <button onClick={next} disabled={!all} className="w-full rounded-2xl bg-violet-600 py-3.5 text-sm font-bold text-white transition disabled:opacity-30">
                さいごの確認へ
              </button>
              <button onClick={onClose} className="mt-2 w-full py-2 text-sm font-semibold text-slate-500">
                やめる
              </button>
            </div>
          </div>
        )
      }
      // 5：長押し
      default:
        return <HoldStep onClose={onClose} onDone={onDone} />
    }
  })()

  return createPortal(
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={`すべて消す確認 ${step}/5`}>
      <div className={cx('absolute inset-0', step === 5 ? 'bg-black' : 'bg-slate-950/60 backdrop-blur-sm')} onClick={step === 1 || step === 2 ? onClose : undefined} />
      {body}
    </div>,
    document.body,
  )
}

function HoldStep({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [p, setP] = useState(0)
  const timer = useRef(0)
  const start = useRef(0)
  const stop = () => {
    window.clearInterval(timer.current)
    setP(0)
  }
  const begin = () => {
    window.clearInterval(timer.current)
    start.current = Date.now()
    timer.current = window.setInterval(() => {
      const v = Math.min(1, (Date.now() - start.current) / HOLD_MS)
      setP(v)
      if (v >= 1) {
        window.clearInterval(timer.current)
        onDone()
      }
    }, 30)
  }
  useEffect(() => () => window.clearInterval(timer.current), [])
  const left = Math.ceil((1 - p) * (HOLD_MS / 1000))
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center px-8 text-center text-white">
      <div className="absolute top-[max(1rem,env(safe-area-inset-top))] right-4 left-5 flex items-center justify-between">
        <Dots step={5} light />
        <button onClick={onClose} className="rounded-full p-2 text-white/60 hover:bg-white/10" aria-label="やめる">
          <X size={20} />
        </button>
      </div>
      <Skull size={44} className="text-rose-500" />
      <h2 className="mt-4 text-2xl font-bold">さいごの確認</h2>
      <p className="mt-2 text-sm text-white/60">下のボタンを {HOLD_MS / 1000}秒 押し続けると、すべて消えます。</p>
      <button
        onPointerDown={(e) => {
          try {
            e.currentTarget.setPointerCapture(e.pointerId)
          } catch {
            /* 取れなくても長押しは続ける */
          }
          begin()
        }}
        onPointerUp={stop}
        onPointerCancel={stop}
        onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && begin()}
        onKeyUp={stop}
        onContextMenu={(e) => e.preventDefault()}
        className="relative mt-10 flex h-40 w-40 touch-none select-none items-center justify-center rounded-full"
        aria-label="押し続けてすべて消す"
      >
        <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
          <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="6" />
          <circle cx="50" cy="50" r="46" fill="none" stroke="#f43f5e" strokeWidth="6" strokeLinecap="round" strokeDasharray={2 * Math.PI * 46} strokeDashoffset={2 * Math.PI * 46 * (1 - p)} />
        </svg>
        <span className={cx('flex h-28 w-28 flex-col items-center justify-center rounded-full bg-rose-600 transition', p > 0 && 'scale-95 bg-rose-700')}>
          <Hand size={26} />
          <span className="mt-1 text-xs font-bold">{p > 0 ? `あと${left}秒` : '押し続ける'}</span>
        </span>
      </button>
      <button onClick={onClose} className="mt-10 rounded-full bg-white/10 px-6 py-3 text-sm font-semibold">
        やめる
      </button>
    </div>
  )
}

function Dots({ step, light }: { step: number; light?: boolean }) {
  return (
    <div className="flex items-center gap-1.5" aria-label={`${step}/5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={cx('h-1.5 rounded-full transition-all', i === step ? 'w-5' : 'w-1.5', i <= step ? (light ? 'bg-white' : 'bg-rose-500') : light ? 'bg-white/30' : 'bg-slate-300 dark:bg-white/20')} />
      ))}
      <span className={cx('ml-1 text-[11px] font-semibold', light ? 'text-white/70' : 'text-slate-400')}>{step}/5</span>
    </div>
  )
}

function CloseX({ onClose }: { onClose: () => void }): ReactNode {
  return (
    <button onClick={onClose} className="rounded-full p-1.5 text-slate-400 hover:bg-black/5 dark:hover:bg-white/10" aria-label="やめる">
      <X size={18} />
    </button>
  )
}
