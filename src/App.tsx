import {useEffect, useMemo, useState} from 'react';
import {Activity, Plus, RotateCcw, Search, Wrench} from 'lucide-react';
import {AddWidgetModal} from './components/AddWidgetModal';
import {Header} from './components/Header';
import {PairManagementView} from './components/PairManagementView';
import {SettingsView} from './components/SettingsView';
import {Sidebar} from './components/Sidebar';
import {SignalWidget} from './components/SignalWidget';
import {StatsStrip} from './components/StatsStrip';
import {DEFAULT_PAIRS, DEFAULT_SETTINGS} from './constants/defaults';
import {useWidgetEngine} from './hooks/useWidgetEngine';
import type {AppSettings, NavTab} from './types/quotex';
import {
  loadStoredPairs,
  loadStoredSettings,
  saveStoredPairs,
  saveStoredSettings,
} from './utils/storage';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [diagnosticsPair, setDiagnosticsPair] = useState<string | null>(null);

  const [pairs, setPairs] = useState<string[]>(() => loadStoredPairs());
  const [settings, setSettings] = useState<AppSettings>(() => loadStoredSettings());

  // Signal Widgets filter/search state
  const [widgetFilter, setWidgetFilter] = useState<'all' | 'running' | 'paused'>('all');
  const [widgetSearch, setWidgetSearch] = useState('');

  const {
    widgetConfigs,
    widgets,
    sessionStats,
    addWidgetsForPairs,
    removeWidget,
    pauseWidget,
    resumeWidget,
    resetWidget,
    toggleMinimizeWidget,
    pauseAllWidgets,
    resumeAllWidgets,
    resetAllWidgets,
    renamePairInWidgets,
  } = useWidgetEngine(settings);

  // Persist pairs & settings automatically
  useEffect(() => {
    saveStoredPairs(pairs);
  }, [pairs]);

  useEffect(() => {
    saveStoredSettings(settings);
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
  }, [settings]);

  const runningCount = useMemo(
    () => widgets.filter((w) => w.status === 'running').length,
    [widgets]
  );
  const pausedCount = useMemo(
    () => widgets.filter((w) => w.status === 'paused').length,
    [widgets]
  );

  const activeWidgetPairs = useMemo(
    () => widgetConfigs.map((w) => w.pair),
    [widgetConfigs]
  );

  const filteredWidgets = useMemo(() => {
    const q = widgetSearch.trim().toUpperCase();
    return widgets.filter((w) => {
      if (widgetFilter !== 'all' && w.status !== widgetFilter) return false;
      if (q && !w.pair.includes(q)) return false;
      return true;
    });
  }, [widgets, widgetFilter, widgetSearch]);

  const handleAddPair = (pair: string) => {
    setPairs((prev) => (prev.includes(pair) ? prev : [...prev, pair]));
  };

  const handleEditPair = (oldPair: string, newPair: string) => {
    setPairs((prev) => prev.map((p) => (p === oldPair ? newPair : p)));
    renamePairInWidgets(oldPair, newPair);
  };

  const handleDeletePair = (pair: string) => {
    setPairs((prev) => prev.filter((p) => p !== pair));
  };

  const handleResetDefaultPairs = () => {
    setPairs([...DEFAULT_PAIRS]);
  };

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => ({...prev, ...patch}));
  };

  const handleResetSettings = () => {
    setSettings({...DEFAULT_SETTINGS});
  };

  const handleOpenDiagnostics = (pair: string) => {
    setDiagnosticsPair(pair);
    setActiveTab('settings');
    window.setTimeout(() => {
      document
        .getElementById('api-diagnostics')
        ?.scrollIntoView({behavior: 'smooth', block: 'start'});
    }, 60);
  };

  const handleLaunchSingleWidget = (pair: string) => {
    addWidgetsForPairs([pair]);
    setActiveTab('dashboard');
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-[#080C16] dark:text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        totalPairs={pairs.length}
        totalWidgets={widgets.length}
        runningWidgets={runningCount}
        pausedWidgets={pausedCount}
        onPauseAll={pauseAllWidgets}
        onResumeAll={resumeAllWidgets}
        onResetAll={resetAllWidgets}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <Header
          activeTab={activeTab}
          totalPairs={pairs.length}
          totalWidgets={widgets.length}
          runningWidgets={runningCount}
          theme={settings.theme}
          onToggleTheme={() =>
            handleUpdateSettings({
              theme: settings.theme === 'dark' ? 'light' : 'dark',
            })
          }
          onOpenAddWidget={() => setAddModalOpen(true)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto space-y-6">
          {activeTab === 'dashboard' && (
            <>
              <StatsStrip
                totalPairs={pairs.length}
                totalWidgets={widgets.length}
                runningWidgets={runningCount}
                pausedWidgets={pausedCount}
                stats={sessionStats}
              />

              {widgets.length === 0 ? (
                <section className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0F1623] p-8 sm:p-12 text-center space-y-5">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20">
                    <Activity className="h-6 w-6" />
                  </div>
                  <div className="max-w-lg mx-auto space-y-2">
                    <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                      No Signal Widgets Active
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Add one or more currency pair widgets to begin collecting 12 independent
                      API responses per minute and generating an Entry 13 majority recommendation.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setAddModalOpen(true)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-sky-600 hover:bg-sky-500 text-white transition-colors"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Add Widget</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('settings')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Wrench className="h-4 w-4" />
                      <span>API Diagnostics</span>
                    </button>
                  </div>
                </section>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-5 items-start">
                  {widgets.map((widget) => (
                    <SignalWidget
                      key={widget.id}
                      widget={widget}
                      entriesPerCycle={settings.entriesPerCycle}
                      pollingIntervalSec={settings.pollingIntervalSec}
                      visibleEntriesLimit={settings.visibleEntriesLimit}
                      animationsEnabled={settings.animationsEnabled}
                      onPause={pauseWidget}
                      onResume={resumeWidget}
                      onReset={resetWidget}
                      onToggleMinimize={toggleMinimizeWidget}
                      onRemove={removeWidget}
                      onOpenDiagnostics={handleOpenDiagnostics}
                    />
                  ))}
                </div>
              )}
            </>
          )}

          {activeTab === 'pairs' && (
            <PairManagementView
              pairs={pairs}
              activeWidgetPairs={activeWidgetPairs}
              baseUrl={settings.baseUrl}
              onAddPair={handleAddPair}
              onEditPair={handleEditPair}
              onDeletePair={handleDeletePair}
              onResetDefaults={handleResetDefaultPairs}
              onLaunchWidget={handleLaunchSingleWidget}
            />
          )}

          {activeTab === 'widgets' && (
            <div className="space-y-5">
              {/* Filter Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0F1623] px-4 py-3">
                <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#080C16] self-start">
                  {(['all', 'running', 'paused'] as const).map((statusKey) => (
                    <button
                      key={statusKey}
                      type="button"
                      onClick={() => setWidgetFilter(statusKey)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                        widgetFilter === statusKey
                          ? 'bg-white dark:bg-[#141D2F] text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {statusKey} (
                      {statusKey === 'all'
                        ? widgets.length
                        : statusKey === 'running'
                          ? runningCount
                          : pausedCount}
                      )
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  {widgets.length > 0 && (
                    <button
                      type="button"
                      onClick={resetAllWidgets}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset All</span>
                    </button>
                  )}
                  <div className="relative sm:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={widgetSearch}
                      onChange={(e) => setWidgetSearch(e.target.value)}
                      placeholder="Filter widgets by pair..."
                      className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080C16] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/50"
                    />
                  </div>
                </div>
              </div>

              {filteredWidgets.length === 0 ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0F1623] p-10 text-center space-y-3">
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {widgets.length === 0
                      ? 'No signal widgets have been added yet.'
                      : 'No widgets match the current filter.'}
                  </p>
                  {widgets.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setAddModalOpen(true)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-sky-600 hover:bg-sky-500 text-white transition-colors"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Add Widget</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-5 items-start">
                  {filteredWidgets.map((widget) => (
                    <SignalWidget
                      key={widget.id}
                      widget={widget}
                      entriesPerCycle={settings.entriesPerCycle}
                      pollingIntervalSec={settings.pollingIntervalSec}
                      visibleEntriesLimit={settings.visibleEntriesLimit}
                      animationsEnabled={settings.animationsEnabled}
                      onPause={pauseWidget}
                      onResume={resumeWidget}
                      onReset={resetWidget}
                      onToggleMinimize={toggleMinimizeWidget}
                      onRemove={removeWidget}
                      onOpenDiagnostics={handleOpenDiagnostics}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'settings' && (
            <SettingsView
              settings={settings}
              pairs={pairs}
              diagnosticsPair={diagnosticsPair}
              onUpdateSettings={handleUpdateSettings}
              onResetSettings={handleResetSettings}
            />
          )}
        </main>
      </div>

      <AddWidgetModal
        isOpen={addModalOpen}
        availablePairs={pairs}
        activeWidgetPairs={activeWidgetPairs}
        onClose={() => setAddModalOpen(false)}
        onAddPairs={addWidgetsForPairs}
      />
    </div>
  );
}
