import Link from 'next/link';
import { LoginForm } from '@/components/LoginForm';
import { safePath } from '@/lib/http';
import { LockedChestIcon } from '@/components/icons';

/**
 * Admin only. A family never sees this page: their route is /c/[id], straight
 * from the QR, with no account at all.
 */
export const dynamic = 'force-dynamic';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  // Only a path of this app: a "next" pointing elsewhere would make the login
  // email a redirect to someone else's site.
  const next = safePath(typeof query.next === 'string' ? query.next : null);
  const failed = query.error === 'link';

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-5">
      <header className="flex flex-col gap-2">
        <LockedChestIcon size={44} />
        <h1 className="m-0 text-3xl font-black">Entrar al panel</h1>
        <p className="m-0 text-base font-bold" style={{ color: 'var(--ink-soft)' }}>
          Solo para el equipo que configura los videos de las cartas.
        </p>
      </header>

      {failed && (
        <p
          className="m-0 rounded-xl p-3 text-base font-extrabold"
          style={{ background: 'var(--sand-200)', color: 'var(--ink)' }}
        >
          Ese enlace ya se usó o se venció. Pide uno nuevo.
        </p>
      )}

      <LoginForm next={next} />

      <p className="m-0 text-base font-bold">
        ¿Escaneaste una carta? <Link href="/c/n1-01" className="underline">Abre una carta</Link>, no
        necesitas cuenta.
      </p>
    </main>
  );
}

export const metadata = { title: 'Entrar · Admin' };
