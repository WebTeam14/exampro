import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const emptyQuestion = () => ({
  question_text: '',
  marks: 1,
  options: [
    { label: 'A', text: '', is_correct: false },
    { label: 'B', text: '', is_correct: false },
    { label: 'C', text: '', is_correct: false },
    { label: 'D', text: '', is_correct: false },
  ],
});

export default function CreateExam() {
  const [title, setTitle] = useState('');
  const [examCode, setExamCode] = useState('');
  const [duration, setDuration] = useState(60);
  const [questions, setQuestions] = useState([emptyQuestion()]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const initials = (user?.full_name || 'U')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const addQuestion = () => setQuestions([...questions, emptyQuestion()]);

  const removeQuestion = (index) => {
    if (questions.length === 1) {
      alert('At least one question is required');
      return;
    }
    setQuestions(questions.filter((_, i) => i !== index));
  };

  const updateQuestion = (index, field, value) => {
    const updated = [...questions];
    updated[index][field] = value;
    setQuestions(updated);
  };

  const updateOptionText = (qIndex, oIndex, value) => {
    const updated = [...questions];
    updated[qIndex].options[oIndex].text = value;
    setQuestions(updated);
  };

  const setCorrectOption = (qIndex, oIndex) => {
    const updated = [...questions];
    updated[qIndex].options = updated[qIndex].options.map((opt, i) => ({
      ...opt,
      is_correct: i === oIndex,
    }));
    setQuestions(updated);
  };

  const importQuestions = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target.result);
        if (data.title) setTitle(data.title);
        if (data.exam_code) setExamCode(data.exam_code);
        if (data.duration_minutes) setDuration(data.duration_minutes);

        if (!data.questions?.length) {
          alert('No questions found in this file');
          return;
        }

        setQuestions(
          data.questions.map((q) => ({
            question_text: q.question_text || '',
            marks: q.marks || 1,
            options: (q.options?.length >= 2
              ? q.options
              : emptyQuestion().options
            ).map((o, i) => ({
              label: o.label || ['A', 'B', 'C', 'D'][i],
              text: o.text || '',
              is_correct: !!o.is_correct,
            })),
          }))
        );
        alert(`Imported ${data.questions.length} question(s)`);
      } catch {
        alert('Invalid JSON file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.question_text.trim()) {
        alert(`Question ${i + 1} text is required`);
        setLoading(false);
        return;
      }
      if (!q.options.some((o) => o.is_correct)) {
        alert(`Question ${i + 1} must have one correct option`);
        setLoading(false);
        return;
      }
      for (const opt of q.options) {
        if (!opt.text.trim()) {
          alert(`All options of Question ${i + 1} are required`);
          setLoading(false);
          return;
        }
      }
    }

    try {
      const res = await api.post('/exams/', {
        title,
        exam_code: examCode,
        duration_minutes: Number(duration),
        questions,
      });
      const msg = `Exam created! Code: ${res.data.exam_code}`;
      setSuccess(msg);
      alert(msg);
      navigate('/exams');
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to create exam';
      setError(msg);
      alert(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f6f2]">
      <nav className="bg-white/80 backdrop-blur border-b border-gray-100 px-6 py-4">
        <div className="max-w-4xl mx-auto flex justify-between items-center">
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

      <div className="max-w-4xl mx-auto px-6 py-10">
        <p className="text-xs font-medium tracking-widest text-gray-400 uppercase mb-2">
          Exam setter
        </p>
        <h1 className="text-3xl font-bold text-[#1e3a5f] mb-1">Create Exam</h1>
        <p className="text-gray-500 text-sm mb-8">
          Add details and questions. You can publish later from My Exams.
        </p>

        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-xl mb-4 text-sm">
            {error}
          </div>
        )}
        {success && (
          <div className="bg-green-50 text-green-700 p-3 rounded-xl mb-4 text-sm">
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Exam details */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
            <h2 className="font-semibold text-[#1e3a5f]">Exam details</h2>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Exam title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]/20 focus:border-[#1e3a5f]"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Exam code
                </label>
                <input
                  type="text"
                  value={examCode}
                  onChange={(e) => setExamCode(e.target.value)}
                  placeholder="e.g. MATH101"
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]/20"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Duration (minutes)
                </label>
                <input
                  type="number"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  min="1"
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]/20"
                  required
                />
              </div>
            </div>
          </div>

          {/* Questions */}
          <div>
            <div className="flex flex-wrap items-center gap-3 mb-4">
              <h2 className="font-semibold text-[#1e3a5f] mr-auto">
                Questions ({questions.length})
              </h2>
              <label className="bg-indigo-50 text-indigo-700 px-4 py-2 rounded-xl text-sm font-medium cursor-pointer hover:bg-indigo-100">
                Import JSON
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={importQuestions}
                  className="hidden"
                />
              </label>
            </div>

            {questions.map((q, qIndex) => (
              <div
                key={qIndex}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-4"
              >
                <div className="flex justify-between items-center mb-3">
                  <h3 className="font-medium text-[#1e3a5f]">
                    Question {qIndex + 1}
                  </h3>
                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeQuestion(qIndex)}
                      className="text-red-500 text-sm hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>

                <textarea
                  value={q.question_text}
                  onChange={(e) =>
                    updateQuestion(qIndex, 'question_text', e.target.value)
                  }
                  placeholder="Question text"
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 mb-3 focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]/20"
                  rows={2}
                  required
                />

                <div className="w-28 mb-3">
                  <label className="text-xs text-gray-500">Marks</label>
                  <input
                    type="number"
                    value={q.marks}
                    onChange={(e) =>
                      updateQuestion(qIndex, 'marks', Number(e.target.value))
                    }
                    min="1"
                    className="w-full border border-gray-200 rounded-lg px-3 py-2"
                  />
                </div>

                <p className="text-xs text-gray-500 mb-2">
                  Options — select the correct one
                </p>
                {q.options.map((opt, oIndex) => (
                  <div key={oIndex} className="flex items-center gap-3 mb-2">
                    <input
                      type="radio"
                      name={`correct-${qIndex}`}
                      checked={opt.is_correct}
                      onChange={() => setCorrectOption(qIndex, oIndex)}
                    />
                    <span className="w-6 text-sm font-medium text-gray-600">
                      {opt.label}.
                    </span>
                    <input
                      type="text"
                      value={opt.text}
                      onChange={(e) =>
                        updateOptionText(qIndex, oIndex, e.target.value)
                      }
                      placeholder={`Option ${opt.label}`}
                      className="flex-1 border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]/20"
                      required
                    />
                  </div>
                ))}

                <button
                  type="button"
                  onClick={addQuestion}
                  className="mt-3 bg-yellow-100 text-yellow-800 px-4 py-2 rounded-xl text-sm font-medium hover:bg-yellow-200"
                >
                  + Add Question
                </button>
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto bg-[#1e3a5f] text-white px-8 py-3.5 rounded-xl font-medium hover:bg-[#162d4a] disabled:opacity-50"
          >
            {loading ? 'Creating...' : 'Create Exam →'}
          </button>
        </form>
      </div>
    </div>
  );
}