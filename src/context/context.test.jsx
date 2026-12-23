import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INTERACTIVE_KEYS, READING_KEYS } from '../data/lessonKeys';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider, useAuth } from './AuthContext';
import { GUEST_KEY, loadGuestState, ProgressProvider, useProgress } from './ProgressContext';
import Practice from '../practice/Practice';
import Sidebar from '../components/Sidebar';
import { summarize } from '../pages/Dashboard';
import LessonPage from '../pages/LessonPage';
import { Route, Routes } from 'react-router-dom';

function offline() {
  globalThis.fetch = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
}

function Providers({ children, path = '/' }) {
  return (
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider><ProgressProvider>{children}</ProgressProvider></AuthProvider>
    </MemoryRouter>
  );
}

beforeEach(offline);
afterEach(() => { delete globalThis.fetch; });

describe('guest storage', () => {
  it('migrates the original prototype format once', () => {
    localStorage.setItem('visualcs_progress', JSON.stringify({ 'sorting/bubble-sort': true }));
    const s = loadGuestState();
    expect(s.progress['sorting/bubble-sort'].status).toBe('completed');
    expect(localStorage.getItem('visualcs_progress')).toBeNull();
    expect(JSON.parse(localStorage.getItem(GUEST_KEY)).progress['sorting/bubble-sort'].status).toBe('completed');
  });

  it('survives corrupt storage', () => {
    localStorage.setItem(GUEST_KEY, '{not json');
    expect(loadGuestState()).toEqual({ progress: {}, bookmarks: {}, attempts: [], activity: [], stats: { total: 0, correct: 0, byLesson: {}, latest: {} } });
  });
});

describe('AuthProvider', () => {
  it('falls back to offline guest mode when the API is unreachable', async () => {
    function Probe() {
      const { status, backendAvailable, user } = useAuth();
      return <p>{`${status}|${backendAvailable}|${user}`}</p>;
    }
    render(<Providers><Probe /></Providers>);
    await waitFor(() => expect(screen.getByText('ready|false|null')).toBeInTheDocument());
  });
});

describe('ProgressProvider (guest)', () => {
  it('shares one store, so the sidebar updates the moment a lesson is completed', async () => {
    function MarkButton() {
      const { setStatus } = useProgress();
      return <button type="button" onClick={() => setStatus('sorting/bubble-sort', 'completed')}>mark</button>;
    }
    render(<Providers><Sidebar topicId="sorting" subtopicId="bubble-sort" open={false} onClose={() => {}} /><MarkButton /></Providers>);
    const sorting = () => screen.getByRole('button', { name: /^Sorting Algorithms/ });
    expect(sorting()).toHaveTextContent('0/6');
    await userEvent.click(screen.getByRole('button', { name: 'mark' }));
    expect(sorting()).toHaveTextContent('1/6');                // shown at once…
    // …and saved once the IndexedDB transaction commits (K-59: guest saves are asynchronous)
    await waitFor(() => expect(JSON.parse(localStorage.getItem(GUEST_KEY)).progress['sorting/bubble-sort'].status).toBe('completed'));
  });

  it('toggles bookmarks and records practice attempts', async () => {
    let api;
    function Grab() { api = useProgress(); return null; }
    render(<Providers><Grab /></Providers>);
    await waitFor(() => expect(api).toBeTruthy());
    act(() => api.toggleBookmark('dp/knapsack'));
    expect(api.isBookmarked('dp/knapsack')).toBe(true);
    act(() => api.toggleBookmark('dp/knapsack'));
    expect(api.isBookmarked('dp/knapsack')).toBe(false);
    act(() => api.recordAttempt({ lessonKey: 'dp/knapsack', questionId: 'q', questionType: 'mcq', correct: true, hintUsed: false }));
    expect(api.attempts).toHaveLength(1);
  });
});

describe('<Practice>', () => {
  const questions = [
    { id: 'a', type: 'mcq', prompt: 'Pick B', options: ['Apple', 'Banana'], answer: 1, explanation: 'Because Banana.', hint: 'Not Apple.' },
    { id: 'b', type: 'trace', prompt: 'Type 1 2', answer: [1, 2], explanation: 'One then two.', hint: 'Count.' },
  ];

  it('gives hints, feedback, a final score and records attempts', async () => {
    const user = userEvent.setup();
    let progress;
    function Grab() { progress = useProgress(); return null; }
    render(<Providers><Grab /><Practice lessonKey="x/y" questions={questions} /></Providers>);
    await user.click(screen.getByRole('button', { name: /Show hint/ }));
    expect(screen.getByRole('note')).toHaveTextContent('Not Apple.');
    await user.click(screen.getByText('Apple'));
    await user.click(screen.getByRole('button', { name: 'Check answer' }));
    expect(screen.getByText('Not quite.')).toBeInTheDocument();
    expect(screen.getByText('Because Banana.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next question' }));
    await user.type(screen.getByRole('textbox'), '1, 2');
    await user.click(screen.getByRole('button', { name: 'Check answer' }));
    expect(screen.getByText('Correct!')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'See results' }));
    expect(screen.getByText(/1 \/ 2/)).toBeInTheDocument();
    expect(progress.attempts.map((a) => [a.questionId, a.correct, a.hintUsed])).toEqual([['b', true, false], ['a', false, true]]);
  });
});

describe('dashboard summary', () => {
  it('counts only real lessons and computes accuracy from all-time totals (not the capped attempt list)', () => {
    const s = summarize({
      progress: { 'sorting/bubble-sort': { status: 'completed' }, 'graphs/bfs': { status: 'in_progress' }, 'graphs/connected-components': { status: 'completed' } },
      bookmarks: { 'dp/knapsack': 'x' },
      attempts: [], // deliberately empty: statistics must not depend on it (AU-04)
      stats: { total: 3, correct: 2, byLesson: { 'dp/knapsack': { total: 2, correct: 1 }, 'graphs/bfs': { total: 1, correct: 1 } } },
    });
    expect(s.completed).toEqual(['sorting/bubble-sort']); // planned lesson ignored
    expect(s.inProgress).toEqual(['graphs/bfs']);
    expect(s.accuracy).toBe(67);
    expect(s.availableCount).toBe(INTERACTIVE_KEYS.length + READING_KEYS.length);
    expect(s.byLesson['dp/knapsack']).toEqual({ total: 2, correct: 1 });
  });
});

describe('<LessonPage>', () => {
  const at = (path) => render(
    <Providers path={path}><Routes><Route path="/dsa/:topicId/:subtopicId" element={<LessonPage />} /></Routes></Providers>,
  );

  it('renders the ten learn sections for an interactive lesson', () => {
    at('/dsa/sorting/merge-sort');
    expect(screen.getByRole('heading', { level: 1, name: 'Merge Sort' })).toBeInTheDocument();
    expect(document.querySelectorAll('.learn-section')).toHaveLength(10);
  });

  it('labels planned lessons honestly with no completion button', () => {
    at('/dsa/graphs/connected-components');
    expect(screen.getByText('Planned lesson.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark complete' })).not.toBeInTheDocument();
  });

  it('shows not-found for unknown lessons', () => {
    at('/dsa/sorting/nope');
    expect(screen.getByText('That lesson does not exist.')).toBeInTheDocument();
  });
});
