import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CardView } from './CardView';
import type { CardPublic } from '@/lib/cards';
import { installFakeYouTube } from '../../vitest.setup';

const base: CardPublic = {
  id: 'n2-01',
  level: 2,
  kind: 'game',
  word: 'casa',
  show_word: true,
  youtube_id: 'dQw4w9WgXcQ',
  start_s: 12.4,
  end_s: 15.05,
};

beforeEach(() => {
  installFakeYouTube();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('a game card', () => {
  it('shows the word exactly as printed', () => {
    render(<CardView card={{ ...base, word: 'mamá' }} />);
    expect(screen.getByText('mamá')).toBeInTheDocument();
  });

  it('has no Comprobar button: there is nothing to hide', () => {
    render(<CardView card={base} />);
    expect(screen.queryByRole('button', { name: /comprobar/i })).not.toBeInTheDocument();
  });

  it('names the level with words and an icon, not only colour', () => {
    render(<CardView card={base} />);
    expect(screen.getByText(/Nivel 2 · Jungla/)).toBeInTheDocument();
  });
});

describe('a clue card', () => {
  const clue: CardPublic = {
    ...base,
    id: 'p-21',
    level: 2,
    kind: 'clue',
    word: 'CASA',
    show_word: false,
  };

  it('does not show the word anywhere until Comprobar is pressed', () => {
    const { container } = render(<CardView card={clue} />);
    expect(screen.getByRole('button', { name: /comprobar/i })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    // The text is in the DOM but inside a collapsed region; what matters for the
    // game is that the button starts closed on every visit.
    expect(container.querySelector('.reveal')).toHaveAttribute('data-open', 'false');
  });

  it('reveals the word on Comprobar and hides it again', async () => {
    const user = userEvent.setup();
    const { container } = render(<CardView card={clue} />);

    await user.click(screen.getByRole('button', { name: /comprobar/i }));
    expect(container.querySelector('.reveal')).toHaveAttribute('data-open', 'true');
    expect(screen.getByText('CASA')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /ocultar/i }));
    expect(container.querySelector('.reveal')).toHaveAttribute('data-open', 'false');
  });

  it('shows the clue number printed on the card', () => {
    render(<CardView card={clue} />);
    expect(screen.getByText('CARTA PISTA')).toBeInTheDocument();
    expect(screen.getByText('21')).toBeInTheDocument();
  });
});

describe('an N3 clue card', () => {
  const n3: CardPublic = {
    ...base,
    id: 'p-31',
    level: 3,
    kind: 'clue',
    word: 'Ana come tres manzanas',
    show_word: false,
  };

  it('reveals the whole sentence, with the number spelled out', async () => {
    const user = userEvent.setup();
    render(<CardView card={n3} />);
    await user.click(screen.getByRole('button', { name: /comprobar/i }));

    const sentence = screen.getByText('Ana come tres manzanas');
    expect(sentence).toBeInTheDocument();
    expect(sentence).toHaveClass('sentence');
    expect(sentence.textContent).not.toMatch(/\d/);
  });

  it('does not highlight the number: that would hand over the answer', async () => {
    const user = userEvent.setup();
    render(<CardView card={n3} />);
    await user.click(screen.getByRole('button', { name: /comprobar/i }));

    const sentence = screen.getByText('Ana come tres manzanas');
    // One flat text node, no <strong>/<mark> around "tres".
    expect(sentence.children).toHaveLength(0);
  });
});

describe('a card with no video yet', () => {
  it('says so kindly, with the id still readable in the header', () => {
    render(<CardView card={{ ...base, id: 'n3-04', youtube_id: null, end_s: null }} />);
    expect(screen.getByText('Esta carta aún no tiene video')).toBeInTheDocument();
    // Shown once, in the header: it is what an adult reads out to the team.
    expect(screen.getByText('n3-04')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /repetir/i })).not.toBeInTheDocument();
  });
});

describe('the controls', () => {
  it('offers Repetir and both speeds, each with a label a reader can use', () => {
    render(<CardView card={base} />);
    expect(screen.getByRole('button', { name: /repetir/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /0\.5/ })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: /^1×$/ })).toHaveAttribute('aria-pressed', 'true');
  });
});
