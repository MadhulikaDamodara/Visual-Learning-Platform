import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import { SaveStatusBanner } from './components/SaveStatus';
import ErrorBoundary from './components/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';
import { ProgressProvider } from './context/ProgressContext';
import Home from './pages/Home';
import DSAHome from './pages/DSAHome';
import TopicPage from './pages/TopicPage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import Dashboard from './pages/Dashboard';
import Profile from './pages/Profile';
import NotFound from './pages/NotFound';

// Lesson pages carry all lesson content and the visualization engine: load them on demand.
const LessonPage = lazy(() => import('./pages/LessonPage'));
const ComparePage = lazy(() => import('./pages/ComparePage'));
const PythonRunnerPage = lazy(() => import('./pages/PythonRunnerPage'));
const PlaygroundPage = lazy(() => import('./pages/PlaygroundPage'));
const ExercisesPage = lazy(() => import('./pages/ExercisesPage'));

export function AppRoutes() {
  const { pathname } = useLocation();
  return (
    <>
      <Navbar />
      <SaveStatusBanner />
      <main id="main" className="main" tabIndex={-1}>
        <ErrorBoundary resetKey={pathname}>
          <Suspense fallback={<p className="container page muted" role="status">Loading lesson…</p>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/dsa" element={<DSAHome />} />
            <Route path="/dsa/:topicId" element={<TopicPage />} />
            <Route path="/dsa/:topicId/:subtopicId" element={<LessonPage />} />
            <Route path="/compare" element={<ComparePage />} />
            {/* Phase 2 preview of code execution (not linked from navigation yet) */}
            <Route path="/run/python" element={<PythonRunnerPage />} />
            <Route path="/playground" element={<PlaygroundPage />} />
            <Route path="/exercises" element={<ExercisesPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>
      <footer className="footer">
        <span>Visual Learning Platform — learn → visualize → practise.</span>
      </footer>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ProgressProvider>
          <AppRoutes />
        </ProgressProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
