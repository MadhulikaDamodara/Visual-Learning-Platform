/**
 * The "planned lesson" page. Every DSA subtopic is now interactive or covered, so the catalogue is mocked
 * to mark one subtopic as planned; the page must label it honestly and offer no completion button.
 * (Moved here from context.test.jsx when the last planned DSA subtopic became interactive.)
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../data/catalog', async (importOriginal) => {
  const real = await importOriginal();
  const planned = (t, s) => t === 'advanced-techniques' && s === 'randomized';
  return { ...real, lessonStatus: (t, s) => (planned(t, s) ? 'planned' : real.lessonStatus(t, s)) };
});

const { AuthProvider } = await import('../context/AuthContext');
const { ProgressProvider } = await import('../context/ProgressContext');
const { default: LessonPage } = await import('./LessonPage');

beforeEach(() => { globalThis.fetch = vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))); });
afterEach(() => { delete globalThis.fetch; });

describe('<LessonPage> for a planned subtopic', () => {
  it('labels planned lessons honestly with no completion button', () => {
    render(
      <MemoryRouter initialEntries={['/dsa/advanced-techniques/randomized']}>
        <AuthProvider><ProgressProvider><Routes><Route path="/dsa/:topicId/:subtopicId" element={<LessonPage />} /></Routes></ProgressProvider></AuthProvider>
      </MemoryRouter>,
    );
    expect(screen.getByText('Planned lesson.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark complete' })).not.toBeInTheDocument();
  });
});
