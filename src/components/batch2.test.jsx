// Batch 2 regression tests (Stage 1 audit): AU-05 Contents drawer focus, AU-12 guest reset.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { ProgressProvider } from '../context/ProgressContext';
import { AppRoutes } from '../App';
import { makeOutsideInert } from './Sidebar';

beforeEach(() => { globalThis.fetch = vi.fn(() => Promise.reject(new TypeError('offline'))); });
afterEach(() => { delete globalThis.fetch; });

async function openLesson() {
  render(
    <MemoryRouter initialEntries={['/dsa/sorting/bubble-sort']}>
      <AuthProvider><ProgressProvider><AppRoutes /></ProgressProvider></AuthProvider>
    </MemoryRouter>,
  );
  return screen.findByRole('button', { name: 'Contents' });
}

describe('Contents drawer (AU-05)', () => {
  it('moves focus in, makes the page inert, and restores everything on Escape', async () => {
    const user = userEvent.setup();
    const contents = await openLesson();
    expect(contents).toHaveAttribute('aria-controls', 'curriculum-drawer');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(contents);
    const dialog = screen.getByRole('dialog', { name: 'DSA curriculum' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(within(dialog).getByRole('button', { name: 'Close curriculum' })).toHaveFocus();
    // Navbar, lesson content and footer are inert; the drawer is not.
    expect(document.querySelector('nav, header')?.closest('[inert]')).not.toBeNull();
    expect(contents.closest('[inert]')).not.toBeNull();
    expect(document.querySelector('.footer')).toHaveAttribute('inert');
    expect(dialog.closest('[inert]')).toBeNull();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.querySelectorAll('[inert]')).toHaveLength(0);
    expect(contents).toHaveFocus();
  });

  it('keeps Tab and Shift+Tab inside the drawer', async () => {
    const user = userEvent.setup();
    await user.click(await openLesson());
    const dialog = screen.getByRole('dialog');
    const close = within(dialog).getByRole('button', { name: 'Close curriculum' });
    // Collapsed topics come after the open topic's links, so the last control is a topic button.
    const controls = dialog.querySelectorAll('a[href], button, input');
    const last = controls[controls.length - 1];
    expect(last.tagName).toBe('BUTTON');

    last.focus();
    await user.tab();
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).toBe(within(dialog).getByRole('checkbox', { name: /Hide planned/ }));

    await user.tab({ shift: true });
    expect(document.activeElement).toBe(last);

    // From the first control, Shift+Tab wraps to the last one.
    within(dialog).getByRole('checkbox').focus();
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(last);
    expect(close).toBeInTheDocument();
  });

  it('closes from the backdrop and the close button, returning focus each time', async () => {
    const user = userEvent.setup();
    const contents = await openLesson();
    await user.click(contents);
    await user.click(document.querySelector('.drawer-backdrop'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(contents).toHaveFocus();

    await user.click(contents);
    await user.click(screen.getByRole('button', { name: 'Close curriculum' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(contents).toHaveFocus();
    expect(document.querySelectorAll('[inert]')).toHaveLength(0);
  });

  it('choosing a lesson closes the drawer and leaves nothing inert', async () => {
    const user = userEvent.setup();
    await user.click(await openLesson());
    await user.click(within(screen.getByRole('dialog')).getByRole('link', { name: /Selection Sort/ }));
    expect(await screen.findByRole('heading', { level: 1, name: /Selection Sort/ })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.querySelectorAll('[inert]')).toHaveLength(0);
  });

  it('makeOutsideInert leaves already-inert elements alone when undoing', () => {
    document.body.innerHTML = '<div id="a" inert></div><div id="b"><span id="t"></span><i id="c"></i></div>';
    const undo = makeOutsideInert(document.getElementById('t'));
    expect(document.getElementById('c')).toHaveAttribute('inert');
    undo();
    expect(document.getElementById('c')).not.toHaveAttribute('inert');
    expect(document.getElementById('a')).toHaveAttribute('inert');
    document.body.innerHTML = '';
  });
});

describe('Dashboard guest reset (AU-12)', () => {
  const dashboard = () => render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <AuthProvider><ProgressProvider><AppRoutes /></ProgressProvider></AuthProvider>
    </MemoryRouter>,
  );
  const seed = () => localStorage.setItem('vlp_guest_v1', JSON.stringify({
    progress: { 'sorting/bubble-sort': { status: 'completed', updatedAt: '2026-01-01T00:00:00Z' } },
    bookmarks: { 'graphs/bfs': '2026-01-01T00:00:00Z' },
    attempts: [{ lessonKey: 'graphs/bfs', questionId: 'q1', questionType: 'mcq', correct: true, hintUsed: false, createdAt: '2026-01-01T00:00:00Z' }],
    activity: [],
  }));

  it('asks for confirmation, then clears guest progress in this browser', async () => {
    const user = userEvent.setup();
    seed();
    dashboard();
    const button = await screen.findByRole('button', { name: 'Reset progress in this browser' });
    expect(screen.queryByText(/No bookmarks yet/)).not.toBeInTheDocument();

    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false);
    await user.click(button);
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(JSON.parse(localStorage.getItem('vlp_guest_v1')).bookmarks).toHaveProperty('graphs/bfs'); // cancelled: nothing deleted

    confirm.mockReturnValueOnce(true);
    await user.click(button);
    expect(await screen.findByRole('status')).toHaveTextContent('Progress in this browser was reset.');
    const stored = JSON.parse(localStorage.getItem('vlp_guest_v1'));
    expect(stored.progress).toEqual({});
    expect(stored.bookmarks).toEqual({});
    expect(stored.attempts).toEqual([]);
    expect(screen.getByText('No bookmarks yet.', { exact: false })).toBeInTheDocument();
    expect(button).toBeDisabled(); // nothing left to reset
  });

  it('is disabled when there is nothing to reset', async () => {
    dashboard();
    expect(await screen.findByRole('button', { name: 'Reset progress in this browser' })).toBeDisabled();
  });
});
