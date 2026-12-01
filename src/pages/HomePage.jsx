import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getSubjects, getQuestions } from '../utils/dataManager';

const CARD_THEMES = [
  {
    gradient: 'from-sky-400 to-cyan-500',
    badgeBg: 'bg-sky-50 text-sky-700 border-sky-200',
    btn: 'bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-600 hover:to-cyan-600 shadow-sky-500/25',
    ring: 'hover:border-sky-300',
    icon: '💡',
  },
  {
    gradient: 'from-emerald-400 to-teal-500',
    badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    btn: 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 shadow-emerald-500/25',
    ring: 'hover:border-emerald-300',
    icon: '🌿',
  },
  {
    gradient: 'from-amber-400 to-orange-500',
    badgeBg: 'bg-amber-50 text-amber-700 border-amber-200',
    btn: 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 shadow-amber-500/25',
    ring: 'hover:border-amber-300',
    icon: '⚡',
  },
  {
    gradient: 'from-rose-400 to-pink-500',
    badgeBg: 'bg-rose-50 text-rose-700 border-rose-200',
    btn: 'bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600 shadow-rose-500/25',
    ring: 'hover:border-rose-300',
    icon: '🎯',
  },
  {
    gradient: 'from-violet-400 to-fuchsia-500',
    badgeBg: 'bg-violet-50 text-violet-700 border-violet-200',
    btn: 'bg-gradient-to-r from-violet-500 to-fuchsia-500 hover:from-violet-600 hover:to-fuchsia-600 shadow-violet-500/25',
    ring: 'hover:border-violet-300',
    icon: '🚀',
  },
];

export default function HomePage() {
  const [subjects, setSubjects] = useState([]);
  const [questionCounts, setQuestionCounts] = useState({});
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const subjectsData = await getSubjects();
        setSubjects(subjectsData);

        const counts = {};
        for (const subject of subjectsData) {
          try {
            const questions = await getQuestions(subject.id);
            counts[subject.id] = questions.length;
          } catch {
            counts[subject.id] = 0;
          }
        }
        setQuestionCounts(counts);
      } catch (err) {
        console.error('Failed to load subjects:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const totalQuestions = Object.values(questionCounts).reduce((sum, c) => sum + c, 0);
  const filteredSubjects = subjects.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      (s.description && s.description.toLowerCase().includes(search.toLowerCase()))
  );

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-28 gap-4">
        <div className="w-12 h-12 border-4 border-sky-200 border-t-sky-500 rounded-full animate-spin" />
        <div className="text-slate-600 font-semibold text-lg">Đang tải danh sách môn học...</div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 sm:py-12">
      {/* Bright Hero Section */}
      <div className="text-center max-w-3xl mx-auto mb-10 animate-pop-in">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white border border-sky-200 shadow-xs text-sky-700 text-sm font-semibold mb-4">
          <span>🌟</span>
          <span>Chấm điểm tức thì • Bấm giờ thông minh • Dễ nhớ bài</span>
        </div>

        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 mb-4 leading-tight">
          Ôn Tập Trắc Nghiệm{' '}
          <span className="bg-gradient-to-r from-sky-500 via-teal-500 to-emerald-500 bg-clip-text text-transparent">
            Nhanh & Hiệu Quả
          </span>
        </h1>

        <p className="text-slate-600 text-base sm:text-lg mb-6">
          Chọn môn học bên dưới để bắt đầu luyện tập, theo dõi thời gian làm bài và biết ngay kết quả đúng/sai sau từng câu!
        </p>

        {/* Quick stats pills */}
        <div className="flex flex-wrap items-center justify-center gap-3 mb-7">
          <div className="px-4 py-2 rounded-2xl bg-white border border-sky-100 shadow-xs flex items-center gap-2 text-sm">
            <span className="text-lg">📚</span>
            <span className="text-slate-500">Môn học:</span>
            <span className="font-bold text-sky-600">{subjects.length}</span>
          </div>
          <div className="px-4 py-2 rounded-2xl bg-white border border-emerald-100 shadow-xs flex items-center gap-2 text-sm">
            <span className="text-lg">📝</span>
            <span className="text-slate-500">Tổng câu hỏi:</span>
            <span className="font-bold text-emerald-600">{totalQuestions}</span>
          </div>
          <div className="px-4 py-2 rounded-2xl bg-white border border-amber-100 shadow-xs flex items-center gap-2 text-sm">
            <span className="text-lg">⚡</span>
            <span className="font-semibold text-amber-600">Chấm điểm thang 10 trực tiếp</span>
          </div>
        </div>

        {/* Search input */}
        {subjects.length > 0 && (
          <div className="max-w-md mx-auto relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">🔍</span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm nhanh môn học của bạn..."
              className="w-full pl-11 pr-4 py-3 rounded-2xl bg-white border border-slate-200 shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-400 focus:border-sky-400 text-slate-700 placeholder:text-slate-400 transition"
            />
          </div>
        )}
      </div>

      {/* Subject Grid */}
      {subjects.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center max-w-md mx-auto shadow-sm">
          <div className="text-5xl mb-3">📭</div>
          <p className="text-xl font-bold text-slate-800 mb-1">Chưa có môn học nào</p>
          <p className="text-slate-500 text-sm">Hãy vào mục Quản trị để thêm môn học mới nhé!</p>
        </div>
      ) : filteredSubjects.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center max-w-md mx-auto shadow-sm">
          <div className="text-4xl mb-2">🔎</div>
          <p className="text-lg font-bold text-slate-800 mb-1">Không tìm thấy môn học phù hợp</p>
          <p className="text-slate-500 text-sm">Thử từ khóa khác nhé!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredSubjects.map((subject, index) => {
            const theme = CARD_THEMES[index % CARD_THEMES.length];
            const count = questionCounts[subject.id] || 0;

            return (
              <div
                key={subject.id}
                className={`group bg-white rounded-3xl border border-slate-200/80 ${theme.ring} shadow-md shadow-slate-200/50 hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 flex flex-col overflow-hidden`}
              >
                {/* Colorful top banner */}
                <div className={`bg-gradient-to-r ${theme.gradient} p-5 relative overflow-hidden`}>
                  <div className="absolute -right-4 -top-4 w-24 h-24 rounded-full bg-white/20 blur-md" />
                  <div className="flex items-start justify-between gap-3 relative z-10">
                    <div className="w-11 h-11 rounded-2xl bg-white/25 backdrop-blur-xs flex items-center justify-center text-2xl shadow-xs">
                      {theme.icon}
                    </div>
                    <span className="px-3 py-1 rounded-full bg-white/90 text-slate-800 font-bold text-xs shadow-xs">
                      📝 {count} câu hỏi
                    </span>
                  </div>
                  <h2 className="text-xl font-extrabold text-white mt-4 leading-snug line-clamp-2">
                    {subject.name}
                  </h2>
                </div>

                {/* Card body */}
                <div className="p-5 flex-1 flex flex-col justify-between gap-5">
                  <div>
                    <p className="text-slate-600 text-sm leading-relaxed">
                      {subject.description || 'Bộ câu hỏi trắc nghiệm ôn tập trọng tâm kèm giải thích chi tiết.'}
                    </p>
                    <div className="flex flex-wrap gap-2 mt-4">
                      <span className={`text-xs font-semibold px-2.5 py-1 rounded-lg border ${theme.badgeBg}`}>
                        ⏱️ Tính giờ trực tiếp
                      </span>
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-lg border bg-slate-50 text-slate-600 border-slate-200">
                        ✅ Biết kết quả ngay
                      </span>
                    </div>
                  </div>

                  <Link
                    to={`/quiz/${subject.id}`}
                    className={`w-full text-center text-white font-bold py-3 px-5 rounded-2xl shadow-md transition-all duration-200 flex items-center justify-center gap-2 ${theme.btn}`}
                  >
                    <span>Bắt đầu ôn tập</span>
                    <span className="group-hover:translate-x-1 transition-transform">→</span>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
