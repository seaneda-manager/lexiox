import { NextResponse } from 'next/server';
import { getServerSupabase } from '@/lib/supabase/server';

// 본점(Main Academy). 가맹점별 키오스크 관리는 아직 없다.
export const KIOSK_ORG_ID = '00000000-0000-0000-0000-000000000001';

export async function requireKioskAdmin() {
  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { supabase, denied: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, is_admin')
    .eq('id', user.id)
    .maybeSingle();
  if (!profile?.is_admin && profile?.role !== 'admin') {
    return { supabase, denied: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  }

  return { supabase, denied: null };
}
