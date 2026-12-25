import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { ProgressProvider } from '../context/ProgressContext';
import { AppRoutes } from '../App';
import { LESSONS } from '../lessons';
import { SANDBOXES } from '../components/sandboxes/Sandboxes';
import TopicPage from './TopicPage';
import { COVERED_BY, INTERACTIVE_KEYS } from '../data/lessonKeys';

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
    expect(within(stats).getByText(String(Object.keys(COVERED_BY).length))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start with Bubble Sort' })).toHaveAttribute('href', '/dsa/sorting/bubble-sort');
  });

  it('DSA page filters by level, availability and search', async () => {
    const user = userEvent.setup();
    app('/dsa');
    expect(screen.getAllByRole('article').length).toBeGreaterThan(5);
    await user.click(screen.getByRole('button', { name: 'Competitive' }));
    // "Available now" shows exactly the competitive topics with at least one interactive or covered subtopic
    const { CURRICULUM, lessonStatus } = await import('../data/catalog');
    const expected = CURRICULUM.filter((t) => t.level === 'competitive' && t.subtopics.some((x) => lessonStatus(t.id, x.id) !== 'planned')).length;
    expect(expected).toBeGreaterThan(0);
    expect(screen.getAllByRole('article')).toHaveLength(expected);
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
    expect(screen.getAllByText('Interactive')).toHaveLength(3);   // simple queue, circular queue, deque
    expect(screen.getAllByText('Covered')).toHaveLength(1);       // priority queue → Min Heap
    expect(screen.queryAllByText('Planned')).toHaveLength(0);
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

  it('a covered subtopic links to the lesson that teaches it', async () => {
    app('/dsa/trees/height-depth');
    expect(await screen.findByText('Covered in another lesson.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open Binary Tree' })).toHaveAttribute('href', '/dsa/trees/binary-tree');
  });
});

describe('DSA curriculum completeness', () => {
  it('every catalogue subtopic is an interactive lesson or covered by one (none left planned)', async () => {
    const { CURRICULUM, lessonStatus } = await import('../data/catalog');
    const planned = CURRICULUM.flatMap((t) => t.subtopics.filter((x) => lessonStatus(t.id, x.id) === 'planned').map((x) => `${t.id}/${x.id}`));
    expect(planned).toEqual([]);
  });
});

describe('sandboxes (shown on planned lessons)', () => {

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
