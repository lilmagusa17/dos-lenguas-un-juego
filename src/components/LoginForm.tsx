'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

type State = { kind: 'idle' | 'sending' | 'sent' | 'error'; message?: string };

/**
 * Magic link, not a password. Three people share this panel a few times a
 * semester: a password they would write down somewhere is worse than a link in
 * their inbox, and there is nothing here to reset when they forget it.
 *
 * It says "revisa tu correo" whether or not the address is an admin, so this
 * form cannot be used to find out who the admins are.
 */
export function LoginForm({ next }: { next: string }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<State>({ kind: 'idle' });

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!email.trim()) return;

    setState({ kind: 'sending' });
    const supabase = createClient();
    const redirect = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: redirect },
    });

    setState(
      error
        ? { kind: 'error', message: 'No se pudo enviar el enlace. Intenta otra vez.' }
        : { kind: 'sent' },
    );
  }

  if (state.kind === 'sent') {
    return (
      <div
        className="rounded-2xl p-5 text-lg font-bold"
        style={{ background: 'var(--sand-50)', color: 'var(--ink)' }}
      >
        <p className="m-0">
          Revisa tu correo: te enviamos un enlace para entrar. Ábrelo en este mismo teléfono.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={send} className="flex flex-col gap-4">
      <label className="flex flex-col gap-2 text-lg font-extrabold">
        Tu correo
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="min-h-[56px] rounded-xl border-2 bg-white px-4 text-xl font-bold"
          style={{ borderColor: 'var(--sky-300)', color: 'var(--ink)' }}
        />
      </label>

      <button
        type="submit"
        disabled={state.kind === 'sending'}
        className="min-h-[56px] rounded-full border-2 px-6 text-xl font-black disabled:opacity-60"
        style={{
          background: 'var(--gold-400)',
          borderColor: 'var(--ink)',
          color: 'var(--ink)',
        }}
      >
        {state.kind === 'sending' ? 'Enviando…' : 'Enviarme el enlace'}
      </button>

      <p role="status" aria-live="polite" className="m-0 min-h-[1.5rem] text-base font-bold">
        {state.kind === 'error' ? state.message : ''}
      </p>
    </form>
  );
}
