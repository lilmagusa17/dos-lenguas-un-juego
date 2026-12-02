import Link from 'next/link';
import { filterHref, type Filters } from '@/lib/admin-view';
import { LEVEL_THEME, type Level } from '@/lib/levels';
import type { CardKind, CardStatus } from '@/lib/cards';

type Group<T> = {
  legend: string;
  current: T | null;
  options: { value: T; label: string; color?: string }[];
  apply: (value: T | null) => Filters;
};

function Pill({
  href,
  label,
  active,
  color,
}: {
  href: string;
  label: string;
  active: boolean;
  color?: string;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? 'true' : undefined}
      className="inline-flex min-h-[48px] items-center rounded-full border-2 px-4 text-base font-extrabold"
      style={{
        background: active ? (color ?? 'var(--gold-400)') : 'var(--paper)',
        borderColor: active ? 'var(--ink)' : 'var(--sky-300)',
        color: 'var(--ink)',
      }}
    >
      {label}
    </Link>
  );
}

function FilterGroup<T extends string | number>({ legend, current, options, apply }: Group<T>) {
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="mb-1.5 text-sm font-bold" style={{ color: 'var(--ink-soft)' }}>
        {legend}
      </legend>
      <div className="flex flex-wrap gap-2">
        <Pill href={filterHref(apply(null))} label="Todas" active={current === null} />
        {options.map((option) => (
          <Pill
            key={String(option.value)}
            href={filterHref(apply(option.value))}
            label={option.label}
            active={current === option.value}
            color={option.color}
          />
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Filters as links, not as a form: every combination is a URL the admin can
 * bookmark or reopen, and the page keeps working with no client JavaScript at
 * all — which matters on the phone they actually use while holding the cards.
 */
export function AdminFilters({ filters }: { filters: Filters }) {
  return (
    <div className="flex flex-col gap-4">
      <FilterGroup<Level>
        legend="Nivel"
        current={filters.level}
        options={([1, 2, 3] as Level[]).map((level) => ({
          value: level,
          label: `N${level} ${LEVEL_THEME[level].name}`,
          color: LEVEL_THEME[level].color,
        }))}
        apply={(level) => ({ ...filters, level })}
      />
      <FilterGroup<CardKind>
        legend="Tipo"
        current={filters.kind}
        options={[
          { value: 'game', label: 'De juego' },
          { value: 'clue', label: 'Pistas' },
        ]}
        apply={(kind) => ({ ...filters, kind })}
      />
      <FilterGroup<CardStatus>
        legend="Estado"
        current={filters.status}
        options={[
          { value: 'sin-video', label: 'Sin video' },
          { value: 'listo', label: 'Listas' },
        ]}
        apply={(status) => ({ ...filters, status })}
      />
    </div>
  );
}
