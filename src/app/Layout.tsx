import { useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { OfflineBanner } from '../components/ui/OfflineBanner';
import { GlucoseIcon, InsulinIcon, MealIcon, TodayIcon } from '../components/ui/Icons';
import type { ReactNode } from 'react';

interface Tab {
  to: string;
  label: string;
  icon: ReactNode;
  /** Active colour: the record's type colour; Today uses ink. */
  active: string;
}

const TABS: Tab[] = [
  { to: '/', label: 'Today', icon: <TodayIcon />, active: 'text-ink' },
  { to: '/glucose', label: 'Glucose', icon: <GlucoseIcon />, active: 'text-glucose' },
  { to: '/insulin', label: 'Insulin', icon: <InsulinIcon />, active: 'text-insulin' },
  { to: '/meals', label: 'Meals', icon: <MealIcon />, active: 'text-meal' },
];

/** Add and edit routes (/glucose/new, /meals/:id ...) get the full screen. */
const FORM_ROUTE = /^\/(glucose|insulin|meals)\/[^/]+\/?$/;

export function Layout() {
  const { pathname } = useLocation();
  const showNav = !FORM_ROUTE.test(pathname);

  // Lets the toast container (outside the router) sit above the nav.
  useEffect(() => {
    const root = document.documentElement;
    root.toggleAttribute('data-bottom-nav', showNav);
    return () => root.removeAttribute('data-bottom-nav');
  }, [showNav]);

  return (
    <div className="min-h-dvh">
      <OfflineBanner />
      <main
        className={`mx-auto w-full max-w-lg px-4 pt-[calc(1rem+env(safe-area-inset-top))] ${
          showNav
            ? 'pb-[calc(6rem+env(safe-area-inset-bottom))]'
            : 'pb-[calc(2rem+env(safe-area-inset-bottom))]'
        }`}
      >
        <Outlet />
      </main>
      {showNav ? (
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-paper pb-[env(safe-area-inset-bottom)]"
        >
          <ul className="mx-auto grid max-w-lg grid-cols-4">
            {TABS.map((tab) => (
              <li key={tab.to}>
                <NavLink
                  to={tab.to}
                  end={tab.to === '/'}
                  className={({ isActive }) =>
                    `flex min-h-16 flex-col items-center justify-center gap-0.5 text-[15px] ${
                      isActive ? `${tab.active} font-bold` : 'text-ink-muted font-medium'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        aria-hidden="true"
                        className={`h-1 w-8 rounded-full ${isActive ? 'bg-current' : 'bg-transparent'}`}
                      />
                      {tab.icon}
                      <span>{tab.label}</span>
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}
