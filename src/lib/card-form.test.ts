import { describe, expect, it } from 'vitest';
import { parseCardForm } from './card-form';

const base = {
  id: 'n2-08',
  link: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  startS: '12.4',
  endS: '15.05',
  word: 'perro',
  showWord: 'on',
};

describe('parseCardForm', () => {
  it('turns a pasted link and two marks into the row to write', () => {
    const result = parseCardForm(base);
    expect(result).toEqual({
      ok: true,
      id: 'n2-08',
      patch: {
        youtube_id: 'dQw4w9WgXcQ',
        start_s: 12.4,
        end_s: 15.05,
        word: 'perro',
        show_word: true,
      },
    });
  });

  it('takes any link shape YouTube hands out', () => {
    for (const link of [
      'https://youtu.be/dQw4w9WgXcQ',
      'https://www.youtube.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube.com/embed/dQw4w9WgXcQ?start=3',
      'dQw4w9WgXcQ',
    ]) {
      const result = parseCardForm({ ...base, link });
      expect(result.ok && result.patch.youtube_id).toBe('dQw4w9WgXcQ');
    }
  });

  it('accepts a comma as the decimal mark: that is what a Spanish keyboard gives', () => {
    const result = parseCardForm({ ...base, startS: '12,40', endS: '15,05' });
    expect(result.ok && result.patch.start_s).toBe(12.4);
    expect(result.ok && result.patch.end_s).toBe(15.05);
  });

  it('never lets a clue card show its text, whatever the form says', () => {
    const result = parseCardForm({ ...base, id: 'p-21', word: 'CASA', showWord: 'on' });
    expect(result.ok && result.patch.show_word).toBe(false);
  });

  it('turns an end marked before the start into "no end" instead of an empty clip', () => {
    const result = parseCardForm({ ...base, startS: '20', endS: '5' });
    expect(result.ok && result.patch.end_s).toBeNull();
    expect(result.ok && result.patch.start_s).toBe(20);
  });

  it('clears the clip when the link is removed, leaving no stray seconds behind', () => {
    const result = parseCardForm({ ...base, link: '' });
    expect(result.ok && result.patch).toMatchObject({
      youtube_id: null,
      start_s: null,
      end_s: null,
    });
  });

  it('rejects a link it cannot read, rather than saving a blank video', () => {
    const result = parseCardForm({ ...base, link: 'https://vimeo.com/12345' });
    expect(result.ok).toBe(false);
    expect(result.ok === false && result.problems[0]).toMatch(/No reconocí ese link/);
  });

  it('rejects an id that is not printed on a card', () => {
    for (const id of ['n9-01', '', 'p-19', '../cards']) {
      expect(parseCardForm({ ...base, id }).ok).toBe(false);
    }
  });

  it('refuses a clue card with no text: Comprobar would reveal nothing', () => {
    const result = parseCardForm({ ...base, id: 'p-31', word: '   ' });
    expect(result.ok).toBe(false);
    expect(result.ok === false && result.problems.join(' ')).toMatch(/necesita su texto/);
  });

  it('stores an empty game word as null, not as an empty string', () => {
    const result = parseCardForm({ ...base, word: '  ' });
    expect(result.ok && result.patch.word).toBeNull();
  });

  it('reads an unchecked box as not showing the text', () => {
    const result = parseCardForm({ ...base, showWord: null });
    expect(result.ok && result.patch.show_word).toBe(false);
  });
});
