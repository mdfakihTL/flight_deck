import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Candidate } from '../../../domain/types';
import { CandidatePicker } from './CandidatePicker';

const need = (id: string, tag: Candidate['tag'], picked = false): Candidate => ({ id, text: `Need ${id}`, tag, evidence: 'Payments, Receipts', picked });

describe('picking what to take up', () => {
  it('everything exists already: nothing is ticked, and closing it takes two steps', () => {
    const onSubmit = vi.fn();
    render(<CandidatePicker candidates={[need('a', 'exists', true)]} canPick onSubmit={onSubmit} />);
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Nothing to take up: close it' }));
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Yes, close it' }));
    expect(onSubmit).toHaveBeenCalledWith([], false);
  });

  it('what exists but is not enough can be ticked and is filed', () => {
    const onSubmit = vi.fn();
    render(<CandidatePicker candidates={[need('a', 'exists')]} canPick onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole('checkbox', { name: /It is not enough: take it up anyway/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit 1 item' }));
    expect(onSubmit).toHaveBeenCalledWith(['a'], false);
  });

  it('keeps several needs together in one request when the person says so', () => {
    const onSubmit = vi.fn();
    render(<CandidatePicker candidates={[need('a', 'new', true), need('b', 'new', true), need('c', 'new')]} canPick canKeepTogether onSubmit={onSubmit} />);
    expect(screen.getByRole('radio', { name: /Separate requests/ })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Submit 2 items' })).toBeEnabled();
    fireEvent.click(screen.getByRole('radio', { name: /Keep together as one request/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit as one request' }));
    expect(onSubmit).toHaveBeenCalledWith(['a', 'b'], true);
    // With one need left there is nothing to keep together.
    fireEvent.click(screen.getByRole('checkbox', { name: /Need b/ }));
    expect(screen.queryByRole('radio')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Submit 1 item' }));
    expect(onSubmit).toHaveBeenLastCalledWith(['a'], false);
  });

  it('does not offer that on a server that would split them all the same', () => {
    render(<CandidatePicker candidates={[need('a', 'new', true), need('b', 'new', true)]} canPick onSubmit={vi.fn()} />);
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('ticks what is new, and somebody else only reads', () => {
    const { rerender } = render(<CandidatePicker candidates={[need('a', 'new', true), need('b', 'requested')]} canPick onSubmit={vi.fn()} />);
    expect(screen.getAllByRole('checkbox').map((c) => (c as HTMLInputElement).checked)).toEqual([true, false]);
    rerender(<CandidatePicker candidates={[need('a', 'new', true)]} canPick={false} />);
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
