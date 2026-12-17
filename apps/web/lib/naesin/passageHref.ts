/** 지문 편집 화면 주소 — 선생님 화면에서 왔으면 선생님용, 아니면 관리자용 */
export function passageEditHref(pathname: string | null, id: string): string {
  return pathname?.startsWith('/protected/teacher') || pathname?.startsWith('/teacher')
    ? `/teacher/naesin/passages/${id}`
    : `/admin/hi-naesin/passages/${id}/edit`;
}
