import 'server-only';
import { getUserAndProfile } from '@/lib/getUserAndProfile';

/** 선생님/관리자만. 아니면 throw */
export async function requireStaff() {
  const { user, profile } = await getUserAndProfile();
  if (!user || (profile?.role !== 'admin' && profile?.role !== 'teacher')) {
    throw new Error('선생님/관리자만 사용할 수 있습니다.');
  }
  return user;
}
