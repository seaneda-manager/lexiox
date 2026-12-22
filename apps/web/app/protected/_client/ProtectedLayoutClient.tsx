'use client';

import { ReactNode, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import TopbarClient from '@/components/dashboard/TopbarClient';
import SidebarClient from '@/components/dashboard/SidebarClient';
import StudentTopNav from '@/components/dashboard/StudentTopNav';
import SidebarProfile from '@/components/dashboard/SidebarProfile';
import MobileLexioxTabBar from '@/components/dashboard/MobileLexioxTabBar';
import PWAInstallBanner from '@/components/PWAInstallBanner';
import { isExamRoute } from '@/lib/utils/examRoute';
import type { AppRole } from '@/lib/auth/permissions';
import type { ViewAs } from '@/lib/auth/viewAs';

type Role = AppRole;
type Program = 'gap' | 'toefl' | 'lexiox' | null;

type Props = {
  children: ReactNode;
  email: string;
  /** 화면(메뉴)에 적용되는 역할 — Super 의 역할 미리보기 중이면 미리보기 역할 */
  role: Role;
  /** 진짜 계정 역할 */
  actualRole: Role;
  viewAs: ViewAs | null;
  permissions: string[];
  program: Program;
  avatarUrl: string | null;
  fullName: string | null;
  showMobileTabBar: boolean;
  hasHiNaesin: boolean;
  hasMiddleNaesin: boolean;
  track?: 'hi_naesin' | 'middle' | 'jr' | null;
  hasToefl?: boolean;
};

export default function ProtectedLayoutClient({
  children,
  email,
  role,
  actualRole,
  viewAs,
  permissions,
  program,
  avatarUrl,
  fullName,
  showMobileTabBar,
  hasHiNaesin,
  hasMiddleNaesin,
  track = null,
  hasToefl = false,
}: Props) {
  const pathname = usePathname();
  const examRoute = isExamRoute(pathname);

  // 사이드바 접힘 상태를 여기서 소유한다 — SidebarClient 내부 state였을 때는 프로필 카드가
  // 접힘 여부를 전혀 몰라서, 시험/드릴 화면(사이드바가 자동으로 아이콘 폭으로 줄어드는 곳)에서
  // 프로필 카드만 원래 크기 그대로 남아 본문 위를 덮는 문제가 있었다.
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (examRoute) setCollapsed(true);
  }, [examRoute]);

  useEffect(() => {
    const handler = () => setCollapsed((v) => !v);
    document.addEventListener('toggle-sidebar', handler);
    return () => document.removeEventListener('toggle-sidebar', handler);
  }, []);

  // Hide sidebar and topbar for test/assignment routes
  const isFullscreenTest = /\/(updated-reading|updated-writing|updated-listening|updated-speaking|reading|listening|speaking|writing|speaking-2026).*(test|assignments)/.test(pathname) || /\/updated-(reading|writing)\/study\/./.test(pathname) || /\/updated-(reading|listening)\/study$/.test(pathname);

  if (isFullscreenTest) {
    return <>{children}</>;
  }

  // 학생 계정은 사이드바 대신 상단 메뉴를 쓴다 (선생님·관리자는 그대로)
  const studentTopNav = role === 'student';

  const asideWidthClass = collapsed
    ? examRoute ? 'w-0 border-0 overflow-hidden' : 'w-14'
    : 'w-60';

  return (
    <div className="h-screen overflow-hidden grid grid-rows-[auto_1fr] bg-neutral-50 text-neutral-900" suppressHydrationWarning>
      <div className="relative z-30">
        <TopbarClient
          email={email}
          role={actualRole}
          viewAs={viewAs}
          navSlot={
            studentTopNav ? (
              <StudentTopNav program={program} track={track} hasToefl={hasToefl} hasHiNaesin={hasHiNaesin} hasMiddleNaesin={hasMiddleNaesin} />
            ) : undefined
          }
        />
      </div>
      <div className={studentTopNav ? 'grid grid-cols-1 min-h-0' : 'grid grid-cols-[auto_1fr] min-h-0'}>
        {!studentTopNav && (
        <aside
          className={[
            'hidden md:flex md:flex-col h-full min-h-0 bg-neutral-50 border-r border-neutral-200/70 transition-all duration-300',
            asideWidthClass,
          ].join(' ')}
        >
          <div className="flex-1 min-h-0 overflow-hidden">
            <SidebarClient key={role} role={role} permissions={permissions} program={program} track={track} hasToefl={hasToefl} hasHiNaesin={hasHiNaesin} hasMiddleNaesin={hasMiddleNaesin} collapsed={collapsed} />
          </div>
          {!collapsed && (
            <div className="shrink-0">
              <SidebarProfile
                name={fullName ?? email}
                avatarUrl={avatarUrl}
                guideHref={undefined /* 학생 이용 안내는 상단 메뉴(기록·연습)에 있다 */}
              />
            </div>
          )}
        </aside>
        )}
        <main
          className={[
            'min-h-0 overflow-y-auto p-4 md:p-6',
            showMobileTabBar ? 'pb-20 md:pb-6' : '',
          ].join(' ')}
        >
          {children}
        </main>
      </div>
      {showMobileTabBar && <MobileLexioxTabBar />}
      <PWAInstallBanner />
    </div>
  );
}
