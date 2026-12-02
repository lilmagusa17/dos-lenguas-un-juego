'use client';

import dynamic from 'next/dynamic';
import type { EditableCard } from './AdminDrawer';

/**
 * Loads the editing panel only when it is actually rendered, which is only for
 * an admin.
 *
 * The split has to start in a client component: a `dynamic()` inside the server
 * page still ends up in the route's client bundle, and /c/[id] is the one route
 * that opens from a QR on a family's phone, over their mobile data. `ssr: false`
 * costs nothing here — the panel is a form that needs JavaScript anyway.
 */
const AdminDrawer = dynamic(() => import('./AdminDrawer').then((m) => m.AdminDrawer), {
  ssr: false,
});

export function AdminDrawerMount({ card }: { card: EditableCard }) {
  return <AdminDrawer card={card} />;
}
