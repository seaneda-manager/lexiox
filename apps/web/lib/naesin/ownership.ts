import 'server-only';
import { getUserAndProfile } from '@/lib/getUserAndProfile';
import { getServiceSupabase } from '@/lib/supabase/service';

/**
 * 내신 콘텐츠 소유 규칙
 * - organization_id 가 비어 있으면 본사 콘텐츠, 있으면 그 학원이 만든 것.
 * - 본사(admin·hq_staff)는 전부 열람·수정, 선생님·원장은 본사 것은 읽기만, 자기 학원 것은 수정.
 */
export type PrepActor = { userId: string; role: string; orgId: string | null; isHq: boolean };

const STAFF = new Set(['admin', 'hq_staff', 'teacher', 'franchisee']);
const chunk = <T,>(list: T[], n = 100) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, (i + 1) * n));

export async function getPrepActor(): Promise<PrepActor | null> {
  const { user, profile } = await getUserAndProfile();
  const role = (profile as { role?: string } | null)?.role;
  if (!user || !role || !STAFF.has(role)) return null;
  const { data } = await getServiceSupabase().from('profiles').select('org_id').eq('id', user.id).maybeSingle();
  return { userId: user.id, role, orgId: ((data as { org_id?: string | null } | null)?.org_id ?? null), isHq: role === 'admin' || role === 'hq_staff' };
}

/** 이 사람이 수정할 수 있는 지문만 골라 돌려준다 */
export async function editablePassageIds(actor: PrepActor, ids: string[]): Promise<string[]> {
  if (actor.isHq) return ids;
  if (!actor.orgId) return [];
  const out: string[] = [];
  for (const part of chunk(ids)) {
    const { data } = await getServiceSupabase().from('hi_naesin_passages').select('id').in('id', part).eq('organization_id', actor.orgId);
    for (const r of data ?? []) out.push((r as { id: string }).id);
  }
  return out;
}

export async function canEditPassage(actor: PrepActor, id: string): Promise<boolean> {
  return (await editablePassageIds(actor, [id])).length === 1;
}

export async function canEditUnit(actor: PrepActor, id: string): Promise<boolean> {
  if (actor.isHq) return true;
  if (!actor.orgId) return false;
  const { data } = await getServiceSupabase().from('middle_naesin_units').select('id').eq('id', id).eq('organization_id', actor.orgId).maybeSingle();
  return !!data;
}

export const NOT_EDITABLE = '본사 콘텐츠는 읽기만 할 수 있습니다. 우리 학원 지문만 수정할 수 있어요.';
