-- 내신 콘텐츠에 "어느 학원이 만들었는지" 칸 추가 (선생님 내신 준비 1단계)
-- 설계: docs/NAESIN_TEACHER_PREP_DESIGN.md
-- 추가만 하는 변경입니다. 기존 행은 organization_id 가 비어 있어 "본사 콘텐츠"로 유지됩니다.

alter table public.hi_naesin_passages
  add column if not exists organization_id uuid references public.organizations(id) on delete set null;

alter table public.middle_naesin_units
  add column if not exists organization_id uuid references public.organizations(id) on delete set null,
  add column if not exists created_by uuid references auth.users(id) on delete set null;

-- 학원별 조회용
create index if not exists hi_naesin_passages_org_idx on public.hi_naesin_passages (organization_id);
create index if not exists middle_naesin_units_org_idx on public.middle_naesin_units (organization_id);
