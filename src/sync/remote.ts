/**
 * Supabase との通信。VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY が無いビルドでは同期なし（端末内のみ）。
 * テーブル money_roadmap: 1ユーザー1行。payload は暗号文、version で上書き競合を検出する。
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const sb: SupabaseClient | null = url && anon ? createClient(url, anon) : null
export const syncEnabled = sb !== null

/** 「shun」のような ID はメールアドレスの形に変える */
export const toEmail = (id: string) => (id.includes('@') ? id.trim() : `${id.trim().toLowerCase()}@money-roadmap.invalid`)

export interface RemoteRow {
  payload: string
  version: number
}

export async function pull(): Promise<RemoteRow | null> {
  const { data, error } = await sb!.from('money_roadmap').select('payload, version').maybeSingle()
  if (error) throw error
  return data
}

/** base と同じ version のときだけ書き込む。ほかの端末が先に保存していたら 'conflict' */
export async function push(payload: string, base: number): Promise<'ok' | 'conflict'> {
  const next = base + 1
  if (base === 0) {
    const { error } = await sb!.from('money_roadmap').insert({ payload, version: next })
    if (error?.code === '23505') return 'conflict'
    if (error) throw error
    return 'ok'
  }
  const { data, error } = await sb!
    .from('money_roadmap')
    .update({ payload, version: next, updated_at: new Date().toISOString() })
    .eq('version', base)
    .select('version')
  if (error) throw error
  return data.length ? 'ok' : 'conflict'
}

export async function removeRemote() {
  const { error } = await sb!.from('money_roadmap').delete().not('version', 'is', null)
  if (error) throw error
}
