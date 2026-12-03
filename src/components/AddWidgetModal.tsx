import {useEffect, useMemo, useState} from 'react';
import {Check, Plus, Search, X} from 'lucide-react';

interface AddWidgetModalProps {
  isOpen: boolean;
  availablePairs: string[];
  activeWidgetPairs: string[];
  onClose: () => void;
  onAddPairs: (pairs: string[]) => void;
}

export function AddWidgetModal({
  isOpen,
  availablePairs,
  activeWidgetPairs,
  onClose,
  onAddPairs,
}: AddWidgetModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPairs, setSelectedPairs] = useState<string[]>([]);

  const activeSet = useMemo(() => new Set(activeWidgetPairs), [activeWidgetPairs]);

  const unaddedPairs = useMemo(
    () => availablePairs.filter((pair) => !activeSet.has(pair)),
    [availablePairs, activeSet]
  );

  const filteredPairs = useMemo(() => {
    const q = searchQuery.trim().toUpperCase();
    if (!q) return availablePairs;
    return availablePairs.filter((p) => p.includes(q));
  }, [availablePairs, searchQuery]);

  // Reset selection state only when modal transitions to open
  useEffect(() => {
    if (isOpen) {
      setSearchQuery('');
      setSelectedPairs(unaddedPairs.length > 0 ? [unaddedPairs[0]] : []);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const allUnaddedSelected =
    unaddedPairs.length > 0 &&
    unaddedPairs.every((pair) => selectedPairs.includes(pair));

  const togglePair = (pair: string) => {
    if (activeSet.has(pair)) return;
    setSelectedPairs((prev) =>
      prev.includes(pair) ? prev.filter((p) => p !== pair) : [...prev, pair]
    );
  };

  const handleToggleSelectAll = () => {
    if (allUnaddedSelected) {
      setSelectedPairs([]);
    } else {
      setSelectedPairs([...unaddedPairs]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedPairs.length === 0) return;
    onAddPairs(selectedPairs);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-widget-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1623] shadow-2xl overflow-hidden"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2
              id="add-widget-title"
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            >
              Add Signal Widget
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Select one or more currency pairs to launch independent 12-entry polling monitors.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search + Select All Controls */}
        <div className="p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search currency pair (e.g. EURJPY)..."
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080C16] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/50"
              />
            </div>
            <button
              type="button"
              onClick={handleToggleSelectAll}
              disabled={unaddedPairs.length === 0}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
            >
              {allUnaddedSelected ? 'Clear Selection' : `Select All (${unaddedPairs.length})`}
            </button>
          </div>

          {/* Pair List */}
          <div className="max-h-72 overflow-y-auto terminal-scroll rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800/70">
            {filteredPairs.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No currency pairs match "{searchQuery}".
              </div>
            ) : (
              filteredPairs.map((pair) => {
                const alreadyAdded = activeSet.has(pair);
                const isSelected = selectedPairs.includes(pair);

                return (
                  <button
                    key={pair}
                    type="button"
                    disabled={alreadyAdded}
                    onClick={() => togglePair(pair)}
                    className={`w-full flex items-center justify-between px-4 py-3 text-left transition-colors ${
                      alreadyAdded
                        ? 'opacity-50 cursor-not-allowed bg-slate-50/50 dark:bg-slate-900/30'
                        : isSelected
                          ? 'bg-sky-500/10 text-slate-900 dark:text-white'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded border text-xs transition-colors ${
                          alreadyAdded
                            ? 'border-slate-300 dark:border-slate-700 bg-slate-200 dark:bg-slate-800 text-slate-500'
                            : isSelected
                              ? 'border-sky-500 bg-sky-500 text-white'
                              : 'border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {(isSelected || alreadyAdded) && <Check className="h-3.5 w-3.5" />}
                      </span>
                      <span className="font-mono text-sm font-semibold tracking-wide">
                        {pair}
                      </span>
                    </div>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      {alreadyAdded
                        ? 'Widget Active'
                        : `?para=${pair.toLowerCase()}`}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B101B]">
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {selectedPairs.length} pair{selectedPairs.length === 1 ? '' : 's'} selected
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={selectedPairs.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-sky-600 hover:bg-sky-500 text-white disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>
                Add Widget{selectedPairs.length > 1 ? `s (${selectedPairs.length})` : ''}
              </span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
