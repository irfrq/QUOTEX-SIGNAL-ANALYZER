import {useEffect, useState} from 'react';
import {Menu, Moon, Plus, Sun} from 'lucide-react';
import {APP_VERSION} from '../constants/defaults';
import type {NavTab} from '../types/quotex';

interface HeaderProps {
  activeTab: NavTab;
  totalPairs: number;
  totalWidgets: number;
  runningWidgets: number;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenAddWidget: () => void;
  onOpenMobileMenu: () => void;
}

const TAB_TITLES: Record<NavTab, string> = {
  dashboard: 'Dashboard',
  pairs: 'Pair Management',
  widgets: 'Signal Widgets',
  settings: 'Settings & Diagnostics',
};

export function Header({
  activeTab,
  totalPairs,
  totalWidgets,
  runningWidgets,
  theme,
  onToggleTheme,
  onOpenAddWidget,
  onOpenMobileMenu,
}: HeaderProps) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const formattedDate = now.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const formattedTime = now.toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const monitoringLabel =
    runningWidgets > 0
      ? `Live (${runningWidgets} active)`
      : totalWidgets > 0
        ? 'Paused'
        : 'Idle';

  return (
    <header className="sticky top-0 z-30 bg-white/90 dark:bg-[#080C16]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/80">
      <div className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3.5">
        {/* Left: Hamburger + Title + Clean Unboxed Metadata */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 -ml-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate">
                {TAB_TITLES[activeTab]}
              </h1>
              <span className="hidden sm:inline text-xs font-mono text-slate-400 dark:text-slate-500">
                {APP_VERSION}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span
                className={
                  runningWidgets > 0
                    ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                    : ''
                }
              >
                {monitoringLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">
                {formattedDate} {formattedTime}
              </span>
              <span aria-hidden="true" className="hidden sm:inline">
                ·
              </span>
              <span className="hidden sm:inline">
                {totalPairs} pairs · {totalWidgets} widgets
              </span>
            </div>
          </div>
        </div>

        {/* Right: Theme Switch + Primary Add Widget CTA */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors"
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenAddWidget}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-sky-600 hover:bg-sky-500 text-white shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>Add Widget</span>
          </button>
        </div>
      </div>
    </header>
  );
}
