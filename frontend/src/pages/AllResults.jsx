import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function AllResults() {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedExam, setSelectedExam] = useState('all');
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const initials = (user?.full_name || 'U')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  useEffect(() => {
    loadResults();
  }, []);

  const loadResults = async () => {
    try {
      const res = await api.get('/attempts/all-results');
      setResults(res.data || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load results');
    } finally {
      setLoading(false);
    }
  };

  const exams = useMemo(() => {
    const map = new Map();
    results.forEach((r) => {
      const key = r.exam_code || r.exam_title || 'unknown';
      if (!map.has(key)) {
        map.set(key, {
          key,
          title: r.exam_title || 'Unknown',
          code: r.exam_code || '',
          count: 0,
        });
      }
      map.get(key).count += 1;
    });
    return Array.from(map.values());
  }, [results]);

  const filtered = useMemo(() => {
    if (selectedExam === 'all') return results;
    return results.filter(
      (r) => (r.exam_code || r.exam_title || 'unknown') === selectedExam
    );
  }, [results, selectedExam]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#f7f6f2]">
      <nav className="bg-white/80 backdrop-blur border-b border-gray-100 px-6 py-4">
        <div className="max-w-5xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-lg bg-[#1e3a5f] flex items-center justify-center text-white text-sm font-bold">
              E
            </div>
            <span className="text-lg font-semibold text-[#1e3a5f]">ExamPro</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/dashboard')}
              className="text-sm text-gray-600 hover:text-[#1e3a5f]"
            >
              Dashboard
            </button>
            <button
              onClick={() => navigate('/exams')}
              className="text-sm text-gray-600 hover:text-[#1e3a5f]"
            >
              My Exams
            </button>
            <div className="w-9 h-9 rounded-full bg-[#e8eef5] text-[#1e3a5f] flex items-center justify-center text-sm font-semibold">
              {initials}
            </div>
            <button
              onClick={handleLogout}
              className="border border-gray-200 rounded-full px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50"
            >
              Logout
            </button>
          </div>
        </div>
      </nav>

      <div className="max-w-5xl mx-auto px-6 py-10">
        <p className="text-xs font-medium tracking-widest text-gray-400 uppercase mb-2">
          Exam setter
        </p>
        <h1 className="text-3xl font-bold text-[#1e3a5f] mb-1">All Results</h1>
        <p className="text-gray-500 text-sm mb-8">
          View student scores. Filter by exam to narrow the list.
        </p>

        {loading && <p className="text-gray-500">Loading...</p>}
        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-xl mb-4 text-sm">
            {error}
          </div>
        )}

        {!loading && results.length > 0 && (
          <div className="mb-6 max-w-sm">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Filter by exam
            </label>
            <select
              value={selectedExam}
              onChange={(e) => setSelectedExam(e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-4 py-3 bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]/20"
            >
              <option value="all">All Exams ({results.length})</option>
              {exams.map((exam) => (
                <option key={exam.key} value={exam.key}>
                  {exam.title}
                  {exam.code ? ` (${exam.code})` : ''} — {exam.count} students
                </option>
              ))}
            </select>
          </div>
        )}

        {!loading && filtered.length === 0 && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-12 text-center">
            <div className="text-4xl mb-3">📊</div>
            <p className="text-gray-600 font-medium">
              {results.length === 0
                ? 'No submitted results yet.'
                : 'No students for this exam.'}
            </p>
          </div>
        )}

        {!loading && filtered.length > 0 && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#f7f6f2] border-b border-gray-100">
                <tr>
                  <th className="px-4 py-3 font-medium text-gray-600">Student</th>
                  <th className="px-4 py-3 font-medium text-gray-600">Exam</th>
                  <th className="px-4 py-3 font-medium text-gray-600">Score</th>
                  <th className="px-4 py-3 font-medium text-gray-600">%</th>
                  <th className="px-4 py-3 font-medium text-gray-600">Result</th>
                  <th className="px-4 py-3 font-medium text-gray-600">Submitted</th>
                  <th className="px-4 py-3 font-medium text-gray-600">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr
                    key={r.attempt_id}
                    className="border-b border-gray-50 hover:bg-[#fafaf8]"
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#1e3a5f]">
                        {r.student_name}
                      </div>
                      <div className="text-xs text-gray-400">{r.student_email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div>{r.exam_title}</div>
                      <div className="text-xs text-gray-400">{r.exam_code}</div>
                    </td>
                    <td className="px-4 py-3">
                      {r.score}/{r.total_marks}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#1e3a5f]">
                      {r.percentage}%
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                          r.is_passed
                            ? 'bg-green-100 text-green-700'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {r.is_passed ? 'Passed' : 'Failed'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs">
                      {r.submitted_at
                        ? new Date(r.submitted_at).toLocaleString()
                        : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => navigate(`/results/${r.attempt_id}`)}
                        className="bg-[#1e3a5f] text-white px-3 py-1.5 rounded-lg text-sm hover:bg-[#162d4a]"
                      >
                        View Result
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}