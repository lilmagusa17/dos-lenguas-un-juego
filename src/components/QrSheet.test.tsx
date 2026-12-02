import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { QrSheet, type QrCard } from './QrSheet';

const card = (id: string, level: 1 | 2 | 3, word: string): QrCard => ({
  id,
  level,
  word,
  kind: id.startsWith('p-') ? 'clue' : 'game',
});

describe('the QR sheet', () => {
  it('prints one cell per card, with the id readable beside the code', async () => {
    const { container } = render(
      <QrSheet cards={[card('n2-02', 2, 'cerdo'), card('n1-01', 1, 'a')]} />,
    );

    expect(container.querySelectorAll('.qr-cell')).toHaveLength(2);
    expect(screen.getByText('n1-01')).toBeInTheDocument();
    expect(screen.getByText('cerdo')).toBeInTheDocument();

    // The code itself is drawn in the browser, after the first render.
    await waitFor(() => {
      expect(container.querySelectorAll('.qr-code svg').length).toBe(2);
    });
  });

  it('marks a clue card, whose word is not what a family reads', () => {
    render(<QrSheet cards={[card('p-31', 3, 'Tres gatos comen')]} />);
    expect(screen.getByText('Pista · Tres gatos comen')).toBeInTheDocument();
  });

  it('splits the deck into A4 pages of 16', () => {
    const deck = Array.from({ length: 20 }, (_, i) =>
      card(`n1-${String(i + 1).padStart(2, '0')}`, 1, 'x'),
    );
    const { container } = render(<QrSheet cards={deck} />);
    expect(container.querySelectorAll('.qr-page')).toHaveLength(2);
  });

  it('warns when the QR would point at a laptop instead of the published site', async () => {
    render(<QrSheet cards={[card('n1-01', 1, 'a')]} />);
    await waitFor(() => {
      expect(screen.getByText(/apuntan a tu computador/)).toBeInTheDocument();
    });
  });
});
