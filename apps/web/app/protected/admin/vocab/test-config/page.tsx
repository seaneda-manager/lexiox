"use client";

import { useEffect, useState } from "react";

type Tab = "global" | "class" | "student";

interface Config {
  id: string;
  scope: string;
  scope_id: string | null;
  coverage_ratio: number;
  arrangement: string;
  skip_learning_check: boolean;
  /** "시험만": 학습 없이 뜻 시험 + 스펠링 시험 + 전날 오답 복습 */
  test_only?: boolean;
  meaning_count?: number | null;
  spelling_count?: number | null;
  review_count?: number | null;
  review_sessions?: number | null;
  hints_enabled: boolean;
  max_hint_level: number;
  /** 출제 단어 수. null/없음 = 자동(약점 단어 위주) */
  max_words?: number | null;
  /** 총 시험 간격(일). null/없음 = 기본 30일 */
  total_exam_interval_days?: number | null;
}

export default function VocabTestConfigPage() {
  const [tab, setTab] = useState<Tab>("global");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Global
  const [globalConfig, setGlobalConfig] = useState<Config | null>(null);

  // Class
  const [classes, setClasses] = useState<any[]>([]);
  const [classConfigs, setClassConfigs] = useState<Config[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);

  // Student
  const [studentSearch, setStudentSearch] = useState("");
  const [students, setStudents] = useState<any[]>([]);
  const [studentConfigs, setStudentConfigs] = useState<Config[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  useEffect(() => {
    loadAllConfigs();
  }, []);

  // 학생 탭: 이름 검색 → 선택한 학생의 설정 만들기. 학생 id→이름 표시용 목록도 함께 불러온다.
  useEffect(() => {
    if (tab !== "student") return;
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/admin/vocab/test-config/students?q=${encodeURIComponent(studentSearch.trim())}`);
        if (r.ok) setStudents(await r.json());
      } catch {
        /* non-fatal */
      }
    }, 250);
    return () => clearTimeout(t);
  }, [tab, studentSearch]);

  const loadAllConfigs = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch("/api/admin/vocab/test-config");
      if (!response.ok) throw new Error("Failed to load configs");
      const data = await response.json();

      // 범위별로 분리
      const global = data.find((c: Config) => c.scope === "global");
      const classCfgs = data.filter((c: Config) => c.scope === "class");
      const studentCfgs = data.filter((c: Config) => c.scope === "student");

      setGlobalConfig(global || null);
      setClassConfigs(classCfgs);
      setStudentConfigs(studentCfgs);

      // Class 목록 조회
      const classRes = await fetch("/api/admin/vocab/test-config/classes");
      if (classRes.ok) {
        const classData = await classRes.json();
        setClasses(classData);
      }
    } catch (err) {
      console.error("Failed to load configs:", err);
      setError(err instanceof Error ? err.message : "알 수 없는 오류");
    } finally {
      setLoading(false);
    }
  };

  const updateConfig = async (configId: string, field: string, value: any) => {
    try {
      setSaving(true);
      const response = await fetch("/api/admin/vocab/test-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: configId, field, value }),
      });

      if (!response.ok) throw new Error("Failed to update config");

      setTimeout(() => {
        window.location.reload();
      }, 300);
    } catch (err) {
      console.error("Failed to update config:", err);
      setError(err instanceof Error ? err.message : "알 수 없는 오류");
      alert(`오류: ${err instanceof Error ? err.message : "알 수 없는 오류"}`);
    } finally {
      setSaving(false);
    }
  };

  const createConfigForScope = async (scope: string, scopeId: string | null) => {
    try {
      setSaving(true);
      const response = await fetch("/api/admin/vocab/test-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope, scope_id: scopeId }),
      });

      if (!response.ok) throw new Error("Failed to create config");

      setTimeout(() => {
        window.location.reload();
      }, 300);
    } catch (err) {
      console.error("Failed to create config:", err);
      setError(err instanceof Error ? err.message : "알 수 없는 오류");
      alert(`오류: ${err instanceof Error ? err.message : "알 수 없는 오류"}`);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-6 text-center">로드 중...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-4xl mx-auto">
        {/* 제목 */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">단어 시험 설정</h1>
          <p className="text-gray-600 mt-2">학습 완료 요구사항 및 시험 규칙 관리</p>
        </div>

        {/* 에러 메시지 */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <p className="text-sm text-red-900">❌ {error}</p>
          </div>
        )}

        {/* 탭 */}
        <div className="flex gap-2 mb-6 border-b">
          <button
            onClick={() => setTab("global")}
            className={`px-4 py-2 font-medium transition ${
              tab === "global"
                ? "text-blue-600 border-b-2 border-blue-600"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            🌍 전역 설정
          </button>
          <button
            onClick={() => setTab("class")}
            className={`px-4 py-2 font-medium transition ${
              tab === "class"
                ? "text-blue-600 border-b-2 border-blue-600"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            👥 반별 설정
          </button>
          <button
            onClick={() => setTab("student")}
            className={`px-4 py-2 font-medium transition ${
              tab === "student"
                ? "text-blue-600 border-b-2 border-blue-600"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            👤 학생별 설정
          </button>
        </div>

        {/* Global 탭 */}
        {tab === "global" && (
          <ConfigSection
            title="전역 설정"
            subtitle="모든 학생에게 적용되는 기본 설정"
            config={globalConfig}
            onUpdate={updateConfig}
            onCreate={() => createConfigForScope("global", null)}
            onSkipUpdate={(configId, value) => updateConfig(configId, "skip_learning_check", value)}
            onCoverageUpdate={(configId, value) => updateConfig(configId, "coverage_ratio", value)}
            onArrangementUpdate={(configId, value) => updateConfig(configId, "arrangement", value)}
            onHintsEnabledUpdate={(configId, value) => updateConfig(configId, "hints_enabled", value)}
            onMaxHintLevelUpdate={(configId, value) => updateConfig(configId, "max_hint_level", value)}
            onMaxWordsUpdate={(configId, value) => updateConfig(configId, "max_words", value)}
            onTotalIntervalUpdate={(configId, value) => updateConfig(configId, "total_exam_interval_days", value)}
          />
        )}

        {/* Class 탭 */}
        {tab === "class" && (
          <div className="space-y-6">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
              <p className="text-sm text-blue-900">
                💡 반별 설정은 해당 반의 모든 학생에게 적용됩니다. 개별 학생 설정이 반 설정을 우선합니다.
              </p>
            </div>

            {classes.length === 0 ? (
              <div className="text-center p-6 bg-white rounded-lg">
                <p className="text-gray-600">조회할 반이 없습니다.</p>
              </div>
            ) : (
              classes.map((cls) => {
                const config = classConfigs.find((c) => c.scope_id === cls.id);
                return (
                  <ClassConfigSection
                    key={cls.id}
                    className={cls.name}
                    classId={cls.id}
                    config={config}
                    onUpdate={updateConfig}
                    onCreate={() => createConfigForScope("class", cls.id)}
                  />
                );
              })
            )}
          </div>
        )}

        {/* Student 탭 */}
        {tab === "student" && (
          <div className="space-y-6">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
              <p className="text-sm text-blue-900">
                💡 학생별 설정은 반 설정과 전역 설정을 우선합니다.
              </p>
            </div>

            <div>
              <input
                type="text"
                placeholder="학생 이름으로 검색..."
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg"
              />
            </div>

            {studentSearch.trim() !== "" && (
              <div className="bg-white rounded-lg border divide-y">
                {students.length === 0 ? (
                  <p className="p-3 text-sm text-gray-500">검색 결과가 없습니다.</p>
                ) : (
                  students.slice(0, 20).map((s: any) => {
                    const has = studentConfigs.some((c) => c.scope_id === s.authId);
                    return (
                      <div key={s.authId} className="flex items-center justify-between p-3">
                        <span className="text-sm text-gray-900">
                          {s.name} <span className="text-xs text-gray-500">{[s.grade, s.school].filter(Boolean).join(" · ")}</span>
                        </span>
                        {has ? (
                          <span className="text-xs text-gray-500">설정 있음 (아래)</span>
                        ) : (
                          <button
                            onClick={() => createConfigForScope("student", s.authId)}
                            className="px-3 py-1 bg-blue-500 hover:bg-blue-600 text-white text-sm rounded"
                          >
                            설정 만들기
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {studentConfigs.length === 0 ? (
              <div className="text-center p-6 bg-white rounded-lg">
                <p className="text-gray-600">설정된 학생이 없습니다.</p>
              </div>
            ) : (
              studentConfigs.map((config) => (
                <div key={config.id} className="bg-white rounded-lg p-6 border">
                  <p className="text-sm text-gray-600">
                    학생: {students.find((s: any) => s.authId === config.scope_id)?.name ?? config.scope_id}
                  </p>
                  <ConfigControls
                    config={config}
                    onSkipUpdate={() =>
                      updateConfig(config.id, "skip_learning_check", !config.skip_learning_check)
                    }
                    onCoverageUpdate={(value) =>
                      updateConfig(config.id, "coverage_ratio", value)
                    }
                    onArrangementUpdate={(value) =>
                      updateConfig(config.id, "arrangement", value)
                    }
                    onHintsEnabledUpdate={() =>
                      updateConfig(config.id, "hints_enabled", !config.hints_enabled)
                    }
                    onMaxHintLevelUpdate={(value) =>
                      updateConfig(config.id, "max_hint_level", value)
                    }
                    onMaxWordsUpdate={(value) => updateConfig(config.id, "max_words", value)}
                    onTotalIntervalUpdate={(value) => updateConfig(config.id, "total_exam_interval_days", value)}
                    onFieldUpdate={(field, value) => updateConfig(config.id, field, value)}
                  />
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ConfigSection({
  title,
  subtitle,
  config,
  onUpdate,
  onCreate,
  onSkipUpdate,
  onCoverageUpdate,
  onArrangementUpdate,
  onHintsEnabledUpdate,
  onMaxHintLevelUpdate,
  onMaxWordsUpdate,
  onTotalIntervalUpdate,
}: any) {
  if (!config) {
    return (
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center">
        <p className="text-gray-900 font-medium mb-4">🔧 {title} 설정이 없습니다.</p>
        <button
          onClick={onCreate}
          className="px-6 py-2 bg-blue-500 hover:bg-blue-600 text-white font-semibold rounded-lg transition"
        >
          설정 생성
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="mb-6">
        <h3 className="text-lg font-bold text-gray-900">{title}</h3>
        <p className="text-sm text-gray-600 mt-1">{subtitle}</p>
      </div>

      <ConfigControls
        config={config}
        onSkipUpdate={() => onSkipUpdate(config.id, !config.skip_learning_check)}
        onCoverageUpdate={(value) => onCoverageUpdate(config.id, value)}
        onArrangementUpdate={(value) => onArrangementUpdate(config.id, value)}
        onHintsEnabledUpdate={() => onHintsEnabledUpdate(config.id, !config.hints_enabled)}
        onMaxHintLevelUpdate={(value) => onMaxHintLevelUpdate(config.id, value)}
        onMaxWordsUpdate={(value) => onMaxWordsUpdate(config.id, value)}
        onTotalIntervalUpdate={(value) => onTotalIntervalUpdate(config.id, value)}
        onFieldUpdate={(field, value) => onUpdate(config.id, field, value)}
      />
    </div>
  );
}

function ClassConfigSection({ className, classId, config, onUpdate, onCreate }: any) {
  if (!config) {
    return (
      <div className="bg-white rounded-lg p-6 border flex items-center justify-between">
        <div>
          <p className="font-medium text-gray-900">{className}</p>
          <p className="text-xs text-gray-500 mt-1">설정 없음</p>
        </div>
        <button
          onClick={onCreate}
          className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white text-sm font-semibold rounded-lg transition"
        >
          설정 생성
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg p-6 border">
      <p className="font-medium text-gray-900 mb-4">{className}</p>
      <ConfigControls
        config={config}
        onSkipUpdate={() => onUpdate(config.id, "skip_learning_check", !config.skip_learning_check)}
        onCoverageUpdate={(value) => onUpdate(config.id, "coverage_ratio", value)}
        onArrangementUpdate={(value) => onUpdate(config.id, "arrangement", value)}
        onHintsEnabledUpdate={() => onUpdate(config.id, "hints_enabled", !config.hints_enabled)}
        onMaxHintLevelUpdate={(value) => onUpdate(config.id, "max_hint_level", value)}
        onMaxWordsUpdate={(value) => onUpdate(config.id, "max_words", value)}
        onTotalIntervalUpdate={(value) => onUpdate(config.id, "total_exam_interval_days", value)}
        onFieldUpdate={(field, value) => onUpdate(config.id, field, value)}
      />
    </div>
  );
}

function ConfigControls({
  config,
  onSkipUpdate,
  onCoverageUpdate,
  onArrangementUpdate,
  onHintsEnabledUpdate,
  onMaxHintLevelUpdate,
  onMaxWordsUpdate,
  onTotalIntervalUpdate,
  onFieldUpdate,
}: any) {
  const [meaningInput, setMeaningInput] = useState<string>(config.meaning_count != null ? String(config.meaning_count) : "");
  const [spellingInput, setSpellingInput] = useState<string>(config.spelling_count != null ? String(config.spelling_count) : "");
  const [reviewSessInput, setReviewSessInput] = useState<string>(config.review_sessions != null ? String(config.review_sessions) : "");
  const [reviewInput, setReviewInput] = useState<string>(config.review_count != null ? String(config.review_count) : "");
  const [totalIntervalInput, setTotalIntervalInput] = useState<string>(
    config.total_exam_interval_days != null ? String(config.total_exam_interval_days) : "",
  );
  const [maxWordsInput, setMaxWordsInput] = useState<string>(
    config.max_words != null ? String(config.max_words) : "",
  );

  return (
    <div className="space-y-4">
      {/* 출제 단어 수 */}
      <div className="p-3 bg-gray-50 rounded-lg">
        <p className="font-medium text-gray-900">
          출제 단어 수: {config.max_words != null ? `${config.max_words}개` : "자동"}
        </p>
        <p className="text-xs text-gray-600 mt-1 mb-2">
          비워 두면 자동 — 학습 중 prescreen에서 모른 단어 + speed에서 틀린 단어만 출제합니다. 숫자를 넣으면 그 개수로
          맞춥니다(약점 단어 우선, 모자라면 같은 Day의 다른 단어로 채움). 단어 하나당 문제는 약 3개입니다.
        </p>
        <div className="flex gap-2">
          <input
            type="number"
            min={1}
            max={500}
            placeholder="자동"
            value={maxWordsInput}
            onChange={(e) => setMaxWordsInput(e.target.value)}
            className="w-32 px-3 py-2 border border-gray-300 rounded-lg"
          />
          <button
            onClick={() => {
              const t = maxWordsInput.trim();
              if (t === "") return onMaxWordsUpdate(null);
              const n = parseInt(t, 10);
              if (!Number.isInteger(n) || n < 1 || n > 500) {
                alert("1~500 사이의 숫자를 입력하거나, 자동으로 두려면 비워 주세요.");
                return;
              }
              onMaxWordsUpdate(n);
            }}
            className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white font-semibold rounded-lg transition"
          >
            저장
          </button>
        </div>
      </div>

      {/* 총 시험 간격 */}
      <div className="p-3 bg-gray-50 rounded-lg">
        <p className="font-medium text-gray-900">
          총 시험 간격: {config.total_exam_interval_days != null ? `${config.total_exam_interval_days}일` : "기본 30일"}
        </p>
        <p className="text-xs text-gray-600 mt-1 mb-2">
          그동안 배운 단어를 한꺼번에 점검하는 총 시험이 열리는 주기입니다. 비워 두면 기본 30일(한 달), 2주마다 보려면 14를 넣으세요.
          (7~180일) 마지막 총 시험을 본 날(처음이라면 학습을 시작한 날)부터 계산합니다.
        </p>
        <div className="flex gap-2">
          <input
            type="number"
            min={7}
            max={180}
            placeholder="30"
            value={totalIntervalInput}
            onChange={(e) => setTotalIntervalInput(e.target.value)}
            className="w-32 px-3 py-2 border border-gray-300 rounded-lg"
          />
          <button
            onClick={() => {
              const t = totalIntervalInput.trim();
              if (t === "") return onTotalIntervalUpdate(null);
              const n = parseInt(t, 10);
              if (!Number.isInteger(n) || n < 7 || n > 180) {
                alert("7~180 사이의 숫자를 입력하거나, 기본값(30일)으로 두려면 비워 주세요.");
                return;
              }
              onTotalIntervalUpdate(n);
            }}
            className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white font-semibold rounded-lg transition"
          >
            저장
          </button>
        </div>
      </div>

      {/* 시험만 방식 */}
      <div className="p-3 bg-indigo-50 rounded-lg">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-medium text-gray-900">시험만 보기 (고등 등)</p>
            <p className="text-xs text-gray-600 mt-1">
              켜면 학습(깜지 등) 없이 단어책 Day 시험만 봅니다. 뜻 시험 + 스펠링 시험 + 전날 틀린 문제 복습(최대 20단어). 제출하면 그 Day가 완료되고 진도가 넘어갑니다.
            </p>
          </div>
          <button
            onClick={() => onFieldUpdate?.("test_only", !config.test_only)}
            className={`px-4 py-2 rounded-lg font-medium transition shrink-0 ml-3 ${config.test_only ? "bg-indigo-600 hover:bg-indigo-700 text-white" : "bg-gray-300 hover:bg-gray-400 text-gray-900"}`}
          >
            {config.test_only ? "✓ 시험만" : "끔"}
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-gray-700">뜻 시험</span>
          <input type="number" min={1} max={300} placeholder="50" value={meaningInput} onChange={(e) => setMeaningInput(e.target.value)} className="w-20 px-2 py-1 border border-gray-300 rounded" />
          <span className="text-gray-700">개 · 스펠링 시험</span>
          <input type="number" min={1} max={300} placeholder="25" value={spellingInput} onChange={(e) => setSpellingInput(e.target.value)} className="w-20 px-2 py-1 border border-gray-300 rounded" />
          <span className="text-gray-700">개 · 복습(전날 오답) 최대</span>
          <input type="number" min={0} max={200} placeholder="20" value={reviewInput} onChange={(e) => setReviewInput(e.target.value)} className="w-20 px-2 py-1 border border-gray-300 rounded" />
          <span className="text-gray-700">단어 · 최근</span>
          <input type="number" min={1} max={10} placeholder="1" value={reviewSessInput} onChange={(e) => setReviewSessInput(e.target.value)} className="w-16 px-2 py-1 border border-gray-300 rounded" />
          <span className="text-gray-700">회 시험의 오답 (비우면 50 / 25 / 20 / 1회, 복습 0=없음)</span>
          <button
            onClick={() => {
              onFieldUpdate?.("meaning_count", meaningInput.trim() === "" ? null : Number(meaningInput));
              onFieldUpdate?.("spelling_count", spellingInput.trim() === "" ? null : Number(spellingInput));
              onFieldUpdate?.("review_count", reviewInput.trim() === "" ? null : Number(reviewInput));
              onFieldUpdate?.("review_sessions", reviewSessInput.trim() === "" ? null : Number(reviewSessInput));
            }}
            className="px-3 py-1 bg-blue-500 hover:bg-blue-600 text-white rounded"
          >
            저장
          </button>
        </div>
      </div>

      {/* 학습 확인 스킵 */}
      <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
        <div>
          <p className="font-medium text-gray-900">학습 완료 확인 스킵</p>
          <p className="text-xs text-gray-600 mt-1">활성화하면 학습 없이 바로 시험 가능</p>
        </div>
        <button
          onClick={onSkipUpdate}
          className={`px-4 py-2 rounded-lg font-medium transition ${
            config.skip_learning_check
              ? "bg-green-500 hover:bg-green-600 text-white"
              : "bg-gray-300 hover:bg-gray-400 text-gray-900"
          }`}
        >
          {config.skip_learning_check ? "✓ 스킵" : "필수"}
        </button>
      </div>

      {/* 포함 범위 */}
      <div className="p-3 bg-gray-50 rounded-lg">
        <p className="font-medium text-gray-900 mb-2">문제 포함 범위: {config.coverage_ratio}%</p>
        <input
          type="range"
          min="30"
          max="100"
          value={config.coverage_ratio}
          onChange={(e) => onCoverageUpdate(parseInt(e.target.value))}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-gray-600 mt-2">
          <span>30%</span>
          <span>100%</span>
        </div>
      </div>

      {/* 배열 방식 */}
      <div className="p-3 bg-gray-50 rounded-lg">
        <p className="font-medium text-gray-900 mb-2">문제 배열 방식</p>
        <select
          value={config.arrangement}
          onChange={(e) => onArrangementUpdate(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
        >
          <option value="grouped">묶음 (유형별)</option>
          <option value="random">무작위</option>
        </select>
      </div>

      {/* 힌트 사용 */}
      <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
        <div>
          <p className="font-medium text-gray-900">힌트 사용</p>
          <p className="text-xs text-gray-600 mt-1">주관식 문제에서 힌트 버튼(점수 차감) 노출 여부</p>
        </div>
        <button
          onClick={onHintsEnabledUpdate}
          className={`px-4 py-2 rounded-lg font-medium transition ${
            config.hints_enabled
              ? "bg-amber-500 hover:bg-amber-600 text-white"
              : "bg-gray-300 hover:bg-gray-400 text-gray-900"
          }`}
        >
          {config.hints_enabled ? "✓ 사용" : "비활성"}
        </button>
      </div>

      {config.hints_enabled && (
        <div className="p-3 bg-gray-50 rounded-lg">
          <p className="font-medium text-gray-900 mb-2">문제당 최대 힌트 횟수: {config.max_hint_level}회</p>
          <select
            value={config.max_hint_level}
            onChange={(e) => onMaxHintLevelUpdate(parseInt(e.target.value))}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg"
          >
            <option value={0}>0회 (사용 안 함)</option>
            <option value={1}>1회 (첫 글자만)</option>
            <option value={2}>2회 (첫 글자 → 앞 3글자)</option>
          </select>
        </div>
      )}
    </div>
  );
}
