import type {SessionStats} from '../types/quotex';

interface StatsStripProps {
  totalPairs: number;
  totalWidgets: number;
  runningWidgets: number;
  pausedWidgets: number;
  stats: SessionStats;
}

export function StatsStrip({
  totalPairs,
  totalWidgets,
  runningWidgets,
  pausedWidgets,
  stats,
}: StatsStripProps) {
  const items = [
    {
      label: 'Configured Pairs',
      value: String(totalPairs),
      accent: 'text-slate-900 dark:text-white',
    },
    {
      label: 'Active Widgets',
      value: String(totalWidgets),
      sub: `${runningWidgets} running · ${pausedWidgets} paused`,
      accent: 'text-sky-600 dark:text-sky-400',
    },
    {
      label: 'API Requests',
      value: String(stats.totalRequests),
      accent: 'text-slate-900 dark:text-white',
    },
    {
      label: 'UP Responses',
      value: String(stats.totalUp),
      accent: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'DOWN Responses',
      value: String(stats.totalDown),
      accent: 'text-rose-600 dark:text-rose-400',
    },
    {
      label: 'N/A Responses',
      value: String(stats.totalNa),
      accent: 'text-amber-600 dark:text-amber-400',
    },
    {
      label: 'Completed Cycles',
      value: String(stats.completedCycles),
      accent: 'text-indigo-600 dark:text-indigo-400',
    },
  ];

  return (
    <section
      aria-label="Dashboard statistics"
      className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0F1623] overflow-hidden"
    >
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800/80">
        {items.map((item) => (
          <div key={item.label} className="px-4 py-3.5 min-w-0">
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {item.label}
            </div>
            <div
              className={`mt-1 font-mono text-xl font-semibold tabular-nums ${item.accent}`}
            >
              {item.value}
            </div>
            {item.sub && (
              <div className="mt-0.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate tabular-nums">
                {item.sub}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
