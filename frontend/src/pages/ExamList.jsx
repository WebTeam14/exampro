import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function ExamList() {
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const initials = (user?.full_name || 'U')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  useEffect(() => {
    fetchExams();
  }, []);

  const fetchExams = async () => {
    try {
      const res = await api.get('/exams/');
      setExams(res.data || []);
    } catch (err) {
      setError('Failed to load exams');
    } finally {
      setLoading(false);
    }
  };

  const handlePublish = async (examId) => {
    try {
      await api.post(`/exams/${examId}/publish`);
      setMessage('Exam published successfully');
      setError('');
      fetchExams();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to publish exam');
      setMessage('');
    }
  };

  const handleUnpublish = async (examId) => {
    try {
      await api.post(`/exams/${examId}/unpublish`);
      setMessage('Exam unpublished. You can edit it now.');
      setError('');
      fetchExams();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to unpublish exam');
      setMessage('');
    }
  };

  const handleDelete = async (examId, title) => {
    const ok = window.confirm(
      `Delete exam "${title}"?\n\nThis cannot be undone.`
    );
    if (!ok) return;

    try {
      await api.delete(`/exams/${examId}`);
      setMessage('Exam deleted successfully');
      setError('');
      fetchExams();
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to delete exam';
      setError(msg);
      setMessage('');
      alert(msg);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#f7f6f2]">
      {/* Nav */}
      <nav className="bg-white/80 backdrop-blur border-b border-gray-100 px-6 py-4">
        <div className="max-w-5xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-lg bg-[#1e3a5f] flex items-center justify-center text-white">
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
              onClick={() => navigate('/create-exam')}
              className="text-sm text-gray-600 hover:text-[#1e3a5f]"
            >
              Create Exam
            </button>
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-full bg-[#e8eef5] text-[#1e3a5f] flex items-center justify-center text-sm font-semibold">
                {initials}
              </div>
              <span className="hidden sm:block text-sm text-gray-700">
                {user?.full_name}
              </span>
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
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-medium tracking-widest text-gray-400 uppercase mb-2">
              Exam setter
            </p>
            <h1 className="text-3xl font-bold text-[#1e3a5f]">My Exams</h1>
            <p className="text-gray-500 text-sm mt-1">
              Publish, edit, unpublish, or delete your assessments.
            </p>
          </div>
          <button
            onClick={() => navigate('/create-exam')}
            className="bg-[#1e3a5f] text-white px-5 py-2.5 rounded-xl text-sm font-medium hover:bg-[#162d4a]"
          >
            + Create Exam
          </button>
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-xl mb-4 text-sm">
            {error}
          </div>
        )}
        {message && (
          <div className="bg-green-50 text-green-700 p-3 rounded-xl mb-4 text-sm">
            {message}
          </div>
        )}

        {loading ? (
          <p className="text-gray-500">Loading exams...</p>
        ) : exams.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-12 text-center">
            <div className="text-4xl mb-3">📋</div>
            <p className="text-gray-600 font-medium mb-1">No exams yet</p>
            <p className="text-sm text-gray-400 mb-4">
              Create your first exam to get started.
            </p>
            <button
              onClick={() => navigate('/create-exam')}
              className="bg-[#1e3a5f] text-white px-5 py-2.5 rounded-xl text-sm"
            >
              Create Exam
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {exams.map((exam) => (
              <div
                key={exam.id}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
              >
                <div>
                  <h3 className="font-semibold text-lg text-[#1e3a5f]">
                    {exam.title}
                  </h3>
                  <p className="text-sm text-gray-500 mt-1">
                    Code: {exam.exam_code} · {exam.duration_minutes} min ·{' '}
                    {exam.total_marks || 0} marks
                    {exam.total_questions != null &&
                      ` · ${exam.total_questions} questions`}
                  </p>
                  <span
                    className={`inline-block mt-2 text-xs px-2.5 py-1 rounded-full font-medium ${
                      exam.status === 'published'
                        ? 'bg-green-100 text-green-700'
                        : 'bg-yellow-100 text-yellow-800'
                    }`}
                  >
                    {exam.status}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => navigate(`/exams/${exam.id}/edit`)}
                    className="bg-yellow-100 text-yellow-800 px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-yellow-200"
                  >
                    Edit
                  </button>

                  {exam.status !== 'published' ? (
                    <button
                      onClick={() => handlePublish(exam.id)}
                      className="bg-[#1e3a5f] text-white px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-[#162d4a]"
                    >
                      Publish
                    </button>
                  ) : (
                    <button
                      onClick={() => handleUnpublish(exam.id)}
                      className="bg-orange-100 text-orange-800 px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-orange-200"
                    >
                      Unpublish
                    </button>
                  )}

                  <button
                    onClick={() => handleDelete(exam.id, exam.title)}
                    className="bg-red-50 text-red-600 px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-red-100"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}