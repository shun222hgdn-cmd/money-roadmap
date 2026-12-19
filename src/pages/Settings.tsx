import { CalendarCheck, Download, Flag, Landmark, LogOut, RotateCcw, Upload } from 'lucide-react'
import { useCallback, useState } from 'react'
import { ExportBackupModal, useBackupImport } from '../components/BackupIO'
import { BalanceForm } from '../components/BalanceForm'
import { ResetFlow } from '../components/ResetFlow'
import { Button, Field, Group, ListRow, Modal, MoneyInput, PageHeader, Segmented } from '../components/ui'
import { formatDateJa, formatDateShort } from '../domain/dates'
import { yen } from '../domain/money'
import type { AppData } from '../domain/types'
import { useApp } from '../state/store'

/** 設定 = 計画（目標・最終日）、残高、表示、データ、アカウント */
export function Settings() {
  const { data, update, replace, today, auth, signOut } = useApp()
  const synced = auth === 'ready'
  const [pending, setPending] = useState<AppData | null>(null)
  const [open, setOpen] = useState<'balance' | 'target' | 'end' | 'export' | null>(null)
  const [target, setTarget] = useState<number | null>(data.plan.target)
  const [end, setEnd] = useState(data.plan.endDate)
  const backup = useBackupImport(setPending, (errors) => alert(`読み込めませんでした:\n${errors.join('\n')}`))
  const close = () => setOpen(null)
  const [resetOpen, setResetOpen] = useState(false)
  const closeReset = useCallback(() => setResetOpen(false), [])

  return (
    <div className="space-y-6">
      <PageHeader title="設定" />

      <Group title="計画">
        <ListRow icon={<Flag size={15} />} tone="emerald" label="最終日に残したい金額" value={yen(data.plan.target)} onClick={() => { setTarget(data.plan.target); setOpen('target') }} />
        <ListRow icon={<CalendarCheck size={15} />} tone="navy" label="計画の最終日" value={formatDateJa(data.plan.endDate)} onClick={() => { setEnd(data.plan.endDate); setOpen('end') }} />
      </Group>

      <Group title="残高" footer="銀行アプリの残高をそのまま入れると、今日から先を計算し直します。">
        <ListRow icon={<Landmark size={15} />} tone="navy" label="いまの残高に合わせる" sub={`前回：${formatDateShort(data.balance.date)}に ${yen(data.balance.bank)}`} onClick={() => setOpen('balance')} />
      </Group>

      <Group title="表示">
        <div className="px-4 py-3">
          <Segmented
            value={data.theme}
            onChange={(v) => update((d) => ({ ...d, theme: v }))}
            size="sm"
            options={[
              { value: 'system', label: '端末に合わせる' },
              { value: 'light', label: 'ライト' },
              { value: 'dark', label: 'ダーク' },
            ]}
          />
        </div>
      </Group>

      <Group
        title="データ"
        footer={
          synced
            ? 'ログインした端末どうしで自動で同期します。サーバーに送るのは、この端末で暗号化したデータだけです。この端末のブラウザ内には暗号化せずに保存されます。バックアップのファイルには残高などの個人情報が入るので、パスワードをかけて書き出します。'
            : 'データはこの端末のブラウザにだけ保存されます（暗号化はされていません）。ときどきバックアップしてください。'
        }
      >
        <ListRow icon={<Download size={15} />} tone="slate" label="バックアップを書き出す" sub="パスワードつきのファイル" onClick={() => setOpen('export')} />
        <ListRow icon={<Upload size={15} />} tone="slate" label="バックアップから戻す" onClick={backup.open} />
      </Group>
      {backup.ui}

      <Group>
        {synced && <ListRow icon={<LogOut size={15} />} tone="slate" label="ログアウト" sub="この端末のデータだけ消えます（ほかの端末とサーバーには残る）" onClick={() => confirm('ログアウトしますか？') && void signOut()} />}
        <ListRow
          icon={<RotateCcw size={15} />}
          danger
          label="すべて消して最初から"
          onClick={() => setResetOpen(true)}
        />
      </Group>

      <ResetFlow
        open={resetOpen}
        onClose={closeReset}
        synced={synced}
        onDone={() => {
          setResetOpen(false)
          replace(null, '初期化しました')
        }}
      />
      <ExportBackupModal open={open === 'export'} onClose={close} data={data} today={today} />
      <Modal open={open === 'balance'} onClose={close} title="残高を合わせる">
        <BalanceForm onDone={close} />
      </Modal>
      <Modal open={open === 'target'} onClose={close} title="最終日に残したい金額">
        <div className="space-y-4">
          <MoneyInput value={target} onChange={setTarget} autoFocus className="[&_input]:py-4 [&_input]:text-3xl [&_input]:font-bold" />
          <Button variant="primary" size="lg" className="w-full" disabled={target === null} onClick={() => { if (target !== null) update((d) => ({ ...d, plan: { ...d.plan, target } }), '目標を変えました'); close() }}>
            保存
          </Button>
        </div>
      </Modal>
      <Modal open={open === 'end'} onClose={close} title="計画の最終日">
        <div className="space-y-4">
          <Field label="この日までの計画を立てます">
            <input type="date" className="field" value={end} min={today} onChange={(e) => e.target.value && setEnd(e.target.value)} />
          </Field>
          <Button variant="primary" size="lg" className="w-full" disabled={end <= today} onClick={() => { update((d) => ({ ...d, plan: { ...d.plan, endDate: end } }), '最終日を変えました'); close() }}>
            保存
          </Button>
        </div>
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
