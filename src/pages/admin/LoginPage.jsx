import { useState } from 'react';
import { useNavigate, Link, Navigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const { login, isAdmin } = useAuth();
  const navigate = useNavigate();

  if (isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!username.trim() || !password.trim()) {
      setError('Vui lòng nhập đầy đủ thông tin');
      return;
    }

    const result = login(username, password);
    if (result.success) {
      navigate('/admin', { replace: true });
    } else {
      setError(result.message);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden bg-gradient-to-br from-sky-50 via-teal-50/50 to-amber-50/70 px-4">
      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10">
        <div className="animate-float-slow absolute -top-20 -left-20 w-80 h-80 rounded-full bg-sky-200/50 blur-3xl" />
        <div className="animate-float-slow absolute bottom-10 -right-20 w-80 h-80 rounded-full bg-emerald-200/50 blur-3xl" />
      </div>

      <div className="bg-white p-8 rounded-3xl border border-sky-100 shadow-xl shadow-sky-200/40 w-full max-w-md animate-pop-in">
        <div className="text-center mb-6">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-gradient-to-tr from-sky-500 to-emerald-400 flex items-center justify-center text-2xl text-white shadow-md shadow-sky-500/25">
            🔐
          </div>
          <h1 className="text-2xl font-extrabold text-slate-800">Đăng Nhập Quản Trị</h1>
          <p className="text-slate-500 text-sm mt-1">Quản lý môn học và kho câu hỏi QuizZone</p>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 mb-5 text-xs font-medium text-amber-800">
          ⚠️ Đây là authentication demo phía frontend phục vụ học tập & quản lý nhanh.
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1.5">Tên đăng nhập</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-4 py-2.5 border border-slate-200 bg-slate-50/60 rounded-2xl focus:bg-white focus:ring-2 focus:ring-sky-400 focus:border-sky-400 outline-none transition"
              placeholder="Nhập tên đăng nhập"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1.5">Mật khẩu</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2.5 border border-slate-200 bg-slate-50/60 rounded-2xl focus:bg-white focus:ring-2 focus:ring-sky-400 focus:border-sky-400 outline-none transition"
              placeholder="Nhập mật khẩu"
            />
          </div>

          {error && (
            <p className="text-rose-600 bg-rose-50 border border-rose-200 rounded-xl py-2 px-3 text-sm font-semibold text-center">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full bg-gradient-to-r from-sky-500 to-cyan-500 text-white py-3 rounded-2xl hover:from-sky-600 hover:to-cyan-600 transition font-bold shadow-md shadow-sky-500/25 cursor-pointer"
          >
            Đăng nhập ngay →
          </button>
        </form>

        <div className="mt-6 text-center">
          <Link to="/" className="text-sky-600 hover:text-sky-700 font-semibold text-sm">
            ← Quay về trang chủ
          </Link>
        </div>
      </div>
    </div>
  );
}
