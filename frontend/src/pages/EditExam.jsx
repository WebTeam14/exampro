import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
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

export default function EditExam() {
  const { examId } = useParams();
  const [title, setTitle] = useState('');
  const [examCode, setExamCode] = useState('');
  const [duration, setDuration] = useState(60);
  const [status, setStatus] = useState('draft');
  const [questions, setQuestions] = useState([emptyQuestion()]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const { user, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    loadExam();
  }, [examId]);

  const loadExam = async () => {
    try {
      const res = await api.get(`/exams/${examId}`);
      const data = res.data;
      setTitle(data.title || '');
      setExamCode(data.exam_code || '');
      setDuration(data.duration_minutes || 60);
      setStatus(data.status || 'draft');
      if (data.questions && data.questions.length > 0) {
        setQuestions(
          data.questions.map((q) => ({
            question_text: q.question_text || '',
            marks: q.marks || 1,
            options: (q.options || []).map((o) => ({
              label: o.label,
              text: o.text || '',
              is_correct: !!o.is_correct,
            })),
          }))
        );
      }
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to load exam';
      setError(msg);
      alert(msg);
    } finally {
      setLoading(false);
    }
  };

  const addQuestion = () => setQuestions([...questions, emptyQuestion()]);

  const importQuestions = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
  
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target.result);
  
        // Optional: fill exam details if present in file
        if (data.title) setTitle(data.title);
        if (data.exam_code) setExamCode(data.exam_code);
        if (data.duration_minutes) setDuration(data.duration_minutes);
  
        if (!data.questions || !Array.isArray(data.questions) || data.questions.length === 0) {
          alert('No questions found in this file');
          return;
        }
  
        const loaded = data.questions.map((q) => ({
          question_text: q.question_text || '',
          marks: q.marks || 1,
          options: (q.options && q.options.length >= 2
            ? q.options
            : [
                { label: 'A', text: '', is_correct: false },
                { label: 'B', text: '', is_correct: false },
                { label: 'C', text: '', is_correct: false },
                { label: 'D', text: '', is_correct: false },
              ]
          ).map((o, i) => ({
            label: o.label || ['A', 'B', 'C', 'D'][i] || String(i + 1),
            text: o.text || '',
            is_correct: !!o.is_correct,
          })),
        }));
  
        setQuestions(loaded);
        alert(`Imported ${loaded.length} question(s) successfully`);
      } catch (err) {
        alert('Invalid JSON file. Please check the format.');
      }
    };
    reader.readAsText(file);
    e.target.value = ''; // allow same file again
  };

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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.question_text.trim()) {
        alert(`Question ${i + 1} text is required`);
        setSaving(false);
        return;
      }
      if (!q.options.some((o) => o.is_correct)) {
        alert(`Question ${i + 1} must have one correct option`);
        setSaving(false);
        return;
      }
      for (const opt of q.options) {
        if (!opt.text.trim()) {
          alert(`All options of Question ${i + 1} are required`);
          setSaving(false);
          return;
        }
      }
    }

    try {
      const res = await api.put(`/exams/${examId}`, {
        title,
        exam_code: examCode,
        duration_minutes: Number(duration),
        questions,
      });
      const msg = res.data.message || 'Exam updated successfully';
      setSuccess(msg);
      alert(msg);
      navigate('/exams');
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to update exam';
      setError(msg);
      alert(msg);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        Loading exam...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <nav className="bg-white shadow px-6 py-4 flex justify-between items-center">
        <h1 className="text-xl font-bold text-blue-700">ExamPro – Edit Exam</h1>
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/exams')}
            className="text-sm text-blue-600 hover:underline"
          >
            My Exams
          </button>
          <span className="text-sm text-gray-600">{user?.full_name}</span>
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="bg-red-600 text-white px-3 py-1 rounded text-sm"
          >
            Logout
          </button>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto p-6">
        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold">Edit Exam</h2>
            <span
              className={`px-3 py-1 rounded text-sm ${
                status === 'published'
                  ? 'bg-green-100 text-green-700'
                  : 'bg-gray-100 text-gray-700'
              }`}
            >
              {status}
            </span>
          </div>

          {error && (
            <div className="bg-red-100 text-red-700 p-3 rounded mb-4 text-sm">
              {error}
            </div>
          )}
          {success && (
            <div className="bg-green-100 text-green-700 p-3 rounded mb-4 text-sm">
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-8">
            <div className="space-y-4 border-b pb-6">
              <div>
                <label className="block text-sm font-medium mb-1">Exam Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Exam Code</label>
                  <input
                    type="text"
                    value={examCode}
                    onChange={(e) => setExamCode(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Duration (minutes)
                  </label>
                  <input
                    type="number"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2"
                    min="1"
                    required
                  />
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-lg font-semibold mb-4">
                Questions ({questions.length})
              </h3>
              <div className="flex flex-wrap items-center gap-3 mb-4">
                <h3 className="text-lg font-semibold mr-auto">
                 Questions ({questions.length})
                </h3>

                <label className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700 cursor-pointer">
                  Import Questions (JSON)
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={importQuestions}
                    className="hidden"
                  />
                </label>
              </div>

              {questions.map((q, qIndex) => (
                <div key={qIndex} className="border rounded-xl p-5 mb-4 bg-gray-50">
                  <div className="flex justify-between mb-3">
                    <h4 className="font-medium">Question {qIndex + 1}</h4>
                    {questions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeQuestion(qIndex)}
                        className="text-red-600 text-sm"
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
                    className="w-full border rounded-lg px-3 py-2 mb-3"
                    rows="2"
                    required
                  />
                  <div className="w-32 mb-3">
                    <label className="text-sm">Marks</label>
                    <input
                      type="number"
                      value={q.marks}
                      onChange={(e) =>
                        updateQuestion(qIndex, 'marks', Number(e.target.value))
                      }
                      className="w-full border rounded-lg px-3 py-2"
                      min="1"
                    />
                  </div>
                  {q.options.map((opt, oIndex) => (
                    <div key={oIndex} className="flex items-center gap-3 mb-2">
                      <input
                        type="radio"
                        name={`correct-${qIndex}`}
                        checked={opt.is_correct}
                        onChange={() => setCorrectOption(qIndex, oIndex)}
                      />
                      <span className="w-6">{opt.label}.</span>
                      <input
                        type="text"
                        value={opt.text}
                        onChange={(e) =>
                          updateOptionText(qIndex, oIndex, e.target.value)
                        }
                        className="flex-1 border rounded-lg px-3 py-2"
                        required
                      />
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={addQuestion}
                    className="mt-3 bg-green-600 text-white px-4 py-2 rounded text-sm"
                  >
                    + Add Question
                  </button>
                </div>
              ))}
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={saving}
                className="bg-blue-600 text-white px-8 py-3 rounded-lg disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
              <button
                type="button"
                onClick={() => navigate('/exams')}
                className="bg-gray-300 px-6 py-3 rounded-lg"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}