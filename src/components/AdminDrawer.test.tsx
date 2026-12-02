import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminDrawer, type EditableCard } from './AdminDrawer';
import { installFakeYouTube } from '../../vitest.setup';

// The Server Action is not what these tests are about, and importing it for
// real would pull in next/headers and the Supabase client. What it does with a
// submitted form is covered by parseCardForm's own tests.
vi.mock('@/app/c/[id]/actions', () => ({
  saveCard: vi.fn(async () => ({ status: 'idle' as const })),
}));

const game: EditableCard = {
  id: 'n2-08',
  level: 2,
  kind: 'game',
  word: 'perro',
  show_word: true,
  youtube_id: null,
  start_s: null,
  end_s: null,
  answer: null,
};

beforeEach(() => {
  installFakeYouTube(7.5);
});

describe('the editing panel', () => {
  it('is open on arrival: the admin scanned the card to edit it', () => {
    const { container } = render(<AdminDrawer card={game} />);
    expect(container.querySelector('details')).toHaveAttribute('open');
    expect(screen.getByRole('textbox', { name: /Link de YouTube/ })).toBeInTheDocument();
  });

  it('shows the word already on the card, so nothing has to be retyped', () => {
    render(<AdminDrawer card={game} />);
    expect(screen.getByRole('textbox', { name: /Texto de la carta/ })).toHaveValue('perro');
    expect(screen.getByRole('checkbox', { name: /Mostrar el texto/ })).toBeChecked();
  });

  it('marks the end from the player, so no one types seconds while watching', async () => {
    const user = userEvent.setup();
    render(<AdminDrawer card={game} />);

    await user.type(
      screen.getByRole('textbox', { name: /Link de YouTube/ }),
      'https://youtu.be/dQw4w9WgXcQ',
    );

    expect(screen.getByText('Video dQw4w9WgXcQ')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Marcar fin' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Marcar fin' }));
    expect(screen.getByRole('spinbutton', { name: /Fin/ })).toHaveValue(7.5);

    await user.click(screen.getByRole('button', { name: 'Marcar inicio' }));
    expect(screen.getByRole('spinbutton', { name: /Inicio/ })).toHaveValue(7.5);
  });

  it('says plainly when it cannot read the pasted link', async () => {
    const user = userEvent.setup();
    render(<AdminDrawer card={game} />);
    await user.type(
      screen.getByRole('textbox', { name: /Link de YouTube/ }),
      'https://vimeo.com/12345',
    );
    expect(screen.getByText(/No reconocí ese link/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Marcar fin' })).not.toBeInTheDocument();
  });
});

describe('the editing panel on a clue card', () => {
  const clue: EditableCard = {
    ...game,
    id: 'p-21',
    kind: 'clue',
    word: 'CASA',
    show_word: false,
    answer: 4,
  };

  it('offers no way to show the text: that would hand over the puzzle', () => {
    render(<AdminDrawer card={clue} />);
    expect(screen.queryByRole('checkbox', { name: /Mostrar el texto/ })).not.toBeInTheDocument();
    expect(screen.getByText(/queda escondido detrás de/)).toBeInTheDocument();
  });

  it('shows the chest answer as the admin reference', () => {
    render(<AdminDrawer card={clue} />);
    expect(screen.getByText(/Respuesta del cofre: 4/)).toBeInTheDocument();
  });

  it('gives an N3 clue a box for the whole sentence', () => {
    render(<AdminDrawer card={{ ...clue, id: 'p-31', level: 3, word: 'Tres gatos comen', answer: 3 }} />);
    const field = screen.getByRole('textbox', { name: /Oración de la pista/ });
    expect(field.tagName).toBe('TEXTAREA');
    expect(field).toHaveValue('Tres gatos comen');
  });

  it('warns about a sentence off the mould while it is typed, and still lets it be saved', async () => {
    const user = userEvent.setup();
    render(<AdminDrawer card={{ ...clue, id: 'p-31', level: 3, word: '', answer: 3 }} />);

    await user.type(screen.getByRole('textbox', { name: /Oración de la pista/ }), 'Ana come 3 bananos');

    expect(screen.getByText(/Revisa la oración/)).toBeInTheDocument();
    expect(screen.getByText(/el número va escrito en letras/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled();
  });

  it('says nothing about a sentence that follows the mould', () => {
    render(
      <AdminDrawer
        card={{ ...clue, id: 'p-32', level: 3, word: 'Ana busca cinco lápices', answer: 5 }}
      />,
    );
    expect(screen.queryByText(/Revisa la oración/)).not.toBeInTheDocument();
  });
});
