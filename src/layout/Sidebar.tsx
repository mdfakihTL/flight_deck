import { motion } from 'framer-motion';
import { Lock, PanelLeftClose, Plane, Sparkles } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { actionableCount } from '../store/selectors';
import { ROLES } from '../domain/roles';
import { useActions, useCanOpen, usePersona } from '../store/hooks';
import { IconButton } from '../ui/Button';
import { useStore } from '../store/useStore';
import { cn } from '../ui/cn';
import { ALL_NAV, NAV, type NavGroup } from './nav';

function InboxBadge() {
  const persona = usePersona();
  const count = useStore((s) => actionableCount(s.sim, persona));
  if (!count) return null;
  return (
    <motion.span key={count} initial={{ scale: 0.6 }} animate={{ scale: 1 }} className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-bad px-1.5 text-[11px] font-bold text-white">
      {count}
    </motion.span>
  );
}

export function Brand({ compact }: { compact?: boolean }) {
  return (
    <NavLink to="/welcome" className="group flex items-center gap-2.5 px-2" aria-label="FlightDeck: the story">
      <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-[linear-gradient(140deg,#0b1626,#13304a)] shadow-card ring-1 ring-[color-mix(in_srgb,var(--fc)_40%,transparent)]">
        <span className="absolute inset-0 rounded-xl opacity-70 animate-spin-slow" style={{ background: 'conic-gradient(from 0deg, transparent 0 70%, color-mix(in srgb, var(--fc) 55%, transparent) 85%, transparent 100%)', mask: 'radial-gradient(circle, transparent 55%, black 57%)', WebkitMask: 'radial-gradient(circle, transparent 55%, black 57%)' }} aria-hidden="true" />
        <Plane size={17} className="relative -rotate-12 text-[#f5b544]" />
      </span>
      {!compact && (
        <span className="leading-none">
          <span className="block font-display text-[19px] font-extrabold tracking-[-0.02em] text-ink">FlightDeck</span>
          <span className="block text-[11px] font-semibold text-muted">Agentic SDLC · TLE</span>
        </span>
      )}
    </NavLink>
  );
}

/** Only the screens this seat can open. Empty groups disappear. */
function useMyNav(): { groups: NavGroup[]; shown: number } {
  const canOpen = useCanOpen();
  const groups = NAV.map((g) => ({ ...g, items: g.items.filter((i) => canOpen(i.to)) })).filter((g) => g.items.length > 0);
  return { groups, shown: groups.reduce((n, g) => n + g.items.length, 0) };
}

/** docked: the wide-screen menu, which can be hidden. Without it: the phone drawer. */
export function Sidebar({ docked }: { docked?: boolean }) {
  const persona = usePersona();
  const { groups, shown } = useMyNav();
  const { setSidebar } = useActions();
  const hidden = ALL_NAV.length - shown;
  return (
    <nav aria-label="Main" className="flex h-full flex-col gap-5 overflow-y-auto px-3 py-4">
      <div className="flex items-center gap-1">
        <div className="min-w-0 flex-1">
          <Brand />
        </div>
        {docked && (
          <IconButton size="sm" label="Hide the menu" title="Hide the menu" onClick={() => setSidebar(false)}>
            <PanelLeftClose size={16} />
          </IconButton>
        )}
      </div>
      {groups.map((g) => (
        <div key={g.label}>
          <div className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-[0.12em] text-faint">{g.label}</div>
          <ul className="space-y-0.5">
            {g.items.map((item) => {
              const I = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex items-center gap-3 rounded-xl px-3 py-2 transition-colors',
                        isActive ? 'bg-surface text-ink shadow-card ring-1 ring-line' : 'text-ink-2 hover:bg-surface-3/70 hover:text-ink',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && <motion.span layoutId="nav-pill" className="absolute left-0 top-2 bottom-2 w-0.75 rounded-full bg-accent" />}
                        <I size={18} className={cn('shrink-0', isActive ? 'text-accent' : 'text-muted group-hover:text-ink')} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[14px] font-semibold leading-tight">{item.label}</span>
                          <span className="block truncate text-[11.5px] text-faint">{item.hint}</span>
                        </span>
                        {item.badge === 'inbox' && <InboxBadge />}
                      </>
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {hidden > 0 && (
        <p className="mt-auto flex items-start gap-2 px-3 text-[11.5px] leading-snug text-faint" data-testid="seat-screens">
          <Lock size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            A {ROLES[persona.role].label.toLowerCase()} sees {shown} of {ALL_NAV.length} screens. Switch seat at the top to see the others.
          </span>
        </p>
      )}
      <NavLink to="/welcome" className={cn(hidden > 0 ? '' : 'mt-auto', 'flex items-center gap-2 rounded-xl border border-dashed border-line-2 px-3 py-2.5 text-[13px] font-semibold text-ink-2 hover:border-accent hover:text-ink')}>
        <Sparkles size={15} className="text-accent" />
        The story in 60 seconds
      </NavLink>
    </nav>
  );
}
