import {useMemo, useState} from 'react';
import {
  Check,
  ChevronDown,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {DEFAULT_PAIRS} from '../constants/defaults';
import {normalizePairInput} from '../utils/analyzer';

interface PairManagementViewProps {
  pairs: string[];
  activeWidgetPairs: string[];
  baseUrl: string;
  onAddPair: (pair: string) => void;
  onEditPair: (oldPair: string, newPair: string) => void;
  onDeletePair: (pair: string) => void;
  onResetDefaults: () => void;
  onLaunchWidget: (pair: string) => void;
}

export function PairManagementView({
  pairs,
  activeWidgetPairs,
  baseUrl,
  onAddPair,
  onEditPair,
  onDeletePair,
  onResetDefaults,
  onLaunchWidget,
}: PairManagementViewProps) {
  const [newPairInput, setNewPairInput] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Searchable dropdown state
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [dropdownSearch, setDropdownSearch] = useState('');
  const [selectedPreviewPair, setSelectedPreviewPair] = useState<string>(
    pairs[0] ?? 'EURJPY'
  );

  // Inline editing state
  const [editingPair, setEditingPair] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const activeSet = useMemo(() => new Set(activeWidgetPairs), [activeWidgetPairs]);

  const filteredPairs = useMemo(() => {
    const q = searchQuery.trim().toUpperCase();
    if (!q) return pairs;
    return pairs.filter((p) => p.includes(q));
  }, [pairs, searchQuery]);

  const dropdownPairs = useMemo(() => {
    const q = dropdownSearch.trim().toUpperCase();
    if (!q) return pairs;
    return pairs.filter((p) => p.includes(q));
  }, [pairs, dropdownSearch]);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizePairInput(newPairInput);
    if (normalized.length < 3 || normalized.length > 16) {
      setAddError('Enter a valid currency pair symbol (3–16 alphanumeric characters, e.g. EURGBP).');
      return;
    }
    if (pairs.includes(normalized)) {
      setAddError(`Pair "${normalized}" already exists.`);
      return;
    }
    onAddPair(normalized);
    setNewPairInput('');
    setAddError(null);
    setSelectedPreviewPair(normalized);
  };

  const startEditing = (pair: string) => {
    setEditingPair(pair);
    setEditValue(pair);
    setEditError(null);
  };

  const cancelEditing = () => {
    setEditingPair(null);
    setEditValue('');
    setEditError(null);
  };

  const saveEdit = (oldPair: string) => {
    const normalized = normalizePairInput(editValue);
    if (normalized.length < 3 || normalized.length > 16) {
      setEditError('Must be 3–16 alphanumeric characters.');
      return;
    }
    if (normalized !== oldPair && pairs.includes(normalized)) {
      setEditError(`"${normalized}" already exists.`);
      return;
    }
    if (normalized !== oldPair) {
      onEditPair(oldPair, normalized);
      if (selectedPreviewPair === oldPair) {
        setSelectedPreviewPair(normalized);
      }
    }
    cancelEditing();
  };

  const cleanBase = baseUrl.trim().replace(/\?+$/, '');

  return (
    <div className="space-y-6">
      {/* Top Row: Add Pair + Searchable Pair Dropdown Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Add New Currency Pair */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0F1623] p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Add Currency Pair
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Pairs are stored in uppercase and normalized to lowercase for API requests.
            </p>
          </div>

          <form onSubmit={handleAddSubmit} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={newPairInput}
                onChange={(e) => {
                  setNewPairInput(e.target.value);
                  if (addError) setAddError(null);
                }}
                placeholder="Enter pair code (e.g. EURGBP, BTCUSD)"
                maxLength={16}
                className="flex-1 px-3.5 py-2.5 text-sm font-mono uppercase rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080C16] text-slate-900 dark:text-white placeholder:normal-case placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/50"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-sky-600 hover:bg-sky-500 text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>Add Pair</span>
              </button>
            </div>
            {addError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{addError}</p>
            )}
          </form>
        </section>

        {/* Searchable Currency Pair Dropdown */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0F1623] p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Searchable Pair Selector
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Inspect configured pairs, verify dynamic endpoint formatting, or launch a widget.
            </p>
          </div>

          <div className="relative">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => setDropdownOpen((o) => !o)}
                className="flex-1 flex items-center justify-between px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080C16] text-slate-900 dark:text-white hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <span className="font-mono font-semibold">
                  {pairs.includes(selectedPreviewPair)
                    ? selectedPreviewPair
                    : pairs[0] ?? 'No pairs available'}
                </span>
                <ChevronDown className="h-4 w-4 text-slate-400" />
              </button>

              <button
                type="button"
                disabled={
                  !pairs.includes(selectedPreviewPair) ||
                  activeSet.has(selectedPreviewPair)
                }
                onClick={() => onLaunchWidget(selectedPreviewPair)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold border border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300 hover:bg-sky-500/20 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>
                  {activeSet.has(selectedPreviewPair) ? 'Widget Active' : 'Launch Widget'}
                </span>
              </button>
            </div>

            {dropdownOpen && (
              <div className="absolute left-0 right-0 z-20 mt-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1623] shadow-xl overflow-hidden">
                <div className="p-2 border-b border-slate-200 dark:border-slate-800">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={dropdownSearch}
                      onChange={(e) => setDropdownSearch(e.target.value)}
                      placeholder="Filter pairs..."
                      autoFocus
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080C16] text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-sky-500"
                    />
                  </div>
                </div>
                <div className="max-h-48 overflow-y-auto terminal-scroll divide-y divide-slate-100 dark:divide-slate-800/60">
                  {dropdownPairs.length === 0 ? (
                    <div className="px-3 py-4 text-xs text-center text-slate-500">
                      No matching pairs
                    </div>
                  ) : (
                    dropdownPairs.map((pair) => (
                      <button
                        key={pair}
                        type="button"
                        onClick={() => {
                          setSelectedPreviewPair(pair);
                          setDropdownOpen(false);
                          setDropdownSearch('');
                        }}
                        className="w-full flex items-center justify-between px-3.5 py-2 text-xs font-mono hover:bg-slate-50 dark:hover:bg-slate-800/50 text-left text-slate-800 dark:text-slate-200"
                      >
                        <span className="font-semibold">{pair}</span>
                        <span className="text-slate-400">
                          ?para={pair.toLowerCase()}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {pairs.includes(selectedPreviewPair) && (
            <div className="text-xs font-mono text-slate-500 dark:text-slate-400 break-all">
              Endpoint: {cleanBase}?para={selectedPreviewPair.toLowerCase()}
            </div>
          )}
        </section>
      </div>

      {/* Configured Pairs Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0F1623] overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Configured Currency Pairs ({pairs.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Changes persist automatically in LocalStorage.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative flex-1 sm:w-56">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search pairs..."
                className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080C16] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/50"
              />
            </div>

            <button
              type="button"
              onClick={onResetDefaults}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              title={`Restore ${DEFAULT_PAIRS.length} default pairs`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restore Defaults</span>
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800/70">
          {filteredPairs.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              {pairs.length === 0
                ? 'No currency pairs configured. Add a pair above or restore defaults.'
                : `No pairs match "${searchQuery}".`}
            </div>
          ) : (
            filteredPairs.map((pair, idx) => {
              const isEditing = editingPair === pair;
              const hasWidget = activeSet.has(pair);

              return (
                <div
                  key={pair}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span className="w-6 text-xs font-mono text-slate-400 tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>

                    {isEditing ? (
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editValue}
                            onChange={(e) => {
                              setEditValue(e.target.value);
                              if (editError) setEditError(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                saveEdit(pair);
                              } else if (e.key === 'Escape') {
                                cancelEditing();
                              }
                            }}
                            maxLength={16}
                            autoFocus
                            className="w-36 px-2.5 py-1 text-sm font-mono uppercase rounded border border-sky-500 bg-white dark:bg-[#080C16] text-slate-900 dark:text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => saveEdit(pair)}
                            aria-label="Save pair edit"
                            className="p-1.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={cancelEditing}
                            aria-label="Cancel pair edit"
                            className="p-1.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        {editError && (
                          <div className="text-[11px] text-rose-500">{editError}</div>
                        )}
                      </div>
                    ) : (
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                            {pair}
                          </span>
                          <span className="text-xs font-mono text-slate-400">
                            para={pair.toLowerCase()}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2 shrink-0">
                    {!hasWidget ? (
                      <button
                        type="button"
                        onClick={() => onLaunchWidget(pair)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium text-sky-700 dark:text-sky-300 hover:bg-sky-500/10 transition-colors whitespace-nowrap"
                      >
                        + Launch Widget
                      </button>
                    ) : (
                      <span className="px-2 py-1 text-xs font-mono text-emerald-600 dark:text-emerald-400">
                        Widget Active
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => startEditing(pair)}
                      aria-label={`Edit ${pair}`}
                      title={`Edit ${pair}`}
                      className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeletePair(pair)}
                      aria-label={`Delete ${pair}`}
                      title={`Delete ${pair}`}
                      className="p-2 rounded-lg text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
