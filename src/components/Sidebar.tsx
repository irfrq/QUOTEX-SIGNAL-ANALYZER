import {
  Activity,
  BarChart3,
  Coins,
  LayoutDashboard,
  Pause,
  Play,
  RotateCcw,
  Settings,
  X,
} from 'lucide-react';
import {APP_VERSION} from '../constants/defaults';
import type {NavTab} from '../types/quotex';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  totalPairs: number;
  totalWidgets: number;
  runningWidgets: number;
  pausedWidgets: number;
  onPauseAll: () => void;
  onResumeAll: () => void;
  onResetAll: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  {id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard},
  {id: 'pairs', label: 'Pair Management', icon: Coins},
  {id: 'widgets', label: 'Signal Widgets', icon: Activity},
  {id: 'settings', label: 'Settings', icon: Settings},
];

export function Sidebar({
  activeTab,
  onSelectTab,
  totalPairs,
  totalWidgets,
  runningWidgets,
  pausedWidgets,
  onPauseAll,
  onResumeAll,
  onResetAll,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleNavClick = (tab: NavTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-[#0B101B] border-r border-slate-200 dark:border-slate-800/80">
      <div>
        {/* Brand lockup */}
        <div className="flex items-center justify-between px-5 py-5 border-b border-slate-200 dark:border-slate-800/80">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20">
              <BarChart3 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate">
                Quotex Signal Analyzer
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                Terminal {APP_VERSION} · 12-Step Engine
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="px-3 py-4 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'pairs' && (
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {totalPairs}
                  </span>
                )}
                {item.id === 'widgets' && (
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {totalWidgets}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Monitoring Status & Global Controls */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800/80 space-y-3">
        <div className="space-y-1 text-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span>Monitoring</span>
            <span
              className={`font-medium ${
                runningWidgets > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {runningWidgets > 0 ? 'Live Polling' : totalWidgets > 0 ? 'Paused' : 'Idle'}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 tabular-nums">
            <span>Running / Paused</span>
            <span className="font-mono text-slate-800 dark:text-slate-200">
              {runningWidgets} / {pausedWidgets}
            </span>
          </div>
        </div>

        {totalWidgets > 0 && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onResumeAll}
                disabled={pausedWidgets === 0}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Resume All</span>
              </button>
              <button
                type="button"
                onClick={onPauseAll}
                disabled={runningWidgets === 0}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap"
              >
                <Pause className="h-3.5 w-3.5" />
                <span>Pause All</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onResetAll}
              className="w-full flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset All Widgets</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Tablet/Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[82vw] h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
