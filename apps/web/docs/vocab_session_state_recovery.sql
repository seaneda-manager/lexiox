-- 중단된 단어학습 세션 복구 (읽기 → 확인 후 쓰기)
-- 1) 대상 확인: SPELLING 단계에서 멈춘 채 남은 session_state
select id, student_id, set_id, day_index, completed_at, session_state->>'currentStage' as stage
from student_vocab_assignments
where session_state is not null and completed_at is null;

-- 2) 복구: 해당 학생/회차의 이어하기 상태만 비움 (학습 기록·완료 여부는 건드리지 않음)
-- update student_vocab_assignments set session_state = null
-- where student_id = '<학생 id>' and day_index = <회차>;
