import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AdminCardGrid } from './AdminCardGrid';
import type { AdminCard } from '@/lib/admin-view';

const card = (over: Partial<AdminCard> & { id: string }): AdminCard => ({
  level: 2,
  kind: 'game',
  word: 'perro',
  youtube_id: null,
  end_s: null,
  answer: null,
  ...over,
});

describe('the admin grid', () => {
  it('says which cards still need a video, in words and not only in colour', () => {
    render(
      <AdminCardGrid
        cards={[card({ id: 'n2-08' }), card({ id: 'n2-09', youtube_id: 'abc', end_s: 4.5 })]}
      />,
    );
    expect(screen.getByText('Sin video')).toBeInTheDocument();
    expect(screen.getByText('Listo')).toBeInTheDocument();
  });

  it('links each card to the page the family sees, where the editing panel lives', () => {
    render(<AdminCardGrid cards={[card({ id: 'n2-08' })]} />);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/c/n2-08');
  });

  it('shows the answer of a clue as the admin reference', () => {
    render(<AdminCardGrid cards={[card({ id: 'p-21', kind: 'clue', word: 'CASA', answer: 4 })]} />);
    expect(screen.getByText('Pista')).toBeInTheDocument();
    expect(screen.getByText('resp. 4')).toBeInTheDocument();
  });

  it('says so plainly when a filter matches nothing', () => {
    render(<AdminCardGrid cards={[]} />);
    expect(screen.getByText('Ninguna carta coincide con ese filtro.')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
