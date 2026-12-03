import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import CreateExam from './pages/CreateExam';
import ExamList from './pages/ExamList';
import StudentExams from './pages/StudentExams';
import TakeExam from './pages/TakeExam';
import StudentResults from './pages/StudentResults';
import AllResults from './pages/AllResults';
import EditExam from './pages/EditExam';
import ResultDetail from './pages/ResultDetail';
import Analytics from './pages/Analytics';

// Protect routes – must be logged in
function PrivateRoute({ children, roles }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        Loading...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Role check
  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route
        path="/dashboard"
        element={
          <PrivateRoute>
            <Dashboard />
          </PrivateRoute>
        }
      />

      {/* Exam Setter / Admin only */}
      <Route
        path="/create-exam"
        element={
          <PrivateRoute roles={['exam_setter', 'super_admin']}>
            <CreateExam />
          </PrivateRoute>
        }
      />
      <Route
        path="/exams"
        element={
          <PrivateRoute roles={['exam_setter', 'super_admin']}>
            <ExamList />
          </PrivateRoute>
        }
      />
      <Route
  path="/results"
  element={
    <PrivateRoute roles={['exam_setter', 'super_admin']}>
      <AllResults />
    </PrivateRoute>
  }
/>
<Route
  path="/exams/:examId/edit"
  element={
    <PrivateRoute roles={['exam_setter', 'super_admin']}>
      <EditExam />
    </PrivateRoute>
  }
/>
<Route
  path="/analytics"
  element={
    <PrivateRoute roles={['exam_setter', 'super_admin']}>
      <Analytics />
    </PrivateRoute>
  }
/>

      {/* Student only */}
      <Route
        path="/student/exams"
        element={
          <PrivateRoute roles={['student']}>
            <StudentExams />
          </PrivateRoute>
        }
      />
      <Route
        path="/exam/:examId/start"
        element={
          <PrivateRoute roles={['student']}>
            <TakeExam />
          </PrivateRoute>
        }
      />
<Route
  path="/student/results"
  element={
    <PrivateRoute roles={['student']}>
      <StudentResults />
    </PrivateRoute>
  }
/>
<Route
  path="/results/:attemptId"
  element={
    <PrivateRoute roles={['student', 'exam_setter', 'super_admin']}>
      <ResultDetail />
    </PrivateRoute>
  }
/>
      {/* Default */}
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}