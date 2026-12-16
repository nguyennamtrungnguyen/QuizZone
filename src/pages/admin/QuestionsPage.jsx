import { useState, useEffect, useCallback } from 'react';
import {
  getSubjects,
  getQuestions,
  addQuestion,
  updateQuestion,
  deleteQuestion,
} from '../../utils/dataManager';
import QuestionContent, { renderInlineCode } from '../../components/QuestionContent';

export default function QuestionsPage() {
  const [subjects, setSubjects] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [questions, setQuestions] = useState([]);
  const [search, setSearch] = useState('');
  const [expFilter, setExpFilter] = useState('all'); // 'all' | 'has_exp' | 'no_exp'
  const [showModal, setShowModal] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [form, setForm] = useState({
    question: '',
    options: { A: '', B: '', C: '', D: '' },
    answer: 'A',
    explanation: '',
  });
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 10;

  useEffect(() => {
    async function load() {
      const data = await getSubjects();
      setSubjects(data);
      if (data.length > 0) {
        setSelectedSubject(data[0].id);
      }
      setLoading(false);
    }
    load();
  }, []);

  const loadQuestions = useCallback(async (subjectId) => {
    if (!subjectId) return;
    const data = await getQuestions(subjectId);
    setQuestions(data);
    setCurrentPage(1);
  }, []);

  useEffect(() => {
    if (selectedSubject) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      loadQuestions(selectedSubject);
    }
  }, [selectedSubject, loadQuestions]);

  const handleOpenAdd = () => {
    setEditingQuestion(null);
    setForm({
      question: '',
      options: { A: '', B: '', C: '', D: '' },
      answer: 'A',
      explanation: '',
    });
    setShowModal(true);
  };

  const handleOpenEdit = (q) => {
    setEditingQuestion(q);
    setForm({
      question: q.question,
      options: { ...q.options },
      answer: q.answer,
      explanation: q.explanation || '',
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.question.trim()) {
      alert('Vui lòng nhập nội dung câu hỏi');
      return;
    }
    for (const key of ['A', 'B', 'C', 'D']) {
      if (!form.options[key]?.trim()) {
        alert(`Vui lòng nhập đáp án ${key}`);
        return;
      }
    }

    const cleanedPayload = {
      question: form.question.trim(),
      options: {
        A: form.options.A.trim(),
        B: form.options.B.trim(),
        C: form.options.C.trim(),
        D: form.options.D.trim(),
      },
      answer: form.answer,
      explanation: form.explanation.trim(),
    };

    if (editingQuestion) {
      const updated = await updateQuestion(selectedSubject, editingQuestion.id, cleanedPayload);
      setQuestions(updated);
    } else {
      const updated = await addQuestion(selectedSubject, cleanedPayload);
      setQuestions(updated);
    }

    setShowModal(false);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Bạn có chắc muốn xóa câu hỏi này?')) {
      const updated = await deleteQuestion(selectedSubject, id);
      setQuestions(updated);
    }
  };

  const hasExpCount = questions.filter((q) => Boolean(q.explanation && q.explanation.trim())).length;
  const noExpCount = questions.length - hasExpCount;

  const filtered = questions.filter((q) => {
    const qHasExp = Boolean(q.explanation && q.explanation.trim());
    if (expFilter === 'has_exp' && !qHasExp) return false;
    if (expFilter === 'no_exp' && qHasExp) return false;

    if (!search.trim()) return true;
    const kw = search.toLowerCase();
    return (
      q.question.toLowerCase().includes(kw) ||
      (q.explanation && q.explanation.toLowerCase().includes(kw))
    );
  });

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  if (loading) {
    return <div className="text-slate-500 font-medium">Đang tải danh sách câu hỏi...</div>;
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800">❓ Quản lý câu hỏi & Giải thích</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Xem, chỉnh sửa câu hỏi và bổ sung lời giải thích chi tiết cho từng đáp án
          </p>
        </div>
        <button
          onClick={handleOpenAdd}
          disabled={!selectedSubject}
          className="bg-gradient-to-r from-sky-500 to-cyan-500 text-white px-4 py-2.5 rounded-xl hover:from-sky-600 hover:to-cyan-600 transition text-sm font-bold shadow-sm shadow-sky-500/20 disabled:opacity-50 cursor-pointer"
        >
          + Thêm câu hỏi
        </button>
      </div>

      {/* Subject selector + search */}
      <div className="flex flex-wrap gap-3 mb-4">
        <select
          value={selectedSubject}
          onChange={(e) => {
            setSelectedSubject(e.target.value);
            setExpFilter('all');
          }}
          className="px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-400 outline-none bg-white font-semibold text-slate-700"
        >
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <input
          type="text"
          placeholder="🔍 Tìm trong câu hỏi hoặc lời giải thích..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setCurrentPage(1);
          }}
          className="flex-1 min-w-[220px] px-4 py-2.5 border border-slate-200 bg-white rounded-xl focus:ring-2 focus:ring-sky-400 outline-none"
        />
      </div>

      {/* Explanation status filter pills */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              setExpFilter('all');
              setCurrentPage(1);
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              expFilter === 'all'
                ? 'bg-sky-500 text-white shadow-2xs'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            Tất cả ({questions.length})
          </button>
          <button
            onClick={() => {
              setExpFilter('has_exp');
              setCurrentPage(1);
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              expFilter === 'has_exp'
                ? 'bg-emerald-500 text-white shadow-2xs'
                : 'bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100'
            }`}
          >
            💡 Đã có giải thích ({hasExpCount})
          </button>
          <button
            onClick={() => {
              setExpFilter('no_exp');
              setCurrentPage(1);
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              expFilter === 'no_exp'
                ? 'bg-amber-500 text-white shadow-2xs'
                : 'bg-amber-50 border border-amber-200 text-amber-700 hover:bg-amber-100'
            }`}
          >
            ⚠️ Chưa có giải thích ({noExpCount})
          </button>
        </div>

        <p className="text-xs font-semibold text-slate-500">
          Hiển thị: {filtered.length} câu hỏi
        </p>
      </div>

      {/* Question list */}
      <div className="space-y-3.5">
        {paged.map((q, idx) => {
          const hasExp = Boolean(q.explanation && q.explanation.trim());

          return (
            <div
              key={q.id}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700">
                      Câu {(currentPage - 1) * PAGE_SIZE + idx + 1} (ID: {q.id})
                    </span>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-emerald-100 text-emerald-700">
                      Đáp án: {q.answer}
                    </span>
                    {!hasExp && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200">
                        Chưa có giải thích
                      </span>
                    )}
                  </div>

                  <QuestionContent
                    text={q.question}
                    className="font-bold text-slate-800 mb-2.5"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-sm">
                    {Object.entries(q.options || {}).map(([key, val]) => (
                      <div
                        key={key}
                        className={`px-3 py-1.5 rounded-xl border ${
                          key === q.answer
                            ? 'bg-emerald-50/80 border-emerald-300 text-emerald-900 font-semibold'
                            : 'bg-slate-50/60 border-slate-200/70 text-slate-600'
                        }`}
                      >
                        <span className="font-bold mr-1">{key}.</span> {val}
                      </div>
                    ))}
                  </div>

                  {/* Explanation section below options in Admin */}
                  {hasExp ? (
                    <div className="mt-3 p-3 rounded-xl bg-gradient-to-r from-sky-50 to-cyan-50/50 border border-sky-200/80 text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                      <span className="font-extrabold text-sky-700">💡 Giải thích: </span>
                      {renderInlineCode(q.explanation.trim())}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(q)}
                      className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:text-sky-700 hover:underline cursor-pointer"
                    >
                      <span>+ Thêm lời giải thích cho câu này</span>
                    </button>
                  )}
                </div>

                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={() => handleOpenEdit(q)}
                    className="px-3 py-1.5 rounded-xl bg-sky-50 text-sky-700 hover:bg-sky-100 text-xs font-bold transition cursor-pointer"
                  >
                    ✏️ Sửa
                  </button>
                  <button
                    onClick={() => handleDelete(q.id)}
                    className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-bold transition cursor-pointer"
                  >
                    🗑️ Xóa
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {paged.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-400">
            Không có câu hỏi nào phù hợp bộ lọc hiện tại
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-6">
          <button
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-sky-50 disabled:opacity-40 text-sm font-bold cursor-pointer"
          >
            ←
          </button>
          <span className="text-sm font-semibold text-slate-600 px-2">
            Trang {currentPage} / {totalPages}
          </span>
          <button
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-sky-50 disabled:opacity-40 text-sm font-bold cursor-pointer"
          >
            →
          </button>
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl p-6 max-h-[90vh] overflow-y-auto animate-pop-in">
            <h2 className="text-xl font-extrabold text-slate-800 mb-4">
              {editingQuestion ? '✏️ Sửa câu hỏi & Giải thích' : '➕ Thêm câu hỏi mới'}
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">
                  Nội dung câu hỏi
                </label>
                <textarea
                  value={form.question}
                  onChange={(e) => setForm({ ...form, question: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-sky-400 outline-none resize-y"
                  placeholder="Nhập nội dung câu hỏi..."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {['A', 'B', 'C', 'D'].map((key) => (
                  <div key={key}>
                    <label className="block text-sm font-bold text-slate-700 mb-1">
                      Đáp án {key}
                    </label>
                    <textarea
                      value={form.options[key]}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          options: { ...form.options, [key]: e.target.value },
                        })
                      }
                      rows={2}
                      className="w-full px-3.5 py-2 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-sky-400 outline-none resize-y text-sm"
                      placeholder={`Nhập đáp án ${key}...`}
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Đáp án đúng</label>
                <select
                  value={form.answer}
                  onChange={(e) => setForm({ ...form, answer: e.target.value })}
                  className="px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-400 outline-none bg-white font-bold text-emerald-700"
                >
                  <option value="A">Đáp án A</option>
                  <option value="B">Đáp án B</option>
                  <option value="C">Đáp án C</option>
                  <option value="D">Đáp án D</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-bold text-sky-700 mb-1">
                  💡 Lời giải thích chi tiết (hiển thị phía dưới sau khi trả lời)
                </label>
                <textarea
                  value={form.explanation}
                  onChange={(e) => setForm({ ...form, explanation: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-2.5 border border-sky-200 bg-sky-50/40 rounded-2xl focus:bg-white focus:ring-2 focus:ring-sky-400 outline-none resize-y text-sm"
                  placeholder="Nhập giải thích vì sao đáp án này đúng (có thể xuống dòng)..."
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6 justify-end">
              <button
                onClick={() => setShowModal(false)}
                className="px-5 py-2.5 bg-slate-100 text-slate-700 font-bold rounded-xl hover:bg-slate-200 transition cursor-pointer"
              >
                Hủy
              </button>
              <button
                onClick={handleSave}
                className="px-5 py-2.5 bg-gradient-to-r from-sky-500 to-cyan-500 text-white font-bold rounded-xl hover:from-sky-600 hover:to-cyan-600 shadow-sm shadow-sky-500/20 transition cursor-pointer"
              >
                Lưu câu hỏi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
