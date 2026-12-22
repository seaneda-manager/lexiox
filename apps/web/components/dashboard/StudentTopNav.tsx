'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  buildStudentTopNav,
  studentItemMatches,
  type StudentNavItem,
  type StudentProgramInput,
} from './studentNav';

const SKILL_TEXT: Record<string, string> = {
  reading: 'text-blue-600',
  listening: 'text-violet-600',
  speaking: 'text-orange-500',
  writing: 'text-teal-600',
};

type Props = {
  program: StudentProgramInput['program'];
  track: StudentProgramInput['track'];
  hasToefl: boolean;
  hasHiNaesin: boolean;
  hasMiddleNaesin: boolean;
};

/**
 * 학생 계정 상단 메뉴. 사이드바 대신 쓰며, 탭에 마우스를 올리면(또는 누르면/Tab 으로 가면) 아래로 펼쳐진다.
 * 메뉴 내용은 studentNav.ts 한 곳에서 만든다.
 */
export default function StudentTopNav({ program, track, hasToefl, hasHiNaesin, hasMiddleNaesin }: Props) {
  const pathname = usePathname() ?? '/';
  const [openKey, setOpenKey] = useState<string | null>(null);
  const rootRef = useRef<HTMLElement | null>(null);

  const groups = useMemo(
    () => buildStudentTopNav({ program, track, hasToefl, hasHiNaesin, hasMiddleNaesin }),
    [program, track, hasToefl, hasHiNaesin, hasMiddleNaesin],
  );

  // 현재 화면에 해당하는 항목: 가장 긴 경로가 일치하는 하나만
  const activeHref = useMemo(() => {
    let best: StudentNavItem | null = null;
    for (const g of groups) {
      for (const c of g.columns) {
        for (const it of c.items) {
          if (it.href.includes('?')) continue;
          if (studentItemMatches(it, pathname) && (!best || it.href.length > best.href.length)) best = it;
        }
      }
    }
    return best?.href ?? null;
  }, [groups, pathname]);

  // 이동하면 닫기, 바깥을 누르거나 Esc 로도 닫기
  useEffect(() => setOpenKey(null), [pathname]);
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpenKey(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenKey(null);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <nav ref={rootRef} aria-label="학생 메뉴" className="hidden md:flex h-full items-stretch gap-0.5">
      {groups.map((g) => {
        const isOpen = openKey === g.key;
        const groupActive = g.columns.some((c) => c.items.some((it) => it.href === activeHref));
        const wide = g.columns.length > 1;
        return (
          <div
            key={g.key}
            className="relative flex items-center"
            onMouseEnter={() => setOpenKey(g.key)}
            onMouseLeave={() => setOpenKey((k) => (k === g.key ? null : k))}
          >
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={isOpen}
              onClick={() => setOpenKey(isOpen ? null : g.key)}
              onFocus={() => setOpenKey(g.key)}
              className={[
                'flex h-10 items-center gap-1 rounded-lg px-3 text-sm font-semibold transition-colors',
                groupActive || isOpen ? 'bg-[#001E54]/5 text-[#001E54]' : 'text-neutral-600 hover:text-[#001E54]',
              ].join(' ')}
            >
              {g.label}
              <ChevronDown className={['h-3.5 w-3.5 transition-transform', isOpen ? 'rotate-180' : ''].join(' ')} aria-hidden />
              {groupActive && <span className="absolute inset-x-3 -bottom-[7px] h-0.5 rounded bg-[#FC6600]" />}
            </button>

            {isOpen && (
              <div
                role="menu"
                className={[
                  'absolute left-0 top-full z-50 flex gap-6 rounded-b-2xl border border-neutral-200 bg-white p-3 shadow-xl',
                  wide ? 'min-w-[420px]' : 'min-w-[200px]',
                ].join(' ')}
              >
                {g.columns.map((c, ci) => (
                  <div key={ci} className="min-w-[160px] flex-1">
                    {c.title && (
                      <p className="px-2.5 pb-1 text-[11px] font-bold uppercase tracking-wide text-neutral-400">{c.title}</p>
                    )}
                    {c.items.map((it) => {
                      const Icon = it.icon;
                      const active = it.href === activeHref;
                      return (
                        <Link
                          key={it.href}
                          href={it.href}
                          role="menuitem"
                          onClick={() => setOpenKey(null)}
                          className={[
                            'flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm transition-colors',
                            active ? 'bg-[#FC6600]/10 font-semibold text-[#001E54]' : 'text-neutral-700 hover:bg-neutral-100',
                          ].join(' ')}
                        >
                          {Icon && <Icon className={['h-4 w-4 shrink-0', it.skill ? SKILL_TEXT[it.skill] : 'text-neutral-400'].join(' ')} aria-hidden />}
                          <span className="truncate">{it.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}
