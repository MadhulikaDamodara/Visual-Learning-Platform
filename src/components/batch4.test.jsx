// Batch 4: complexity in the Visualize tab (AU-08) and the new lessons (AU-07).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { ProgressProvider } from '../context/ProgressContext';
import { AppRoutes } from '../App';
import Visualizer from '../engine/Visualizer';
import { LESSONS, getLesson } from '../lessons';
import { describeRun } from '../lessons/complexity';
import { describeLesson } from '../data/catalog';

beforeEach(() => { globalThis.fetch = vi.fn(() => Promise.reject(new TypeError('offline'))); });
afterEach(() => { delete globalThis.fetch; });

const NEW = ['hashing/hash-tables', 'hashing/collision-handling', 'recursion/call-stack', 'recursion/backtracking', 'strings/palindrome', 'strings/frequency-counting', 'heap/min-heap', 'heap/heapify'];

describe('complexity strip (AU-08)', () => {
  it('shows time, space and this input\'s work against the formula', () => {
    render(<Visualizer lesson={getLesson('sorting', 'selection-sort')} />);
    const strip = screen.getByRole('region', { name: 'Complexity' });
    expect(strip).toHaveTextContent('Time O(n²) always');
    expect(strip).toHaveTextContent('Extra space O(1)');
    expect(strip).toHaveTextContent('This input: comparisons = 10 = n(n−1)/2 = 10 (n = 5)');
  });

  it.each(LESSONS.map((l) => [`${l.topicId}/${l.subtopicId}`, l]))('%s renders a consistent strip', (_k, lesson) => {
    const { unmount } = render(<Visualizer lesson={lesson} />);
    const r = describeRun(lesson.visual.complexity, lesson.visual.defaults, lesson.visual.trace(lesson.visual.defaults).at(-1));
    expect(screen.getByRole('region', { name: 'Complexity' })).toHaveTextContent(`${r.label} = ${r.value} ${r.op} ${r.formula} = ${r.limit}`);
    unmount();
  });
});

describe('new lessons (AU-07)', () => {
  it.each(NEW)('%s is an interactive lesson with all three tabs', async (key) => {
    const [t, s] = key.split('/');
    const lesson = getLesson(t, s);
    expect(lesson, key).toBeTruthy();
    render(<MemoryRouter initialEntries={[`/dsa/${key}?tab=visualize`]}><AuthProvider><ProgressProvider><AppRoutes /></ProgressProvider></AuthProvider></MemoryRouter>);
    expect(await screen.findByRole('heading', { level: 1, name: describeLesson(key).subtopic.title })).toBeInTheDocument();
    for (const tab of ['Learn', 'Visualize', 'Practice']) expect(screen.getByRole('tab', { name: new RegExp(tab) })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Step forward' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Complexity' })).toBeInTheDocument();
  });
});
