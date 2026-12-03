import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../services/api';
import * as faceapi from 'face-api.js';

export default function TakeExam() {
  const { examId } = useParams();
  const navigate = useNavigate();

  const [attemptId, setAttemptId] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [expiresAt, setExpiresAt] = useState(null);
  const [timeLeft, setTimeLeft] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [cameraError, setCameraError] = useState('');
  const [warnings, setWarnings] = useState(0);
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [banner, setBanner] = useState(''); // on-screen msg instead of alert()

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const attemptIdRef = useRef(null);
  const lastFaceEventRef = useRef(0);
  const submittingRef = useRef(false);
  const hasBeenFullscreenRef = useRef(false);
  const proctoringArmedRef = useRef(false);
  const lastFsExitRef = useRef(0);
  const noFaceStreakRef = useRef(0);
  const multiFaceStreakRef = useRef(0);

  useEffect(() => {
    attemptIdRef.current = attemptId;
  }, [attemptId]);

  const showBanner = (msg) => {
    setBanner(msg);
    setTimeout(() => setBanner(''), 4000);
  };

  const logEvent = async (event_type, detail = '') => {
    const id = attemptIdRef.current;
    if (!id) return;
    try {
      const res = await api.post(`/attempts/${id}/proctoring-event`, {
        event_type,
        detail,
      });
      const w = res.data.warnings || 0;
      setWarnings(w);
      if (w === 1) showBanner('Proctoring warning 1 of 3');
      if (w === 2) showBanner('Proctoring warning 2 of 3 — one more submits the exam');
    } catch (err) {
      console.log('Proctoring log failed', err);
    }
  };

  const enterFullscreen = async () => {
    try {
      const el = document.documentElement;
      if (!document.fullscreenElement && el.requestFullscreen) {
        await el.requestFullscreen();
      }
      hasBeenFullscreenRef.current = true;
      setIsFullscreen(!!document.fullscreenElement);
    } catch (err) {
      console.log('Fullscreen failed:', err);
      setIsFullscreen(false);
      showBanner('Click “Enter fullscreen” to continue in fullscreen');
    }
  };

  const stopProctoring = () => {
    proctoringArmedRef.current = false;
    streamRef.current?.getTracks()?.forEach((t) => t.stop());
    streamRef.current = null;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const startExam = async () => {
    try {
      const startRes = await api.post(`/attempts/start/${examId}`);
      setAttemptId(startRes.data.attempt_id);
      setExpiresAt(startRes.data.expires_at);

      const qRes = await api.get(
        `/attempts/${startRes.data.attempt_id}/questions`
      );
      setQuestions(qRes.data.questions || []);
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to start exam';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const selectAnswer = async (questionOrder, optionLabel) => {
    setAnswers((prev) => ({ ...prev, [String(questionOrder)]: optionLabel }));
    try {
      await api.post(`/attempts/${attemptId}/answer`, {
        question_order: questionOrder,
        selected_label: optionLabel,
      });
    } catch (err) {
      showBanner(err.response?.data?.error || 'Failed to save answer');
    }
  };

  const handleSubmit = async (isAuto = false) => {
    if (submittingRef.current || result) return;
    submittingRef.current = true;
    setSubmitting(true);
    stopProctoring();

    try {
      await api.post(`/attempts/${attemptId}/submit`);
      const res = await api.get(`/attempts/${attemptId}/result`);
      setResult(res.data);
      if (isAuto) {
        // alert only AFTER leaving fullscreen (submit already exited)
        setTimeout(() => {
          window.alert(
            warnings >= 3
              ? 'Warning limit reached. Exam submitted automatically.'
              : 'Time is over! Exam submitted automatically.'
          );
        }, 100);
      }
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to submit exam';
      setError(msg);
      submittingRef.current = false;
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    startExam();
  }, []);

  useEffect(() => {
    const loadModels = async () => {
      try {
        const MODEL_URL =
          'https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@master/weights';
        await faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL);
        setModelsLoaded(true);
      } catch (err) {
        console.log('Face models failed to load', err);
      }
    };
    loadModels();
  }, []);

  // Camera FIRST, then fullscreen (critical order)
  useEffect(() => {
    if (!attemptId || result) return;

    let cancelled = false;

    const setup = async () => {
      // 1) Camera first (permission dialog must happen BEFORE fullscreen)
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 640 },
            height: { ideal: 480 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch {
        setCameraError('Camera access denied or unavailable');
        // log after arming; soft log now without alert
        logEvent('camera_denied', 'User denied camera');
      }

      if (cancelled) return;

      // 2) Then fullscreen
      await enterFullscreen();

      // 3) Arm proctoring after things settle
      setTimeout(() => {
        if (!cancelled) proctoringArmedRef.current = true;
      }, 2000);
    };

    setup();

    return () => {
      cancelled = true;
      proctoringArmedRef.current = false;
      streamRef.current?.getTracks()?.forEach((t) => t.stop());
    };
  }, [attemptId, result]);

  // Tab + fullscreen listeners (no alert — keeps fullscreen)
  useEffect(() => {
    if (!attemptId || result) return;

    const onVisibility = () => {
      if (!proctoringArmedRef.current) return;
      if (document.hidden) {
        logEvent('tab_blur', 'Student left the exam tab');
        showBanner('Warning: Do not leave the exam tab');
      }
    };

    const onFullscreen = () => {
      const fs = !!document.fullscreenElement;
      setIsFullscreen(fs);

      if (fs) {
        hasBeenFullscreenRef.current = true;
        return;
      }

      if (!proctoringArmedRef.current || !hasBeenFullscreenRef.current) {
        return;
      }

      // Debounce rapid exit events
      const now = Date.now();
      if (now - lastFsExitRef.current < 3000) return;
      lastFsExitRef.current = now;

      logEvent('fullscreen_exit', 'Student exited fullscreen');
      showBanner('Stay in fullscreen — click Enter fullscreen if needed');

      // Re-enter WITHOUT alert
      setTimeout(() => {
        enterFullscreen();
      }, 500);
    };

    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('fullscreenchange', onFullscreen);
    };
  }, [attemptId, result]);

    // Face count — stable detection (avoids false no_face)
    useEffect(() => {
      if (!attemptId || result || !modelsLoaded) return;
  
      const interval = setInterval(async () => {
        if (!proctoringArmedRef.current) return;
  
        const video = videoRef.current;
        if (!video || video.readyState < 3) return;
        if (!video.videoWidth || !video.videoHeight) return;
  
        try {
          const detections = await faceapi.detectAllFaces(
            video,
            new faceapi.TinyFaceDetectorOptions({
              inputSize: 416,       // better accuracy (was 224)
              scoreThreshold: 0.3,  // less strict (was 0.5)
            })
          );
  
          const count = detections.length;
          const now = Date.now();
  
          // Face OK → reset streaks
          if (count === 1) {
            noFaceStreakRef.current = 0;
            multiFaceStreakRef.current = 0;
            return;
          }
  
          if (count === 0) {
            noFaceStreakRef.current += 1;
            multiFaceStreakRef.current = 0;
  
            // Need 3 failed checks in a row (~9 seconds) before warning
            if (
              noFaceStreakRef.current >= 3 &&
              now - lastFaceEventRef.current >= 10000
            ) {
              lastFaceEventRef.current = now;
              noFaceStreakRef.current = 0;
              logEvent('no_face', 'No face detected in camera');
              showBanner('No face detected — stay in front of the camera');
            }
            return;
          }
  
          // count >= 2
          multiFaceStreakRef.current += 1;
          noFaceStreakRef.current = 0;
  
          if (
            multiFaceStreakRef.current >= 2 &&
            now - lastFaceEventRef.current >= 10000
          ) {
            lastFaceEventRef.current = now;
            multiFaceStreakRef.current = 0;
            logEvent('multi_face', `${count} faces detected`);
            showBanner('Multiple faces detected');
          }
        } catch (err) {
          console.log('Face detect error', err);
        }
      }, 3000);
  
      return () => clearInterval(interval);
    }, [attemptId, result, modelsLoaded]);

  // Timer
  useEffect(() => {
    if (!expiresAt || result) return;

    const updateTimer = () => {
      const now = new Date();
      const end = new Date(expiresAt);
      const diff = end.getTime() - now.getTime();
      if (Number.isNaN(diff)) return;

      if (diff <= 0) {
        setTimeLeft('00:00');
        handleSubmit(true);
        return;
      }

      const minutes = Math.floor(diff / 60000);
      const seconds = Math.floor((diff % 60000) / 1000);
      setTimeLeft(
        `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
      );
    };

    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [expiresAt, result]);

  // Warning limit 3
  useEffect(() => {
    if (!attemptId || result || loading) return;
    if (warnings >= 3) {
      handleSubmit(true);
    }
  }, [warnings, attemptId, result, loading]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-lg">Starting exam...</p>
      </div>
    );
  }

  if (error && !result) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="bg-red-100 text-red-700 p-6 rounded-lg text-center">
          <p>{error}</p>
          <button
            onClick={() => navigate('/student/exams')}
            className="mt-4 bg-blue-600 text-white px-4 py-2 rounded"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  if (result) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow p-8 max-w-md w-full text-center">
          <h2 className="text-2xl font-bold mb-4">Exam Submitted!</h2>
          <div className="text-4xl font-bold text-blue-600 mb-2">
            {result.percentage}%
          </div>
          <p className="text-gray-600 mb-6">
            Score: {result.score}
            {result.total_marks != null ? ` / ${result.total_marks}` : ''}{' '}
            {result.is_passed ? (
              <span className="text-green-600 font-medium">Passed</span>
            ) : (
              <span className="text-red-600 font-medium">Failed</span>
            )}
          </p>
          <div className="grid grid-cols-3 gap-4 text-sm mb-6">
            <div className="bg-green-50 p-3 rounded">
              <div className="font-bold text-green-700">{result.correct}</div>
              <div className="text-green-600">Correct</div>
            </div>
            <div className="bg-red-50 p-3 rounded">
              <div className="font-bold text-red-700">{result.incorrect}</div>
              <div className="text-red-600">Incorrect</div>
            </div>
            <div className="bg-gray-50 p-3 rounded">
              <div className="font-bold text-gray-700">{result.unanswered}</div>
              <div className="text-gray-600">Unanswered</div>
            </div>
          </div>
          <div className="mt-2 text-left border-t border-gray-200 pt-4 mb-6">
            <h3 className="font-semibold text-gray-800 mb-2">Proctoring</h3>
            <p className="text-sm text-gray-600 mb-2">
              Warnings:{' '}
              <span
                className={
                  (result.proctoring_warnings || 0) > 0
                    ? 'text-orange-600 font-semibold'
                    : 'text-green-600 font-semibold'
                }
              >
                {result.proctoring_warnings || 0}
              </span>
            </p>
            {(result.proctoring_events || []).length === 0 ? (
              <p className="text-xs text-gray-400">No proctoring events recorded.</p>
            ) : (
              <ul className="space-y-2 max-h-40 overflow-y-auto">
                {(result.proctoring_events || []).map((ev, i) => (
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
            onClick={() => navigate('/student/exams')}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700"
          >
            Back to Exams
          </button>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentIndex];
  const currentOrder = currentQuestion?.order;

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Banner instead of alert — does NOT exit fullscreen */}
      {banner && (
        <div className="bg-orange-500 text-white text-center text-sm py-2 px-4 sticky top-0 z-20">
          {banner}
        </div>
      )}

      <div className="bg-white shadow px-6 py-3 flex flex-wrap justify-between items-center gap-3 sticky top-0 z-10">
        <h1 className="text-lg font-bold text-blue-700">Exam in Progress</h1>

        <div className="flex items-center gap-4 flex-wrap">
          <div className="text-sm text-orange-600 font-medium">
            Warnings: {warnings} / 3
          </div>
          <div className="text-xs text-gray-500">
            Face AI: {modelsLoaded ? 'on' : 'loading...'}
          </div>

          {!isFullscreen && (
            <button
              type="button"
              onClick={enterFullscreen}
              className="text-xs bg-blue-600 text-white px-3 py-1.5 rounded font-medium"
            >
              Enter fullscreen
            </button>
          )}

          <div className="w-28 h-20 rounded-lg overflow-hidden bg-black border border-gray-300">
            {cameraError ? (
              <div className="text-[10px] text-red-400 p-1">{cameraError}</div>
            ) : (
              <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              width={640}
              height={480}
              className="w-full h-full object-cover"
            />
            )}
          </div>
          <div className="text-xl font-mono font-bold text-red-600">
            Time Left: {timeLeft}
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto p-6">
        <div className="mb-4 text-sm text-gray-600">
          Question {currentIndex + 1} of {questions.length}
        </div>

        {!currentQuestion && questions.length === 0 && (
          <p className="text-gray-500">No questions found for this exam.</p>
        )}

        {currentQuestion && (
          <div className="bg-white rounded-xl shadow p-6 mb-6">
            <h2 className="text-lg font-medium mb-4">
              {currentQuestion.question_text}
            </h2>
            <div className="space-y-3">
              {currentQuestion.options?.map((opt) => (
                <label
                  key={opt.label}
                  className={`flex items-center gap-3 p-3 border rounded-lg cursor-pointer hover:bg-blue-50 ${
                    answers[String(currentOrder)] === opt.label
                      ? 'border-blue-500 bg-blue-50'
                      : ''
                  }`}
                >
                  <input
                    type="radio"
                    name={`question-${currentOrder}`}
                    checked={answers[String(currentOrder)] === opt.label}
                    onChange={() => selectAnswer(currentOrder, opt.label)}
                  />
                  <span>
                    {opt.label}. {opt.text}
                  </span>
                </label>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-between">
          <button
            onClick={() => setCurrentIndex(Math.max(0, currentIndex - 1))}
            disabled={currentIndex === 0}
            className="bg-gray-300 px-4 py-2 rounded disabled:opacity-50"
          >
            Previous
          </button>

          {currentIndex < questions.length - 1 ? (
            <button
              onClick={() => setCurrentIndex(currentIndex + 1)}
              className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
            >
              Next
            </button>
          ) : (
            <button
              onClick={() => handleSubmit(false)}
              disabled={submitting || questions.length === 0}
              className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Exam'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}