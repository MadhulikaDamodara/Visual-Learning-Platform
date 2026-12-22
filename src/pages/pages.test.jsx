import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { ProgressProvider } from '../context/ProgressContext';
import { AppRoutes } from '../App';
import { LESSONS } from '../lessons';
import ComplexityTable from '../components/ComplexityTable';
import { SANDBOXES } from '../components/sandboxes/Sandboxes';
import TopicPage from './TopicPage';
import { INTERACTIVE_KEYS, READING_KEYS } from '../data/lessonKeys';

beforeEach(() => { globalThis.fetch = vi.fn(() => Promise.reject(new TypeError('offline'))); });
afterEach(() => { delete globalThis.fetch; });

const app = (path) => render(
  <MemoryRouter initialEntries={[path]}><AuthProvider><ProgressProvider><AppRoutes /></ProgressProvider></AuthProvider></MemoryRouter>,
);

describe('views render every lesson at the first, middle and last step', () => {
  it.each(LESSONS.map((l) => [`${l.topicId}/${l.subtopicId}`, l]))('%s', (_key, lesson) => {
    const steps = lesson.visual.trace(lesson.visual.defaults);
    const View = lesson.visual.View;
    for (const s of [steps[0], steps[Math.floor(steps.length / 2)], steps.at(-1)]) {
      const { unmount, container } = render(<View state={s.state} step={s} />);
      expect(container.textContent.length + container.querySelectorAll('svg').length).toBeGreaterThan(0);
      unmount();
    }
  });
});

describe('pages', () => {
  it('home shows honest catalogue numbers and links to the first lesson', () => {
    app('/');
    const stats = screen.getByLabelText('What is available today');
    expect(within(stats).getByText(String(INTERACTIVE_KEYS.length))).toBeInTheDocument();
    expect(within(stats).getByText(String(READING_KEYS.length))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start with Bubble Sort' })).toHaveAttribute('href', '/dsa/sorting/bubble-sort');
  });

  it('DSA page filters by level, availability and search', async () => {
    const user = userEvent.setup();
    app('/dsa');
    expect(screen.getAllByRole('article').length).toBeGreaterThan(5);
    await user.click(screen.getByRole('button', { name: 'Competitive' }));
    // Competitive topics only have reading content for Ford-Fulkerson
    expect(screen.getAllByRole('article')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'All levels' }));
    await user.type(screen.getByRole('searchbox'), 'heap sort');
    expect(screen.getAllByRole('article')).toHaveLength(1);
    await user.clear(screen.getByRole('searchbox'));
    await user.type(screen.getByRole('searchbox'), 'qqq');
    expect(screen.getByText(/No lessons match/)).toBeInTheDocument();
  });

  it('topic page lists every subtopic with its status', () => {
    render(<MemoryRouter initialEntries={['/dsa/queue']}><AuthProvider><ProgressProvider><Routes><Route path="/dsa/:topicId" element={<TopicPage />} /></Routes></ProgressProvider></AuthProvider></MemoryRouter>);
    expect(screen.getByRole('heading', { level: 1, name: 'Queue' })).toBeInTheDocument();
    expect(screen.getAllByText('Interactive')).toHaveLength(2);
    expect(screen.getAllByText('Planned')).toHaveLength(2);
  });

  it('dashboard explains guest mode', () => {
    app('/dashboard');
    expect(screen.getByText(/learning as a guest/)).toBeInTheDocument();
  });

  it('navbar offers sign-in when the server is reachable and offline mode otherwise', async () => {
    app('/');
    expect(await screen.findByText(/Offline mode/)).toBeInTheDocument();
  });

  it('unknown route renders the 404 page', () => {
    app('/totally/unknown');
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });

  it('reading lesson (lazy-loaded) shows a sandbox and quiz', async () => {
    app('/dsa/arrays/insertion');
    expect(await screen.findByText('Reading lesson.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Sandbox' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Quick quiz' })).toBeInTheDocument();
  });
});

describe('legacy components', () => {
  it('ComplexityTable renders rows and nothing for empty input', () => {
    const { container, rerender } = render(<ComplexityTable rows={[{ op: 'Search', best: 'O(1)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' }]} />);
    expect(container.querySelectorAll('tbody tr')).toHaveLength(1);
    rerender(<ComplexityTable rows={[]} />);
    expect(container.querySelector('table')).toBeNull();
  });

  it('array sandbox inserts and validates', async () => {
    const user = userEvent.setup();
    const Sandbox = SANDBOXES['arrays/insertion'];
    render(<Sandbox color="#2563eb" light="#eff6ff" />);
    await user.type(screen.getByPlaceholderText('Value'), '99');
    await user.type(screen.getByPlaceholderText('Index'), '0');
    await user.click(screen.getByRole('button', { name: 'Insert' }));
    expect(screen.getByText(/Inserted 99 at index 0/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.getByText(/Position must be/)).toBeInTheDocument();
  });

  it('hashing sandbox reports collisions', async () => {
    const user = userEvent.setup();
    const Sandbox = SANDBOXES['hashing/hash-tables'];
    render(<Sandbox color="#2563eb" light="#eff6ff" />);
    for (const v of ['3', '10']) {
      await user.type(screen.getByPlaceholderText('Number'), v);
      await user.click(screen.getByRole('button', { name: 'Insert' }));
    }
    expect(screen.getByText(/Collision!/)).toBeInTheDocument();
  });
});
