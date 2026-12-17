import 'server-only';
import { getServerSupabase } from '@/lib/supabase/server';

export async function getStaffId(): Promise<string | null> {
  const supabase = await getServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
  const role = (data as { role?: string } | null)?.role;
  return role === 'admin' || role === 'teacher' ? user.id : null;
}
