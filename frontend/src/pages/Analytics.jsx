import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';

const PIE_COLORS = ['#22c55e', '#ef4444'];

export default function Analytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedExamId, setSelectedExamId] = useState('all');
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const initials = (user?.full_name || 'U')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  useEffect(() => {
    loadAnalytics(selectedExamId);
  }, [selectedExamId]);

  const loadAnalytics = async (examId) => {
    setLoading(true);
    setError('');
    try {
      const url =
        examId && examId !== 'all'
          ? `/attempts/analytics/summary?exam_id=${examId}`
          : '/attempts/analytics/summary';
      const res = await api.get(url);
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  };

  const passFailData = data
    ? [
        { name: 'Passed', value: data.passed },
        { name: 'Failed', value: data.failed },
      ]
    : [];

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
              onClick={() => navigate('/results')}
              className="text-sm text-gray-600 hover:text-[#1e3a5f]"
            >
              All Results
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

      <div className="max-w-5xl mx-auto px-6 py-10">
        <p className="text-xs font-medium tracking-widest text-gray-400 uppercase mb-2">
          Exam setter
        </p>
        <h1 className="text-3xl font-bold text-[#1e3a5f] mb-1">Analytics</h1>
        <p className="text-gray-500 text-sm mb-6">
          Overview of exams and scores. Filter by exam for exam-wise stats.
        </p>

        {/* Exam filter */}
        <div className="mb-8 max-w-sm">
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Filter by exam
          </label>
          <select
            value={selectedExamId}
            onChange={(e) => setSelectedExamId(e.target.value)}
            className="w-full border border-gray-200 rounded-xl px-4 py-3 bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]/20"
          >
            <option value="all">All exams</option>
            {(data?.by_exam || []).map((exam) => (
              <option key={exam.exam_id} value={exam.exam_id}>
                {exam.title}
                {exam.exam_code ? ` (${exam.exam_code})` : ''} — {exam.attempts}{' '}
                attempts
              </option>
            ))}
          </select>
        </div>

        {loading && <p className="text-gray-500">Loading analytics...</p>}
        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-xl mb-4 text-sm">
            {error}
          </div>
        )}

        {data && !loading && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              {[
                {
                  label: selectedExamId === 'all' ? 'Total exams' : 'Selected',
                  value:
                    selectedExamId === 'all' ? data.total_exams : '1 exam',
                },
                { label: 'Attempts', value: data.total_attempts },
                { label: 'Avg score', value: `${data.avg_percentage}%` },
                { label: 'Pass rate', value: `${data.pass_rate}%` },
              ].map((card) => (
                <div
                  key={card.label}
                  className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5"
                >
                  <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">
                    {card.label}
                  </p>
                  <p className="text-2xl font-bold text-[#1e3a5f]">{card.value}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                <h3 className="font-semibold text-[#1e3a5f] mb-4">
                  Score distribution
                </h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.score_distribution}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                      <XAxis dataKey="range" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#1e3a5f" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                <h3 className="font-semibold text-[#1e3a5f] mb-4">
                  Pass vs fail
                </h3>
                <div className="h-64">
                  {data.total_attempts === 0 ? (
                    <p className="text-gray-400 text-sm text-center pt-20">
                      No attempts yet
                    </p>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={passFailData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          outerRadius={80}
                          label
                        >
                          {passFailData.map((_, i) => (
                            <Cell
                              key={i}
                              fill={PIE_COLORS[i % PIE_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </div>

            {/* By exam table – always show all exams for overview */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-x-auto">
              <div className="px-5 py-4 border-b border-gray-50">
                <h3 className="font-semibold text-[#1e3a5f]">By exam</h3>
              </div>
              {data.by_exam.length === 0 ? (
                <p className="p-6 text-gray-400 text-sm">No exams yet</p>
              ) : (
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#f7f6f2]">
                    <tr>
                      <th className="px-4 py-3 font-medium text-gray-600">Exam</th>
                      <th className="px-4 py-3 font-medium text-gray-600">Attempts</th>
                      <th className="px-4 py-3 font-medium text-gray-600">Avg %</th>
                      <th className="px-4 py-3 font-medium text-gray-600">Passed</th>
                      <th className="px-4 py-3 font-medium text-gray-600">Failed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.by_exam.map((row) => (
                      <tr
                        key={row.exam_id}
                        className={`border-b border-gray-50 ${
                          selectedExamId === row.exam_id ? 'bg-yellow-50' : ''
                        }`}
                      >
                        <td className="px-4 py-3">
                          <div className="font-medium text-[#1e3a5f]">
                            {row.title}
                          </div>
                          <div className="text-xs text-gray-400">
                            {row.exam_code}
                          </div>
                        </td>
                        <td className="px-4 py-3">{row.attempts}</td>
                        <td className="px-4 py-3 font-semibold">
                          {row.avg_percentage}%
                        </td>
                        <td className="px-4 py-3 text-green-600">{row.passed}</td>
                        <td className="px-4 py-3 text-red-600">{row.failed}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}