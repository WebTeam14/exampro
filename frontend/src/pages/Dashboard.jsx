import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

function ActionRow({ icon, title, desc, cta, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group w-full flex items-center gap-4 sm:gap-5 px-4 sm:px-6 py-4 sm:py-5 text-left hover:bg-[#f7f9fc] transition"
    >
      <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-xl bg-yellow-100 flex items-center justify-center text-2xl group-hover:scale-105 transition-transform">
        {icon}
      </div>

      <div className="flex-1 min-w-0">
        <h3 className="font-bold text-[#1e3a5f] text-base sm:text-lg leading-tight">
          {title}
        </h3>
        <p className="text-sm text-gray-500 mt-0.5 truncate sm:whitespace-normal">
          {desc}
        </p>
      </div>

      <span className="hidden sm:inline text-sm font-medium text-[#1e3a5f] whitespace-nowrap group-hover:underline">
        {cta}
      </span>
      <span className="w-8 h-8 shrink-0 rounded-full bg-[#e8eef5] text-[#1e3a5f] flex items-center justify-center text-sm group-hover:bg-[#1e3a5f] group-hover:text-white transition">
        →
      </span>
    </button>
  );
}

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const firstName = user?.full_name?.split(' ')[0] || 'User';
  const initials = (user?.full_name || 'U')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const isStudent = user?.role === 'student';
  const isSetter =
    user?.role === 'exam_setter' || user?.role === 'super_admin';

  return (
    <div className="min-h-screen bg-[#f4f5f9]">
      {/* ================= TOP NAV (full width) ================= */}
      <nav className="bg-white/90 backdrop-blur border-b border-gray-100 px-4 sm:px-6 lg:px-10 py-3 sm:py-4 sticky top-0 z-30">
        <div className="w-full flex justify-between items-center gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#1e3a5f] flex items-center justify-center text-white shadow-sm">
              <svg
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                />
              </svg>
            </div>
            <span className="text-lg sm:text-xl font-bold text-[#1e3a5f] tracking-tight">
              ExamPro
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-4 justify-end">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-full bg-[#e8eef5] text-[#1e3a5f] flex items-center justify-center text-sm font-semibold ring-2 ring-white shadow-sm">
                {initials}
              </div>
              <div className="hidden sm:block text-right leading-tight">
                <div className="text-sm font-semibold text-gray-800">
                  {user?.full_name}
                </div>
                <div className="text-xs text-gray-500 capitalize">
                  {user?.role === 'exam_setter' ? 'Exam setter' : user?.role}
                </div>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 border border-gray-200 bg-white rounded-full px-3.5 py-1.5 text-sm text-gray-600 hover:bg-gray-50 hover:border-gray-300"
            >
              <span>↗</span> Logout
            </button>
          </div>
        </div>
      </nav>

      {/* ================= PAGE CONTENT (full width) ================= */}
      <main className="w-full px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
        {/* ---------- Hero banner ---------- */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1e3a5f] via-[#24466f] to-[#2d5a8e] text-white shadow-lg mb-8 sm:mb-10">
          {/* soft glow shapes */}
          <div className="pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full bg-yellow-300/20 blur-3xl"></div>
          <div className="pointer-events-none absolute -bottom-24 left-1/3 w-72 h-72 rounded-full bg-white/10 blur-3xl"></div>

          <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8 p-6 sm:p-8 lg:p-12">
            <div className="max-w-2xl">
              <div className="flex items-center gap-2 mb-4">
                <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></span>
                <span className="text-xs font-medium tracking-widest text-blue-100 uppercase">
                  Academic workspace
                </span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight mb-4">
                Welcome back,{' '}
                <span className="relative inline-block">
                  <span className="relative z-10">{firstName}</span>
                  <span className="absolute left-0 right-0 bottom-1 h-2.5 bg-yellow-400/70 rounded-sm"></span>
                </span>
              </h1>

              <p className="text-blue-100 text-sm sm:text-base leading-relaxed mb-6">
                {isStudent
                  ? 'Your assessments are ready when you are. Take them with confidence and keep every result easy to understand.'
                  : 'Create exams, publish assessments, and review student results from one calm workspace.'}
              </p>

              <div>
                <p className="text-xs font-medium tracking-widest text-blue-200 uppercase mb-2">
                  Viewing as
                </p>
                <div className="inline-flex rounded-full bg-white/10 border border-white/20 p-1 backdrop-blur">
                  {isStudent && (
                    <span className="px-4 py-1.5 rounded-full text-sm font-medium bg-white text-[#1e3a5f]">
                      Student
                    </span>
                  )}
                  {isSetter && (
                    <span className="px-4 py-1.5 rounded-full text-sm font-medium bg-white text-[#1e3a5f]">
                      Exam setter
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Decorative icons */}
            <div className="hidden lg:flex items-center justify-center relative w-72 h-48 shrink-0">
              <div className="absolute inset-0 bg-white/10 rounded-full blur-2xl"></div>
              <div className="relative text-7xl drop-shadow-lg">📋</div>
              <div className="absolute top-2 right-10 text-5xl drop-shadow">📝</div>
              <div className="absolute bottom-4 left-6 text-4xl drop-shadow">✏️</div>
              <div className="absolute bottom-2 right-4 text-4xl drop-shadow">⏱</div>
            </div>
          </div>
        </section>

        {/* ---------- Quick actions ---------- */}
        <section className="mb-10">
          <div className="mb-4">
            <h2 className="text-xl font-bold text-[#1e3a5f]">Quick actions</h2>
            <p className="text-sm text-gray-500">
              Jump straight back into your workspace.
            </p>
          </div>

          {/* One card, rows stacked one below the other */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm divide-y divide-gray-100 overflow-hidden">
            {/* ===== STUDENT ===== */}
            {isStudent && (
              <>
                <ActionRow
                  icon="📋"
                  title="Available Exams"
                  desc="View and take published exams"
                  cta="Start an exam"
                  onClick={() => navigate('/student/exams')}
                />
                <ActionRow
                  icon="📊"
                  title="My Results"
                  desc="View your past exam scores"
                  cta="See scores"
                  onClick={() => navigate('/student/results')}
                />
              </>
            )}

            {/* ===== EXAM SETTER / ADMIN ===== */}
            {isSetter && (
              <>
                <ActionRow
                  icon="✏️"
                  title="Create Exam"
                  desc="Build a new exam with questions"
                  cta="Create now"
                  onClick={() => navigate('/create-exam')}
                />
                <ActionRow
                  icon="📋"
                  title="My Exams"
                  desc="Publish, edit, or manage exams"
                  cta="Manage exams"
                  onClick={() => navigate('/exams')}
                />
                <ActionRow
                  icon="📊"
                  title="All Results"
                  desc="View student scores by exam"
                  cta="Open results"
                  onClick={() => navigate('/results')}
                />
                <ActionRow
                  icon="📈"
                  title="Analytics"
                  desc="Charts and stats for all exams"
                  cta="Open analytics"
                  onClick={() => navigate('/analytics')}
                />
              </>
            )}
          </div>
        </section>

        {/* ---------- Footer ---------- */}
        <footer className="border-t border-gray-200 pt-6">
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-gray-500">
            <span>🛡 Private results</span>
            <span>⏱ Timed assessments</span>
            <span>🎓 For learning teams</span>
          </div>
          <p className="text-xs text-gray-400 mt-3">
            ExamPro — a calm workspace for learning teams.
          </p>
        </footer>
      </main>
    </div>
  );
}