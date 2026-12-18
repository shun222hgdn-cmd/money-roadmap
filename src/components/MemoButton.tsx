import { NotebookPen } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useApp } from '../state/store'
import { Modal, cx } from './ui'

/** ホーム右上のメモ。なんでも気軽に書ける。書いたそばから保存（少し待ってからまとめて） */
export function MemoButton() {
  const { data, update } = useApp()
  const saved = data.memo ?? ''
  const [open, setOpen] = useState(false)
  const [text, setText] = useState(saved)
  const timer = useRef<number | undefined>(undefined)

  const save = (v: string) => {
    window.clearTimeout(timer.current)
    if (v !== (data.memo ?? '')) update((d) => ({ ...d, memo: v }))
  }
  const change = (v: string) => {
    setText(v)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => save(v), 600)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const openMemo = () => {
    setText(saved) // ほかの端末で書いた最新の内容から始める
    setOpen(true)
  }
  const close = () => {
    save(text)
    setOpen(false)
  }

  return (
    <>
      <button
        type="button"
        onClick={openMemo}
        aria-label="メモ"
        title="メモ"
        className="relative flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-200/60 hover:text-slate-700 active:scale-95 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-slate-200"
      >
        <NotebookPen size={18} />
        {saved.trim() && <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-[#f4f7fb] dark:ring-[#0a101c]" />}
      </button>
      <Modal open={open} onClose={close} title="メモ">
        <textarea
          value={text}
          onChange={(e) => change(e.target.value)}
          autoFocus
          rows={12}
          maxLength={5000}
          placeholder="なんでも気軽に。買いたいもの、来月の予定、気づいたこと…"
          className={cx('field min-h-[45dvh] w-full resize-none !py-3 text-[15px] leading-relaxed')}
        />
        <div className="mt-2 flex justify-between text-[11px] text-slate-400">
          <span>自動で保存・同期します</span>
          <span className="num">{text.length} / 5000</span>
        </div>
      </Modal>
    </>
  )
}
