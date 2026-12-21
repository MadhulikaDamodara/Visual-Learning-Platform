import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import Markdown, { parseBlocks } from './Markdown';
import ErrorBoundary from './ErrorBoundary';
import { validateRegistration } from '../pages/AuthPages';
import { grade } from '../practice/generators';

describe('<Markdown>', () => {
  it('renders tables, code blocks, lists and inline formatting', () => {
    const { container } = render(<Markdown text={'## Title\nSome **bold** and `code`.\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n```\nx = 1\n```\n- one\n- two\n1. first'} />);
    expect(screen.getByRole('heading', { name: 'Title' })).toBeInTheDocument();
    expect(container.querySelector('table td').textContent).toBe('1');
    expect(container.querySelector('pre code').textContent).toBe('x = 1');
    expect(container.querySelectorAll('ul li')).toHaveLength(2);
    expect(container.querySelector('strong').textContent).toBe('bold');
  });

  it('never injects HTML from lesson text', () => {
    const { container } = render(<Markdown text={'<img src=x onerror="alert(1)"> <script>alert(1)</script>'} />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('script')).toBeNull();
    expect(container.textContent).toContain('<script>');
  });

  it('splits blocks correctly', () => {
    expect(parseBlocks('para one\nstill one\n\npara two').map((b) => b.type)).toEqual(['p', 'p']);
  });
});

describe('<ErrorBoundary>', () => {
  function Bomb({ explode }) {
    if (explode) throw new Error('boom');
    return <p>fine</p>;
  }

  it('shows a recovery message instead of a blank page and resets when the key changes', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    function Harness() {
      const [k, setK] = useState(1);
      return (
        <>
          <button type="button" onClick={() => setK(2)}>change</button>
          <ErrorBoundary resetKey={k}><Bomb explode={k === 1} /></ErrorBoundary>
        </>
      );
    }
    render(<Harness />);
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
    await userEvent.click(screen.getByRole('button', { name: 'change' }));
    expect(screen.getByText('fine')).toBeInTheDocument();
  });
});

describe('registration validation', () => {
  const ok = { displayName: 'Ada', email: 'ada@example.com', password: 'secret123', confirm: 'secret123' };
  it('accepts a valid form', () => expect(validateRegistration(ok)).toEqual({}));
  it.each([
    [{ displayName: 'A' }, 'displayName'],
    [{ email: 'ada@' }, 'email'],
    [{ password: 'short1', confirm: 'short1' }, 'password'],
    [{ password: 'lettersonly', confirm: 'lettersonly' }, 'password'],
    [{ confirm: 'different1' }, 'confirm'],
  ])('flags %j', (patch, field) => {
    expect(validateRegistration({ ...ok, ...patch })).toHaveProperty(field);
  });
});

describe('practice grading', () => {
  it('grades multiple choice by index', () => {
    expect(grade({ type: 'mcq', answer: 2 }, '2').correct).toBe(true);
    expect(grade({ type: 'mcq', answer: 2 }, '1').correct).toBe(false);
  });
  it('grades traces by exact sequence, tolerant of spacing', () => {
    const q = { type: 'trace', answer: [1, 2, 3] };
    expect(grade(q, ' 1,2 ,  3').correct).toBe(true);
    expect(grade(q, '1 2 3').correct).toBe(true);
    expect(grade(q, '3, 2, 1').correct).toBe(false);
    expect(grade(q, '1, 2').correct).toBe(false);
    expect(grade(q, '1, two, 3').error).toMatch(/not a whole number/);
  });
});
