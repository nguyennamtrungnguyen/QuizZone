import { Link } from 'react-router-dom';
import { useState, useEffect } from 'react';

export default function Layout({ children }) {
  const [onlineUsers, setOnlineUsers] = useState(() => Math.floor(Math.random() * 50) + 15);

  useEffect(() => {
    const interval = setInterval(() => {
      setOnlineUsers((prev) => {
        const change = Math.floor(Math.random() * 5) - 2;
        const next = prev + change;
        return next > 0 ? next : 1;
      });
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="min-h-screen flex flex-col relative overflow-x-hidden bg-gradient-to-br from-sky-50 via-teal-50/40 to-amber-50/60 text-slate-800">
      {/* Decorative cheerful background blobs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10">
        <div className="animate-float-slow absolute -top-24 -left-24 w-96 h-96 rounded-full bg-sky-200/45 blur-3xl" />
        <div
          className="animate-float-slow absolute top-1/3 -right-24 w-96 h-96 rounded-full bg-amber-200/40 blur-3xl"
          style={{ animationDelay: '2s' }}
        />
        <div
          className="animate-float-slow absolute -bottom-24 left-1/3 w-96 h-96 rounded-full bg-emerald-200/40 blur-3xl"
          style={{ animationDelay: '4s' }}
        />
      </div>

      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-sky-100 shadow-xs">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link
            to="/"
            className="flex items-center gap-2.5 group"
          >
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-sky-500 to-emerald-400 flex items-center justify-center text-xl shadow-md shadow-sky-500/25 group-hover:scale-105 transition-transform">
              🚀
            </div>
            <div>
              <span className="text-xl font-extrabold bg-gradient-to-r from-sky-600 via-teal-500 to-emerald-500 bg-clip-text text-transparent">
                QuizZone
              </span>
              <span className="hidden sm:inline-block ml-2 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-700 border border-amber-200">
                Ôn tập vui vẻ ✨
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-emerald-50 border border-emerald-200/80 rounded-full text-xs">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="text-emerald-700 font-semibold">
                {onlineUsers} bạn đang học
              </span>
            </div>

            <Link
              to="/admin"
              className="px-3.5 py-1.5 rounded-xl text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-sky-100 hover:text-sky-700 transition"
            >
              ⚙️ Quản trị
            </Link>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="bg-white/75 backdrop-blur-sm border-t border-sky-100 py-5 px-4">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-slate-500 text-sm">
          <p className="font-medium text-center sm:text-left">
            © 2026 Hệ thống ôn tập — <span className="text-sky-600 font-semibold">Nguyễn Nam Trung Nguyên</span>
          </p>
          <div className="flex items-center gap-2 px-3.5 py-1 bg-emerald-50 border border-emerald-200 rounded-full">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
            </span>
            <span className="text-emerald-700 font-semibold text-xs">
              Đang truy cập: {onlineUsers}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
