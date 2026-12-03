import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function ResultDetail() {
  const { attemptId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const initials = (user?.full_name || 'U')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const backPath =
    user?.role === 'student' ? '/student/results' : '/results';

  useEffect(() => {
    loadResult();
  }, [attemptId]);

  const loadResult = async () => {
    try {
      const res = await api.get(`/attempts/${attemptId}/result`);
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load result');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f7f6f2] flex items-center justify-center text-gray-500">
        Loading result...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#f7f6f2] flex items-center justify-center px-4">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center max-w-md w-full">
          <p className="text-red-600 mb-4">{error || 'Result not found'}</p>
          <button
            onClick={() => navigate(backPath)}
            className="bg-[#1e3a5f] text-white px-5 py-2.5 rounded-xl text-sm"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  const warnings = data.proctoring_warnings || 0;
  const events = data.proctoring_events || [];

  return (
    <div className="min-h-screen bg-[#f7f6f2]">
      <nav className="bg-white/80 backdrop-blur border-b border-gray-100 px-6 py-4">
        <div className="max-w-lg mx-auto flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-lg bg-[#1e3a5f] flex items-center justify-center text-white text-sm font-bold">
              E
            </div>
            <span className="text-lg font-semibold text-[#1e3a5f]">ExamPro</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(backPath)}
              className="text-sm text-gray-600 hover:text-[#1e3a5f]"
            >
              Back
            </button>
            <div className="w-9 h-9 rounded-full bg-[#e8eef5] text-[#1e3a5f] flex items-center justify-center text-sm font-semibold">
              {initials}
            </div>
            <button
              onClick={() => {
                logout();
                navigate('/login');
              }}
              className="border border-gray-200 rounded-full px-3 py-1.5 text-sm text-gray-600"
            >
              Logout
            </button>
          </div>
        </div>
      </nav>

      <div className="max-w-lg mx-auto px-6 py-10">
        <p className="text-xs font-medium tracking-widest text-gray-400 uppercase mb-2">
          Assessment result
        </p>
        <h1 className="text-3xl font-bold text-[#1e3a5f] mb-8">Your score</h1>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center">
          <h2 className="text-xl font-bold text-[#1e3a5f] mb-1">
            {data.exam_title}
          </h2>
          <p className="text-sm text-gray-400 mb-4">Code: {data.exam_code}</p>

          {user?.role !== 'student' && (
            <p className="text-sm text-gray-600 mb-4">
              {data.student_name}
              {data.student_email ? ` · ${data.student_email}` : ''}
            </p>
          )}

          <div className="text-5xl font-bold text-[#1e3a5f] mb-2">
            {data.percentage}%
          </div>
          <p className="text-gray-500 mb-2">
            Score: {data.score} / {data.total_marks}
          </p>
          <div className="mb-6">
            <span
              className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${
                data.is_passed
                  ? 'bg-green-100 text-green-700'
                  : 'bg-red-100 text-red-700'
              }`}
            >
              {data.is_passed ? 'Passed' : 'Failed'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3 mb-6">
            <div className="bg-green-50 rounded-xl p-3">
              <div className="text-xl font-bold text-green-700">{data.correct}</div>
              <div className="text-xs text-green-600">Correct</div>
            </div>
            <div className="bg-red-50 rounded-xl p-3">
              <div className="text-xl font-bold text-red-700">{data.incorrect}</div>
              <div className="text-xs text-red-600">Incorrect</div>
            </div>
            <div className="bg-gray-50 rounded-xl p-3">
              <div className="text-xl font-bold text-gray-700">{data.unanswered}</div>
              <div className="text-xs text-gray-500">Unanswered</div>
            </div>
          </div>

          <p className="text-xs text-gray-400 mb-6">
            Submitted:{' '}
            {data.submitted_at
              ? new Date(data.submitted_at).toLocaleString()
              : '—'}
          </p>

          {/* ===== PROCTORING SECTION ===== */}
          <div className="mt-2 text-left border-t border-gray-100 pt-5">
            <h3 className="font-semibold text-[#1e3a5f] mb-2">Proctoring</h3>
            <p className="text-sm text-gray-600 mb-3">
              Warnings:{' '}
              <span
                className={
                  warnings > 0
                    ? 'text-orange-600 font-semibold'
                    : 'text-green-600 font-semibold'
                }
              >
                {warnings}
              </span>
            </p>

            {events.length === 0 ? (
              <p className="text-xs text-gray-400">
                No proctoring events recorded.
              </p>
            ) : (
              <ul className="space-y-2 max-h-48 overflow-y-auto">
                {events.map((ev, i) => (
                  <li
                    key={i}
                    className="bg-orange-50 text-orange-800 rounded-lg px-3 py-2 text-xs"
                  >
                    <span className="font-medium">{ev.type}</span>
                    {ev.detail ? ` — ${ev.detail}` : ''}
                    <div className="text-orange-500 mt-0.5">
                      {ev.at ? new Date(ev.at).toLocaleString() : ''}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <button
            onClick={() => navigate(backPath)}
            className="w-full mt-6 bg-[#1e3a5f] text-white py-3 rounded-xl font-medium hover:bg-[#162d4a]"
          >
            Back to Results →
          </button>
        </div>
      </div>
    </div>
  );
}