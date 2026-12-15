import { Download, LogOut, RefreshCw, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { BalanceForm } from '../components/BalanceForm'
import { Button, Card, Field, Modal, MoneyInput, Notice, PageHeader, Segmented } from '../components/ui'
import { BACKUP_NOTICE, exportBackup, importJson } from '../domain/backup'
import { formatDateJa } from '../domain/dates'
import { yen } from '../domain/money'
import type { AppData } from '../domain/types'
import { useApp } from '../state/store'
import { download } from '../utils/download'

export function Settings() {
  const { data, update, replace, today, auth, signOut } = useApp()
  const synced = auth === 'ready'
  const fileRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<AppData | null>(null)
  const [balanceOpen, setBalanceOpen] = useState(false)

  const onFile = async (f?: File) => {
    if (!f) return
    const r = importJson(await f.text())
    if (fileRef.current) fileRef.current.value = ''
    if (!r.ok) alert(`読み込めませんでした:\n${r.errors.join('\n')}`)
    else setPending(r.data)
  }

  return (
    <div className="space-y-4">
      <PageHeader title="設定" />

      <Card title="目標">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="最終日に銀行に残したい金額">
            <MoneyInput value={data.plan.target} onChange={(v) => v !== null && update((d) => ({ ...d, plan: { ...d.plan, target: v } }))} />
          </Field>
          <Field label="計画の最終日">
            <input type="date" className="field" value={data.plan.endDate} min={today} onChange={(e) => e.target.value && e.target.value > today && update((d) => ({ ...d, plan: { ...d.plan, endDate: e.target.value } }))} />
          </Field>
        </div>
      </Card>

      <Card title="残高">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {formatDateJa(data.balance.date)}：銀行 {yen(data.balance.bank)}
          {data.balance.cardUnpaid > 0 && `・カード未払い ${yen(data.balance.cardUnpaid)}`}
        </p>
        <Button className="mt-3" onClick={() => setBalanceOpen(true)}>
          <RefreshCw size={14} />
          いまの残高に合わせる
        </Button>
      </Card>

      <Card title="表示">
        <Field label="名前">
          <input className="field" value={data.name} onChange={(e) => update((d) => ({ ...d, name: e.target.value }))} />
        </Field>
        <div className="mt-3">
          <Segmented
            value={data.theme}
            onChange={(v) => update((d) => ({ ...d, theme: v }))}
            options={[
              { value: 'system', label: '端末に合わせる' },
              { value: 'light', label: 'ライト' },
              { value: 'dark', label: 'ダーク' },
            ]}
          />
        </div>
      </Card>

      <Card title="データ">
        {synced ? (
          <Notice tone="info">ログインした端末どうしで自動的に同期します。サーバーには、この端末でパスワードを使って暗号化したデータだけを送ります。この端末のブラウザ内には暗号化せずに保存されます。</Notice>
        ) : (
          <Notice tone="warn">データはこの端末のブラウザにだけ保存され、外部には送信しません（暗号化はされていません）。機種変更などに備えて、ときどきバックアップしてください。</Notice>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={() => confirm(`${BACKUP_NOTICE}\n\n書き出しますか？`) && download(`money-roadmap-backup-${today}.json`, exportBackup(data))}>
            <Download size={14} />
            バックアップ
          </Button>
          <Button onClick={() => fileRef.current?.click()}>
            <Upload size={14} />
            読み込む
          </Button>
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          <Button variant="danger" onClick={() => confirm(synced ? 'すべての端末のデータを削除して最初からやり直しますか？（元に戻せません）' : 'すべてのデータを削除して最初からやり直しますか？（元に戻せません）') && replace(null, '初期化しました')}>
            初期化
          </Button>
        </div>
      </Card>

      {synced && (
        <Card title="ログイン">
          <p className="text-sm text-slate-600 dark:text-slate-300">ログアウトすると、この端末からデータが消えます（ほかの端末とサーバーには残ります）。</p>
          <Button className="mt-3" onClick={() => confirm('ログアウトしますか？') && void signOut()}>
            <LogOut size={14} />
            ログアウト
          </Button>
        </Card>
      )}

      <Modal open={balanceOpen} onClose={() => setBalanceOpen(false)} title="残高を合わせる">
        <BalanceForm onDone={() => setBalanceOpen(false)} />
      </Modal>
      <Modal
        open={pending !== null}
        onClose={() => setPending(null)}
        title="データを置き換えますか？"
        footer={
          <>
            <Button className="flex-1" onClick={() => setPending(null)}>やめる</Button>
            <Button className="flex-1" variant="primary" onClick={() => { replace(pending, '読み込みました'); setPending(null) }}>
              置き換える
            </Button>
          </>
        }
      >
        <p className="text-sm">いまのデータは上書きされます。</p>
      </Modal>
    </div>
  )
}
