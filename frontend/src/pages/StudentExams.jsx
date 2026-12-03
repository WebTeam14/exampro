import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function StudentExams() {
  const [exams, setExams] = useState([]);
  const [submittedExamIds, setSubmittedExamIds] = useState(new Set());
  const [submittedCodes, setSubmittedCodes] = useState(new Set());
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

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const examsRes = await api.get('/exams/published');
      setExams(examsRes.data || []);

      try {
        const resultsRes = await api.get('/attempts/my-results');
        const rows = resultsRes.data || [];

        const ids = new Set();
        const codes = new Set();

        rows.forEach((r) => {
          if (r.exam_id) ids.add(String(r.exam_id));
          if (r.exam_code) codes.add(String(r.exam_code));
        });

        setSubmittedExamIds(ids);
        setSubmittedCodes(codes);
      } catch (resultsErr) {
        console.log('Could not load my-results', resultsErr);
        // still show exams; buttons may stay enabled if results fail
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load exams');
    } finally {
      setLoading(false);
    }
  };

  const isSubmitted = (exam) => {
    const byId = exam?.id != null && submittedExamIds.has(String(exam.id));
    const byCode =
      exam?.exam_code != null && submittedCodes.has(String(exam.exam_code));
    return byId || byCode;
  };

  const startExam = (exam) => {
    if (isSubmitted(exam)) return;
    navigate(`/exam/${exam.id}/start`);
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
              onClick={() => navigate('/student/results')}
              className="text-sm text-gray-600 hover:text-[#1e3a5f]"
            >
              My Results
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
          Student
        </p>
        <h1 className="text-3xl font-bold text-[#1e3a5f] mb-1">Available Exams</h1>
        <p className="text-gray-500 text-sm mb-8">
          Published exams you can take. One attempt per exam.
        </p>

        {loading && <p className="text-gray-500">Loading exams...</p>}
        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-xl mb-4 text-sm">
            {error}
          </div>
        )}

        {!loading && exams.length === 0 && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-12 text-center">
            <div className="text-4xl mb-3">📋</div>
            <p className="text-gray-600 font-medium">No published exams yet</p>
            <p className="text-sm text-gray-400 mt-1">
              Check back when your exam setter publishes an assessment.
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {exams.map((exam) => {
            const done = isSubmitted(exam);

            return (
              <div
                key={exam.id}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 flex flex-col"
              >
                <div className="w-10 h-10 rounded-xl bg-yellow-100 flex items-center justify-center text-xl mb-4">
                  📋
                </div>
                <h3 className="font-bold text-lg text-[#1e3a5f] mb-1">
                  {exam.title}
                </h3>
                <p className="text-sm text-gray-500 mb-2">
                  Code: {exam.exam_code} · {exam.duration_minutes} min ·{' '}
                  {exam.total_marks || 0} marks
                  {exam.total_questions != null &&
                    ` · ${exam.total_questions} questions`}
                </p>

                {done && (
                  <span className="text-xs mb-3 inline-block px-2 py-1 rounded-lg bg-gray-100 text-gray-600 w-fit">
                    Already submitted
                  </span>
                )}

                <button
                  type="button"
                  disabled={done}
                  onClick={() => startExam(exam)}
                  className={`mt-auto px-4 py-2.5 rounded-xl text-sm font-medium w-full sm:w-auto ${
                    done
                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                      : 'bg-[#1e3a5f] text-white hover:bg-[#162d4a]'
                  }`}
                >
                  {done ? 'Submitted' : 'Start exam →'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}