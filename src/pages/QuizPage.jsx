import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getSubjects, getQuestions } from '../utils/dataManager';
import QuestionContent, { renderInlineCode } from '../components/QuestionContent';

function formatTime(totalSeconds) {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

function formatDurationText(totalSeconds) {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hrs > 0) return `${hrs} giờ ${mins} phút ${secs} giây`;
  if (mins > 0) return `${mins} phút ${secs} giây`;
  return `${secs} giây`;
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function LanguageToggle({ language, onChange }) {
  return (
    <div
      role="group"
      aria-label="Ngôn ngữ câu hỏi"
      className="inline-flex items-center gap-0.5 rounded-xl border border-slate-200 bg-white p-1 shadow-2xs shrink-0"
    >
      {['en', 'vi'].map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={language === option}
          onClick={() => onChange(option)}
          className={`min-w-9 rounded-lg px-2 py-1.5 text-xs font-extrabold transition cursor-pointer ${language === option
            ? 'bg-sky-500 text-white shadow-2xs'
            : 'text-slate-600 hover:bg-slate-100'
            }`}
        >
          {option.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

export default function QuizPage() {
  const { subjectId } = useParams();
  const [subjectName, setSubjectName] = useState('');
  const [allQuestions, setAllQuestions] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({}); // { [index]: { selected, correct, timeSpent } }
  const [finished, setFinished] = useState(false);
  const [loading, setLoading] = useState(true);

  // Timer states
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const questionStartRef = useRef(0);

  // Quiz customization & UI states
  const [questionLimit, setQuestionLimit] = useState('all');
  const [isShuffled, setIsShuffled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [reviewFilter, setReviewFilter] = useState('all'); // 'all' | 'wrong' | 'correct'
  const [explanationOpen, setExplanationOpen] = useState(true);
  const [contentLanguage, setContentLanguage] = useState(() =>
    window.localStorage.getItem('quiz_language_oop-java') === 'vi' ? 'vi' : 'en'
  );
  const canToggleLanguage = subjectId === 'oop-java';
  const isVietnamese = canToggleLanguage && contentLanguage === 'vi';

  useEffect(() => {
    window.localStorage.setItem('quiz_language_oop-java', contentLanguage);
  }, [contentLanguage]);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const subjects = await getSubjects();
        const subject = subjects.find((s) => s.id === subjectId);
        if (subject) {
          setSubjectName(subject.name);
        }

        let data = await getQuestions(subjectId);
        if (subjectId === 'oop-java') {
          try {
            const translationResponse = await fetch('/data/subjects/oop_java.vi.json', {
              cache: 'no-store',
            });
            if (!translationResponse.ok) {
              throw new Error(`Không thể đọc bản dịch tiếng Việt (${translationResponse.status})`);
            }
            const translations = await translationResponse.json();
            const translationsById = new Map(translations.map((item) => [item.id, item]));
            data = data.map((item) => {
              const translation = translationsById.get(item.id);
              return translation
                ? {
                  ...item,
                  questionVi: translation.question,
                  optionsVi: translation.options,
                }
                : item;
            });
          } catch (translationError) {
            console.error('Failed to load Vietnamese OOP translations:', translationError);
          }

          try {
            const explanationResponse = await fetch(
              '/data/subjects/oop_java.explanation_en.json',
              { cache: 'no-store' }
            );
            if (!explanationResponse.ok) {
              throw new Error(`Không thể đọc giải thích tiếng Anh (${explanationResponse.status})`);
            }
            const explanations = await explanationResponse.json();
            const explanationsById = new Map(explanations.map((item) => [item.id, item.explanation]));
            data = data.map((item) => ({
              ...item,
              explanationEn: explanationsById.get(item.id) || item.explanation,
            }));
          } catch (explanationError) {
            console.error('Failed to load English OOP explanations:', explanationError);
          }
        }
        setAllQuestions(data);
        setQuestions(data);
        questionStartRef.current = Date.now();
      } catch (err) {
        console.error('Failed to load quiz data:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [subjectId]);

  // Live stopwatch while quiz is active
  useEffect(() => {
    if (loading || finished || questions.length === 0) return;

    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [loading, finished, questions.length]);

  // Reset per-question timer when navigating to an unanswered question
  useEffect(() => {
    if (!answers[currentIndex]) {
      questionStartRef.current = Date.now();
    }
  }, [currentIndex, answers]);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  const startFreshSession = useCallback((sourceQuestions, limitVal, shuffleVal) => {
    let pool = shuffleVal ? shuffleArray(sourceQuestions) : [...sourceQuestions];
    if (limitVal !== 'all') {
      pool = pool.slice(0, Number(limitVal));
    }
    setQuestions(pool);
    setCurrentIndex(0);
    setAnswers({});
    setElapsedSeconds(0);
    setFinished(false);
    setReviewFilter('all');
    setExplanationOpen(true);
    setMobileMenuOpen(false);
    questionStartRef.current = Date.now();
  }, []);

  const handleChangeLimit = (newLimit) => {
    if (String(newLimit) === String(questionLimit)) return;
    const answeredCount = Object.keys(answers).length;
    if (
      answeredCount > 0 &&
      !window.confirm('Đổi số lượng câu hỏi sẽ làm mới bài làm hiện tại. Bạn có muốn tiếp tục?')
    ) {
      return;
    }
    setQuestionLimit(newLimit);
    startFreshSession(allQuestions, newLimit, isShuffled);
  };

  const handleToggleShuffle = () => {
    const answeredCount = Object.keys(answers).length;
    if (
      answeredCount > 0 &&
      !window.confirm('Trộn lại câu hỏi sẽ làm mới tiến trình hiện tại. Bạn có muốn tiếp tục?')
    ) {
      return;
    }
    const nextShuffle = !isShuffled;
    setIsShuffled(nextShuffle);
    startFreshSession(allQuestions, questionLimit, nextShuffle);
  };

  const question = questions[currentIndex];
  const currentAnswer = answers[currentIndex];
  const localizedQuestion = (item) =>
    isVietnamese ? item?.questionVi || item?.question : item?.question;
  const localizedOptions = (item) =>
    isVietnamese ? item?.optionsVi || item?.options || {} : item?.options || {};
  const localizedExplanation = (item) =>
    isVietnamese ? item?.explanation : item?.explanationEn || item?.explanation;
  const displayedSubjectName = isVietnamese
    ? subjectName
    : canToggleLanguage
      ? 'Object-Oriented Programming (OOP) in Java'
      : subjectName;
  const showAnswer = Boolean(currentAnswer);
  const selected = currentAnswer?.selected || '';

  // Derived real-time stats
  const answerEntries = Object.values(answers);
  const answeredCount = answerEntries.length;
  const correctCount = answerEntries.filter((a) => a.correct).length;
  const wrongCount = answerEntries.filter((a) => !a.correct).length;
  const unansweredCount = Math.max(0, questions.length - answeredCount);

  const rawScore10 = questions.length > 0 ? (correctCount / questions.length) * 10 : 0;
  const formattedScore10 = rawScore10.toFixed(2);
  const pointsPerQuestion = questions.length > 0 ? (10 / questions.length).toFixed(2) : '0.00';
  const accuracyPercent =
    answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;
  const progressPercent =
    questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;

  const handleSelect = useCallback(
    (key) => {
      if (!question || answers[currentIndex]) return;

      const isCorrect = key === question.answer;
      const spentSec = Math.max(
        0.5,
        Number(((Date.now() - questionStartRef.current) / 1000).toFixed(1))
      );

      setExplanationOpen(true);
      setAnswers((prev) => ({
        ...prev,
        [currentIndex]: {
          selected: key,
          correct: isCorrect,
          timeSpent: spentSec,
        },
      }));
    },
    [question, answers, currentIndex]
  );

  const handleNext = useCallback(() => {
    setExplanationOpen(true);
    if (currentIndex >= questions.length - 1) {
      setFinished(true);
    } else {
      setCurrentIndex((prev) => prev + 1);
    }
  }, [currentIndex, questions.length]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      setExplanationOpen(true);
      setCurrentIndex((prev) => prev - 1);
    }
  }, [currentIndex]);

  const handleFinishEarly = () => {
    if (unansweredCount > 0) {
      if (
        !window.confirm(
          `Bạn còn ${unansweredCount} câu chưa trả lời. Bạn có chắc muốn nộp bài và xem tổng kết ngay?`
        )
      ) {
        return;
      }
    }
    setMobileMenuOpen(false);
    setFinished(true);
  };

  const handleRetryWrongOnly = () => {
    const wrongQuestions = questions.filter((_, idx) => answers[idx] && !answers[idx].correct);
    if (wrongQuestions.length === 0) return;
    setQuestions(wrongQuestions);
    setCurrentIndex(0);
    setAnswers({});
    setElapsedSeconds(0);
    setFinished(false);
    setReviewFilter('all');
    questionStartRef.current = Date.now();
  };

  // Keyboard navigation support
  useEffect(() => {
    if (loading || finished || !question || mobileMenuOpen) return;

    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      const optionKeys = Object.keys(question.options || {});

      const upper = e.key.toUpperCase();
      if (optionKeys.includes(upper) && !answers[currentIndex]) {
        handleSelect(upper);
      } else if (['1', '2', '3', '4'].includes(e.key) && !answers[currentIndex]) {
        const idx = Number(e.key) - 1;
        if (optionKeys[idx]) handleSelect(optionKeys[idx]);
      } else if (e.key === 'ArrowRight' && currentIndex < questions.length - 1) {
        handleNext();
      } else if (e.key === 'ArrowLeft' && currentIndex > 0) {
        handlePrev();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [loading, finished, question, mobileMenuOpen, answers, currentIndex, questions.length, handleSelect, handleNext, handlePrev]);

  // ===== LOADING =====
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-28 gap-4">
        <div className="w-12 h-12 border-4 border-sky-200 border-t-sky-500 rounded-full animate-spin" />
        <div className="text-slate-600 font-semibold text-lg">Đang chuẩn bị đề ôn tập...</div>
      </div>
    );
  }

  // ===== NO QUESTIONS =====
  if (!loading && allQuestions.length === 0) {
    return (
      <div className="flex items-center justify-center py-20 px-4">
        <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-lg text-center max-w-md w-full">
          <div className="text-5xl mb-3">📭</div>
          <h2 className="text-2xl font-extrabold text-slate-800 mb-2">Chưa có câu hỏi</h2>
          <p className="text-slate-500 mb-6">Môn học này hiện chưa có câu hỏi nào trong hệ thống.</p>
          <Link
            to="/"
            className="bg-gradient-to-r from-sky-500 to-cyan-500 text-white font-bold px-6 py-3 rounded-2xl hover:from-sky-600 hover:to-cyan-600 transition inline-block shadow-md shadow-sky-500/20"
          >
            ← Quay về trang chủ
          </Link>
        </div>
      </div>
    );
  }

  // ===== FINISHED SUMMARY & REVIEW =====
  if (finished) {
    let badge = { emoji: '💪', label: 'Cố gắng thêm chút nữa nhé!', color: 'text-amber-600 bg-amber-50 border-amber-200' };
    if (rawScore10 >= 8.5) {
      badge = { emoji: '🏆', label: 'Xuất sắc! Phong độ đỉnh cao!', color: 'text-emerald-700 bg-emerald-50 border-emerald-200' };
    } else if (rawScore10 >= 7.0) {
      badge = { emoji: '🌟', label: 'Khá giỏi! Nắm bài rất chắc!', color: 'text-sky-700 bg-sky-50 border-sky-200' };
    } else if (rawScore10 >= 5.0) {
      badge = { emoji: '👍', label: 'Đạt yêu cầu! Tiếp tục phát huy!', color: 'text-teal-700 bg-teal-50 border-teal-200' };
    }

    const avgTimePerAnswered =
      answeredCount > 0 ? (elapsedSeconds / answeredCount).toFixed(1) : '0.0';

    const reviewList = questions
      .map((q, idx) => ({ q, idx, ans: answers[idx] }))
      .filter((item) => {
        if (reviewFilter === 'wrong') return !item.ans || !item.ans.correct;
        if (reviewFilter === 'correct') return item.ans && item.ans.correct;
        return true;
      });

    return (
      <div className="max-w-4xl mx-auto px-4 py-6 sm:py-10 space-y-6 sm:space-y-8 animate-pop-in">
        {canToggleLanguage && (
          <div className="flex justify-end">
            <LanguageToggle language={contentLanguage} onChange={setContentLanguage} />
          </div>
        )}

        {/* Main Score Card */}
        <div className="bg-white rounded-3xl border border-sky-100 shadow-xl shadow-sky-200/40 overflow-hidden">
          <div className="bg-gradient-to-r from-sky-500 via-teal-500 to-emerald-500 p-6 sm:p-8 text-center text-white relative overflow-hidden">
            <div className="absolute -top-10 -left-10 w-40 h-40 rounded-full bg-white/15 blur-xl" />
            <div className="absolute -bottom-10 -right-10 w-40 h-40 rounded-full bg-white/15 blur-xl" />

            <div className="text-5xl mb-2">{badge.emoji}</div>
            <h1 className="text-2xl sm:text-3xl font-extrabold mb-1">Hoàn Thành Bài Ôn Tập!</h1>
            <p className="text-white/90 font-medium text-base sm:text-lg">{displayedSubjectName}</p>
          </div>

          <div className="p-5 sm:p-8">
            <div className="flex flex-col items-center text-center mb-6 sm:mb-8">
              <span className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold border mb-4 ${badge.color}`}>
                {badge.label}
              </span>

              <div className="flex items-baseline gap-2">
                <span className="text-5xl sm:text-6xl font-extrabold bg-gradient-to-r from-sky-600 to-emerald-500 bg-clip-text text-transparent">
                  {formattedScore10}
                </span>
                <span className="text-xl sm:text-2xl font-bold text-slate-400">/ 10 điểm</span>
              </div>
              <p className="text-slate-500 text-sm mt-2">
                Độ chính xác trên số câu đã làm: <strong className="text-slate-700">{accuracyPercent}%</strong> ({correctCount}/{answeredCount || 0} câu)
              </p>
            </div>

            {/* 4 Clear Result Stat Tiles */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6 sm:mb-8">
              <div className="p-3.5 sm:p-4 rounded-2xl bg-emerald-50/90 border border-emerald-200 text-center">
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-1">✅ Câu đúng</div>
                <div className="text-2xl sm:text-3xl font-extrabold text-emerald-600">{correctCount}</div>
                <div className="text-xs text-emerald-600/80 mt-0.5">/ {questions.length} câu</div>
              </div>

              <div className="p-3.5 sm:p-4 rounded-2xl bg-rose-50/90 border border-rose-200 text-center">
                <div className="text-xs font-bold uppercase tracking-wider text-rose-700 mb-1">❌ Câu sai</div>
                <div className="text-2xl sm:text-3xl font-extrabold text-rose-600">{wrongCount}</div>
                <div className="text-xs text-rose-600/80 mt-0.5">cần xem lại</div>
              </div>

              <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-50/90 border border-amber-200 text-center">
                <div className="text-xs font-bold uppercase tracking-wider text-amber-700 mb-1">⏱️ Thời gian</div>
                <div className="text-xl sm:text-2xl font-extrabold text-amber-600">{formatTime(elapsedSeconds)}</div>
                <div className="text-xs text-amber-700/80 mt-0.5">~{avgTimePerAnswered}s / câu</div>
              </div>

              <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">📋 Chưa làm</div>
                <div className="text-2xl sm:text-3xl font-extrabold text-slate-700">{unansweredCount}</div>
                <div className="text-xs text-slate-500 mt-0.5">{formatDurationText(elapsedSeconds)}</div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-2.5 sm:gap-3">
              <Link
                to="/"
                className="px-5 py-3 rounded-2xl font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition text-center"
              >
                ← Về trang chủ
              </Link>

              <button
                onClick={() => startFreshSession(allQuestions, questionLimit, isShuffled)}
                className="px-6 py-3 rounded-2xl font-bold text-white bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-600 hover:to-cyan-600 shadow-md shadow-sky-500/25 transition cursor-pointer"
              >
                🔄 Làm lại bài này
              </button>

              {wrongCount > 0 && (
                <button
                  onClick={handleRetryWrongOnly}
                  className="px-6 py-3 rounded-2xl font-bold text-white bg-gradient-to-r from-rose-500 to-orange-500 hover:from-rose-600 hover:to-orange-600 shadow-md shadow-rose-500/25 transition cursor-pointer"
                >
                  🎯 Luyện lại {wrongCount} câu sai
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Review Detailed Answers */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-md p-4 sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-3">
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-800">
                {isVietnamese ? '📖 Chi tiết đáp án từng câu' : '📖 Answer review'}
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setReviewFilter('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${reviewFilter === 'all'
                  ? 'bg-sky-500 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
              >
                Tất cả ({questions.length})
              </button>
              <button
                onClick={() => setReviewFilter('wrong')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${reviewFilter === 'wrong'
                  ? 'bg-rose-500 text-white shadow-xs'
                  : 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                  }`}
              >
                Sai / Chưa làm ({wrongCount + unansweredCount})
              </button>
              <button
                onClick={() => setReviewFilter('correct')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${reviewFilter === 'correct'
                  ? 'bg-emerald-500 text-white shadow-xs'
                  : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
                  }`}
              >
                Câu đúng ({correctCount})
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {reviewList.map(({ q, idx, ans }) => {
              const isRight = ans?.correct;
              const reviewOptions = localizedOptions(q);
              const borderClass = !ans
                ? 'border-slate-200 bg-slate-50/40'
                : isRight
                  ? 'border-emerald-200 bg-emerald-50/30'
                  : 'border-rose-200 bg-rose-50/30';

              return (
                <div key={idx} className={`p-4 sm:p-5 rounded-2xl border ${borderClass}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-extrabold px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700">
                      Câu {idx + 1}
                    </span>
                    <div className="flex items-center gap-2 text-xs font-bold">
                      {ans?.timeSpent && (
                        <span className="text-slate-500 bg-white px-2.5 py-1 rounded-lg border border-slate-200">
                          ⏱️ {ans.timeSpent}s
                        </span>
                      )}
                      {!ans ? (
                        <span className="text-amber-700 bg-amber-100 px-2.5 py-1 rounded-lg">⏭️ Chưa trả lời</span>
                      ) : isRight ? (
                        <span className="text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-lg">✅ Đúng (+{pointsPerQuestion}đ)</span>
                      ) : (
                        <span className="text-rose-700 bg-rose-100 px-2.5 py-1 rounded-lg">
                          ❌ Sai (Chọn {ans.selected} • Đúng: {q.answer})
                        </span>
                      )}
                    </div>
                  </div>

                  <QuestionContent
                    text={localizedQuestion(q)}
                    className="font-bold text-slate-800 mb-3 text-sm sm:text-base"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                    {Object.entries(reviewOptions).map(([k, v]) => {
                      const isCorrectOpt = k === q.answer;
                      const isUserWrongOpt = ans && ans.selected === k && !ans.correct;
                      let optStyle = 'bg-white border-slate-200 text-slate-600';
                      if (isCorrectOpt) {
                        optStyle = 'bg-emerald-100/80 border-emerald-400 text-emerald-900 font-semibold';
                      } else if (isUserWrongOpt) {
                        optStyle = 'bg-rose-100/80 border-rose-400 text-rose-900 font-semibold';
                      }
                      return (
                        <div key={k} className={`px-3 py-2 rounded-xl border ${optStyle}`}>
                          <span className="font-bold mr-1.5">{k}.</span>
                          {renderInlineCode(v)}
                        </div>
                      );
                    })}
                  </div>

                  {localizedExplanation(q) && localizedExplanation(q).trim() && (
                    <div className="mt-3 p-3.5 rounded-2xl bg-gradient-to-br from-sky-50/90 to-cyan-50/40 border border-sky-200/80 text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                      <span className="font-extrabold text-sky-700">
                        {isVietnamese ? '💡 Giải thích: ' : '💡 Explanation: '}
                      </span>
                      {renderInlineCode(localizedExplanation(q).trim())}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ===== ACTIVE QUIZ INTERFACE =====
  const limitOptions = ['all', 20, 40, 60].filter(
    (opt) => opt === 'all' || allQuestions.length > opt
  );

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-4 py-3.5 sm:py-7">
      {/* Top Bar: Single Clean Row on Mobile with Hamburger Menu (☰) */}
      <div className="flex items-center justify-between gap-2.5 mb-3.5 sm:mb-5">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <Link
            to="/"
            aria-label="Về trang chủ"
            className="shrink-0 whitespace-nowrap px-3 py-2 sm:px-3.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-sky-50 hover:text-sky-700 hover:border-sky-200 font-bold text-sm shadow-2xs transition flex items-center gap-1.5"
          >
            <span>←</span>
            <span className="hidden sm:inline">Trang chủ</span>
          </Link>

          <div className="min-w-0 flex-1">
            <h1 className="text-sm sm:text-lg font-extrabold text-slate-800 truncate">
              {displayedSubjectName}
            </h1>
            <p className="text-[11px] sm:text-xs text-slate-500 truncate">
              Mỗi câu đúng: <strong className="text-sky-600">+{pointsPerQuestion}đ</strong> (Thang 10)
              {isShuffled && <span className="ml-1.5 text-violet-600 font-semibold">• Đã trộn</span>}
            </p>
          </div>
        </div>

        {/* Desktop Inline Controls (Hidden on mobile/tablet < lg) */}
        <div className="hidden lg:flex items-center gap-2 shrink-0">
          {limitOptions.length > 1 && (
            <div className="flex items-center bg-white border border-slate-200 rounded-xl p-1 shadow-2xs text-xs font-semibold">
              {limitOptions.map((opt) => (
                <button
                  key={opt}
                  onClick={() => handleChangeLimit(opt)}
                  className={`px-2.5 py-1 rounded-lg transition cursor-pointer whitespace-nowrap ${String(questionLimit) === String(opt)
                    ? 'bg-sky-500 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-100'
                    }`}
                >
                  {opt === 'all' ? `Tất cả (${allQuestions.length})` : `${opt} câu`}
                </button>
              ))}
            </div>
          )}

          <button
            onClick={handleToggleShuffle}
            className={`px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer whitespace-nowrap ${isShuffled
              ? 'bg-violet-100 border-violet-300 text-violet-700'
              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            title="Trộn ngẫu nhiên thứ tự câu hỏi"
          >
            🔀 {isShuffled ? 'Đã trộn đề' : 'Trộn câu'}
          </button>

          <button
            onClick={handleFinishEarly}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-500 to-teal-500 text-white hover:from-emerald-600 hover:to-teal-600 shadow-sm shadow-emerald-500/20 transition cursor-pointer whitespace-nowrap"
          >
            🏁 Nộp bài
          </button>
        </div>

        {canToggleLanguage && (
          <LanguageToggle language={contentLanguage} onChange={setContentLanguage} />
        )}

        {/* Mobile/Tablet Hamburger Button (3 gạch) */}
        <button
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Mở menu tùy chọn và bảng câu hỏi"
          className="lg:hidden shrink-0 w-10 h-10 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-sky-50 hover:text-sky-600 hover:border-sky-200 shadow-2xs flex items-center justify-center transition cursor-pointer relative"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="w-5 h-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
          {answeredCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-sky-500 text-white text-[10px] font-extrabold flex items-center justify-center">
              {answeredCount}
            </span>
          )}
        </button>
      </div>

      {/* MOBILE SLIDE-OVER HAMBURGER DRAWER */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />

          {/* Drawer Content */}
          <div className="relative z-10 w-[86%] max-w-sm bg-white h-full shadow-2xl flex flex-col animate-pop-in">
            {/* Drawer Header */}
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-sky-50 to-teal-50/60">
              <div className="min-w-0 pr-2">
                <h2 className="font-extrabold text-slate-800 text-base truncate">⚙️ Menu bài làm</h2>
                <p className="text-xs text-slate-500 truncate">{displayedSubjectName}</p>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Đóng menu"
                className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center font-bold cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            {/* Drawer Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              {/* Quick Actions */}
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-2.5">
                  Số lượng câu ôn tập
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {limitOptions.map((opt) => (
                    <button
                      key={opt}
                      onClick={() => handleChangeLimit(opt)}
                      className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${String(questionLimit) === String(opt)
                        ? 'bg-sky-500 border-sky-500 text-white shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-sky-50'
                        }`}
                    >
                      {opt === 'all' ? `Tất cả (${allQuestions.length})` : `${opt} câu`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Shuffle & Reset */}
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-2.5">
                  Tùy chọn đề
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={handleToggleShuffle}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center justify-center gap-1.5 ${isShuffled
                      ? 'bg-violet-100 border-violet-300 text-violet-700'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                  >
                    <span>🔀</span>
                    <span>{isShuffled ? 'Đã trộn đề' : 'Trộn câu'}</span>
                  </button>

                  <button
                    onClick={() => {
                      if (
                        answeredCount === 0 ||
                        window.confirm('Làm mới toàn bộ tiến trình đang làm?')
                      ) {
                        startFreshSession(allQuestions, questionLimit, isShuffled);
                      }
                    }}
                    className="py-2.5 px-3 rounded-xl text-xs font-bold border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 transition cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <span>🔄</span>
                    <span>Làm lại</span>
                  </button>
                </div>
              </div>

              {/* Question Palette inside Drawer */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                    🗺️ Bảng câu hỏi
                  </p>
                  <span className="text-xs font-bold text-sky-600">
                    {answeredCount}/{questions.length} đã làm
                  </span>
                </div>

                <div className="flex flex-wrap gap-3 text-[11px] font-semibold text-slate-600 mb-3 pb-2.5 border-b border-slate-100">
                  <span className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Đúng ({correctCount})
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" /> Sai ({wrongCount})
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-200 inline-block" /> Chưa ({unansweredCount})
                  </span>
                </div>

                <div className="grid grid-cols-6 gap-1.5 max-h-64 overflow-y-auto p-0.5">
                  {questions.map((_, idx) => {
                    const ans = answers[idx];
                    const isCurrent = idx === currentIndex;

                    let btnStyle = 'bg-slate-100 text-slate-600';
                    if (ans) {
                      btnStyle = ans.correct
                        ? 'bg-emerald-500 text-white'
                        : 'bg-rose-500 text-white';
                    }
                    if (isCurrent) {
                      btnStyle += ' ring-2 ring-sky-500 ring-offset-1 font-extrabold';
                    }

                    return (
                      <button
                        key={idx}
                        onClick={() => {
                          setExplanationOpen(true);
                          setCurrentIndex(idx);
                          setMobileMenuOpen(false);
                        }}
                        className={`h-9 rounded-xl text-xs font-bold transition cursor-pointer ${btnStyle}`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-slate-100 space-y-2 bg-slate-50/60">
              <button
                onClick={handleFinishEarly}
                className="w-full py-3 rounded-2xl text-sm font-extrabold bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/20 transition cursor-pointer"
              >
                🏁 Nộp bài & Xem tổng kết
              </button>
              <Link
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                className="block w-full py-2.5 rounded-2xl text-xs font-bold text-center bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 transition"
              >
                🏠 Quay về trang chủ
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* COMPACT MOBILE SCOREBOARD (< sm: sleek 4-col strip, >= sm: spacious 4 cards) */}
      <div className="grid grid-cols-4 gap-1.5 sm:hidden mb-3.5">
        <div
          key={`m-score-${correctCount}`}
          className="animate-score-bounce bg-white rounded-2xl py-2 px-1.5 border border-sky-200/90 shadow-2xs text-center"
        >
          <p className="text-[10px] font-bold text-slate-400 uppercase">Điểm</p>
          <p className="text-sm font-extrabold text-sky-600 leading-tight mt-0.5">
            {formattedScore10}
          </p>
          <p className="text-[10px] text-slate-400 font-semibold">thang 10</p>
        </div>

        <div
          key={`m-correct-${correctCount}`}
          className="animate-score-bounce bg-white rounded-2xl py-2 px-1.5 border border-emerald-200/90 shadow-2xs text-center"
        >
          <p className="text-[10px] font-bold text-slate-400 uppercase">Đúng</p>
          <p className="text-sm font-extrabold text-emerald-600 leading-tight mt-0.5">
            ✓ {correctCount}
          </p>
          <p className="text-[10px] text-emerald-600/80 font-semibold">{accuracyPercent}%</p>
        </div>

        <div
          key={`m-wrong-${wrongCount}`}
          className="animate-score-bounce bg-white rounded-2xl py-2 px-1.5 border border-rose-200/90 shadow-2xs text-center"
        >
          <p className="text-[10px] font-bold text-slate-400 uppercase">Sai</p>
          <p className="text-sm font-extrabold text-rose-600 leading-tight mt-0.5">
            ✕ {wrongCount}
          </p>
          <p className="text-[10px] text-slate-400 font-semibold">còn {unansweredCount}</p>
        </div>

        <div className="bg-white rounded-2xl py-2 px-1.5 border border-amber-200/90 shadow-2xs text-center">
          <p className="text-[10px] font-bold text-slate-400 uppercase">Giờ làm</p>
          <p className="text-sm font-extrabold text-amber-600 tabular-nums leading-tight mt-0.5">
            {formatTime(elapsedSeconds)}
          </p>
          <p className="text-[10px] text-slate-400 font-semibold">
            {answeredCount}/{questions.length}
          </p>
        </div>
      </div>

      {/* TABLET & DESKTOP SCOREBOARD (>= sm) */}
      <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div
          key={`score-${correctCount}`}
          className="animate-score-bounce bg-white rounded-2xl p-4 border border-sky-200/90 shadow-sm shadow-sky-100 flex items-center gap-3"
        >
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-400 to-cyan-500 text-white flex items-center justify-center text-xl shadow-sm shrink-0">
            🎯
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wide whitespace-nowrap">
              Điểm hiện tại
            </p>
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-extrabold text-sky-600">{formattedScore10}</span>
              <span className="text-xs font-bold text-slate-400">/ 10</span>
            </div>
            <p className="text-[11px] font-medium text-slate-500 truncate">
              Chính xác: <strong className="text-sky-700">{accuracyPercent}%</strong>
            </p>
          </div>
        </div>

        <div
          key={`correct-${correctCount}`}
          className="animate-score-bounce bg-white rounded-2xl p-4 border border-emerald-200/90 shadow-sm shadow-emerald-100 flex items-center gap-3"
        >
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-white flex items-center justify-center text-xl shadow-sm shrink-0">
            ✓
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wide whitespace-nowrap">
              Số câu đúng
            </p>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-extrabold text-emerald-600">{correctCount}</span>
              <span className="text-xs font-semibold text-slate-400">câu</span>
            </div>
            <p className="text-[11px] font-medium text-emerald-600">
              +{(correctCount * (10 / questions.length)).toFixed(2)} điểm
            </p>
          </div>
        </div>

        <div
          key={`wrong-${wrongCount}`}
          className="animate-score-bounce bg-white rounded-2xl p-4 border border-rose-200/90 shadow-sm shadow-rose-100 flex items-center gap-3"
        >
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-400 to-pink-500 text-white flex items-center justify-center text-xl shadow-sm shrink-0">
            ✕
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wide whitespace-nowrap">
              Số câu sai
            </p>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-extrabold text-rose-600">{wrongCount}</span>
              <span className="text-xs font-semibold text-slate-400">câu</span>
            </div>
            <p className="text-[11px] font-medium text-slate-500">
              Còn lại: {unansweredCount} câu
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-amber-200/90 shadow-sm shadow-amber-100 flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center text-xl shadow-sm shrink-0">
            ⏱️
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wide whitespace-nowrap">
              Thời gian làm
            </p>
            <div className="text-2xl font-extrabold text-amber-600 tabular-nums">
              {formatTime(elapsedSeconds)}
            </div>
            <p className="text-[11px] font-medium text-slate-500">
              Đã làm: {answeredCount}/{questions.length}
            </p>
          </div>
        </div>
      </div>

      {/* Main Layout: Question Area (Left 8 cols) + Desktop Question Palette (Right 4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* QUESTION CARD */}
        <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200/90 shadow-lg shadow-slate-200/50 p-4 sm:p-7">
          {/* Progress header inside card */}
          <div className="mb-4 sm:mb-5">
            <div className="flex items-center justify-between text-xs sm:text-sm font-bold mb-2">
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-sky-100 text-sky-700">
                  Câu {currentIndex + 1} / {questions.length}
                </span>
                {currentAnswer && (
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs ${currentAnswer.correct
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-rose-100 text-rose-700'
                      }`}
                  >
                    {currentAnswer.correct ? '✓ Đúng' : '✕ Sai'}
                  </span>
                )}
              </div>
              <span className="text-slate-500">
                Tiến độ: <strong className="text-sky-600">{progressPercent}%</strong>
              </span>
            </div>

            {/* Multi-segment visual progress bar */}
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden flex">
              <div
                className="h-full bg-emerald-400 transition-all duration-300"
                style={{ width: `${(correctCount / questions.length) * 100}%` }}
                title={`Đúng: ${correctCount}`}
              />
              <div
                className="h-full bg-rose-400 transition-all duration-300"
                style={{ width: `${(wrongCount / questions.length) * 100}%` }}
                title={`Sai: ${wrongCount}`}
              />
            </div>
          </div>

          {/* Question Text */}
          <QuestionContent
            text={localizedQuestion(question)}
            className="text-base sm:text-xl font-extrabold text-slate-800 leading-relaxed mb-4 sm:mb-6"
          />

          {/* Answer Options */}
          <div className="space-y-2.5 sm:space-y-3">
            {Object.entries(localizedOptions(question)).map(([key, value]) => {
              const isCorrectOption = key === question.answer;
              const isSelectedOption = key === selected;

              let cardClass =
                'bg-slate-50/70 hover:bg-sky-50/80 border-slate-200 hover:border-sky-300 text-slate-800 cursor-pointer';
              let badgeClass =
                'bg-white border border-slate-200 text-sky-600 group-hover:bg-sky-500 group-hover:text-white group-hover:border-sky-500';
              let statusTag = null;

              if (showAnswer) {
                if (isCorrectOption) {
                  cardClass =
                    'bg-emerald-50 border-emerald-500 text-emerald-950 ring-2 ring-emerald-200 cursor-default';
                  badgeClass = 'bg-emerald-500 text-white border-emerald-500';
                  statusTag = (
                    <span className="ml-auto shrink-0 text-[11px] sm:text-xs font-extrabold px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-emerald-500 text-white">
                      ✓ Đúng
                    </span>
                  );
                } else if (isSelectedOption) {
                  cardClass =
                    'bg-rose-50 border-rose-500 text-rose-950 ring-2 ring-rose-200 cursor-default';
                  badgeClass = 'bg-rose-500 text-white border-rose-500';
                  statusTag = (
                    <span className="ml-auto shrink-0 text-[11px] sm:text-xs font-extrabold px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-rose-500 text-white">
                      ✕ Chọn
                    </span>
                  );
                } else {
                  cardClass = 'bg-slate-50/40 border-slate-200/70 text-slate-400 opacity-75 cursor-default';
                  badgeClass = 'bg-slate-100 text-slate-400 border-slate-200';
                }
              }

              return (
                <button
                  key={key}
                  onClick={() => handleSelect(key)}
                  disabled={showAnswer}
                  className={`group w-full text-left p-3 sm:p-4 rounded-2xl border-2 transition-all duration-200 flex items-center gap-3 ${cardClass}`}
                >
                  <span
                    className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center shrink-0 transition-colors ${badgeClass}`}
                  >
                    {key}
                  </span>
                  <span className="font-medium text-sm sm:text-base leading-snug flex-1">
                    {renderInlineCode(value)}
                  </span>
                  {statusTag}
                </button>
              );
            })}
          </div>

          {/* EXPLANATION SECTION BELOW OPTIONS (Auto-shows after answering, collapsible) */}
          {showAnswer && (
            <div className="mt-4 sm:mt-5 animate-pop-in rounded-2xl border border-sky-200/90 bg-gradient-to-br from-sky-50/90 via-cyan-50/40 to-white shadow-2xs overflow-hidden">
              <button
                type="button"
                onClick={() => setExplanationOpen((prev) => !prev)}
                className="w-full px-3.5 sm:px-4 py-2.5 sm:py-3 flex items-center justify-between gap-2 text-left hover:bg-sky-100/40 transition cursor-pointer"
              >
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="w-7 h-7 rounded-xl bg-sky-500/15 text-sky-700 flex items-center justify-center text-sm shrink-0">
                    💡
                  </span>
                  <span className="font-extrabold text-sky-800 text-xs sm:text-sm">
                    {isVietnamese ? 'Giải thích đáp án' : 'Answer explanation'}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200">
                    Đáp án đúng: {question.answer}
                  </span>
                  {currentAnswer?.timeSpent && (
                    <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[11px] font-bold bg-white text-slate-500 border border-slate-200">
                      ⏱️ {currentAnswer.timeSpent}s
                    </span>
                  )}
                </div>

                <span className="shrink-0 text-[11px] sm:text-xs font-bold text-sky-700 bg-white/90 px-2.5 py-1 rounded-lg border border-sky-200/80">
                  {explanationOpen ? 'Thu gọn ▲' : 'Mở rộng ▼'}
                </span>
              </button>

              {explanationOpen && (
                <div className="px-3.5 sm:px-4 pb-3.5 sm:pb-4 pt-1 border-t border-sky-100/80 space-y-2">
                  {!currentAnswer?.correct && localizedOptions(question)?.[question.answer] && (
                    <div className="p-2.5 rounded-xl bg-emerald-50/80 border border-emerald-200/80 text-xs sm:text-sm text-emerald-900">
                      <span className="font-extrabold text-emerald-700">
                        ✓ {isVietnamese ? 'Đáp án' : 'Correct answer'} {question.answer}:{' '}
                      </span>
                      <span className="font-medium">{localizedOptions(question)[question.answer]}</span>
                    </div>
                  )}

                  {localizedExplanation(question) && localizedExplanation(question).trim() ? (
                    <div className="text-slate-700 text-xs sm:text-sm leading-relaxed whitespace-pre-line pt-0.5">
                      {renderInlineCode(localizedExplanation(question).trim())}
                    </div>
                  ) : (
                    <p className="text-slate-500 italic text-xs sm:text-sm pt-0.5">
                      {currentAnswer?.correct && localizedOptions(question)?.[question.answer] ? (
                        <>
                          <span className="not-italic font-semibold text-slate-700">
                            {isVietnamese ? 'Đáp án' : 'Correct answer'} {question.answer}: {localizedOptions(question)[question.answer]}.
                          </span>{' '}
                          (Chưa có ghi chú giải thích mở rộng cho câu hỏi này)
                        </>
                      ) : (
                        'Chưa có lời giải thích chi tiết trong dữ liệu cho câu hỏi này.'
                      )}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}


          {/* Navigation Footer */}
          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-2.5 sm:gap-3">
            <button
              onClick={handlePrev}
              disabled={currentIndex === 0}
              className="px-4 sm:px-5 py-3 rounded-2xl font-bold text-xs sm:text-sm bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-40 disabled:pointer-events-none transition cursor-pointer whitespace-nowrap"
            >
              ← Câu trước
            </button>

            {currentIndex >= questions.length - 1 ? (
              <button
                onClick={() => setFinished(true)}
                className="flex-1 py-3 px-4 rounded-2xl font-extrabold text-sm sm:text-base text-white bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 shadow-md shadow-emerald-500/25 transition cursor-pointer"
              >
                🎉 Hoàn thành & Xem điểm
              </button>
            ) : (
              <button
                onClick={handleNext}
                className={`flex-1 py-3 px-4 rounded-2xl font-extrabold text-sm sm:text-base transition cursor-pointer ${showAnswer
                  ? 'text-white bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-600 hover:to-cyan-600 shadow-md shadow-sky-500/25'
                  : 'text-sky-700 bg-sky-100 hover:bg-sky-200'
                  }`}
              >
                {showAnswer ? 'Câu tiếp theo →' : 'Bỏ qua / Câu tiếp →'}
              </button>
            )}
          </div>

          <p className="hidden sm:block text-center text-[11px] text-slate-400 mt-3">
            Mẹo: Nhấn phím <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200 font-semibold">A-D</kbd> hoặc <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200 font-semibold">1-4</kbd> để chọn nhanh, phím mũi tên <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200 font-semibold">←</kbd> <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200 font-semibold">→</kbd> để chuyển câu.
          </p>
        </div>

        {/* DESKTOP QUESTION PALETTE (Right 4 cols on lg+, on mobile it lives inside the Hamburger Drawer) */}
        <div className="hidden lg:block lg:col-span-4 bg-white rounded-3xl border border-slate-200/90 shadow-md p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-extrabold text-slate-800 text-sm uppercase tracking-wide">
              🗺️ Bảng câu hỏi
            </h3>
            <span className="text-xs font-bold text-slate-500">
              {answeredCount}/{questions.length} đã làm
            </span>
          </div>

          <div className="flex flex-wrap gap-3 text-xs font-semibold text-slate-600 mb-4 pb-3 border-b border-slate-100">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block" /> Đúng ({correctCount})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-rose-500 inline-block" /> Sai ({wrongCount})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-slate-200 inline-block" /> Chưa làm ({unansweredCount})
            </span>
          </div>

          <div className="grid grid-cols-5 xl:grid-cols-6 gap-2 max-h-80 overflow-y-auto pr-1 py-1">
            {questions.map((_, idx) => {
              const ans = answers[idx];
              const isCurrent = idx === currentIndex;

              let btnStyle = 'bg-slate-100 text-slate-600 hover:bg-sky-100 hover:text-sky-700';
              if (ans) {
                btnStyle = ans.correct
                  ? 'bg-emerald-500 text-white hover:bg-emerald-600'
                  : 'bg-rose-500 text-white hover:bg-rose-600';
              }
              if (isCurrent) {
                btnStyle += ' ring-2 ring-sky-500 ring-offset-2 font-extrabold';
              }

              return (
                <button
                  key={idx}
                  onClick={() => {
                    setExplanationOpen(true);
                    setCurrentIndex(idx);
                  }}
                  className={`h-9 rounded-xl text-xs font-bold transition cursor-pointer ${btnStyle}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
