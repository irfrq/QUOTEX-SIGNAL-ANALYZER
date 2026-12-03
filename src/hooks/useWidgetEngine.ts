import {useCallback, useEffect, useRef, useState} from 'react';
import {WidgetScheduler} from '../engine/WidgetScheduler';
import type {
  AppSettings,
  SessionStats,
  SignalValue,
  WidgetConfig,
  WidgetRuntimeState,
} from '../types/quotex';
import {loadStoredWidgets, saveStoredWidgets} from '../utils/storage';

export function useWidgetEngine(settings: AppSettings) {
  const [widgetConfigs, setWidgetConfigs] = useState<WidgetConfig[]>(() =>
    loadStoredWidgets()
  );
  const [widgetStates, setWidgetStates] = useState<Record<string, WidgetRuntimeState>>({});
  const [sessionStats, setSessionStats] = useState<SessionStats>({
    totalRequests: 0,
    totalUp: 0,
    totalDown: 0,
    totalNa: 0,
    completedCycles: 0,
  });

  const schedulersRef = useRef<Map<string, WidgetScheduler>>(new Map());
  const settingsRef = useRef<AppSettings>(settings);
  settingsRef.current = settings;

  const createSchedulerForConfig = useCallback((config: WidgetConfig) => {
    if (schedulersRef.current.has(config.id)) return;

    const scheduler = new WidgetScheduler(config, settingsRef.current, {
      onStateChange: (snapshot) => {
        setWidgetStates((prev) => ({
          ...prev,
          [snapshot.id]: snapshot,
        }));
      },
      onRequestRecorded: (signal: SignalValue) => {
        setSessionStats((prev) => ({
          ...prev,
          totalRequests: prev.totalRequests + 1,
          totalUp: prev.totalUp + (signal === 'UP' ? 1 : 0),
          totalDown: prev.totalDown + (signal === 'DOWN' ? 1 : 0),
          totalNa: prev.totalNa + (signal === 'N/A' ? 1 : 0),
        }));
      },
      onCycleCompleted: () => {
        setSessionStats((prev) => ({
          ...prev,
          completedCycles: prev.completedCycles + 1,
        }));
      },
    });

    schedulersRef.current.set(config.id, scheduler);
  }, []);

  // Initialize restored widgets on mount and destroy all on unmount
  useEffect(() => {
    for (const cfg of widgetConfigs) {
      createSchedulerForConfig(cfg);
    }

    return () => {
      for (const scheduler of schedulersRef.current.values()) {
        scheduler.destroy();
      }
      schedulersRef.current.clear();
    };
    // Run only once on mount/unmount; incremental add/remove is handled explicitly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist widget configuration changes cleanly
  useEffect(() => {
    saveStoredWidgets(widgetConfigs);
  }, [widgetConfigs]);

  // Propagate settings changes to all active schedulers
  useEffect(() => {
    for (const scheduler of schedulersRef.current.values()) {
      scheduler.updateSettings(settings);
    }
  }, [settings]);

  const addWidgetsForPairs = useCallback(
    (pairsToAdd: string[]) => {
      if (pairsToAdd.length === 0) return;

      setWidgetConfigs((prev) => {
        const existingPairs = new Set(prev.map((w) => w.pair));
        const newConfigs: WidgetConfig[] = [];

        for (const rawPair of pairsToAdd) {
          const pair = rawPair.trim().toUpperCase();
          if (!pair || existingPairs.has(pair)) continue;
          existingPairs.add(pair);
          const cfg: WidgetConfig = {
            id: `w_${pair}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            pair,
            minimized: false,
            createdAt: Date.now(),
          };
          newConfigs.push(cfg);
        }

        if (newConfigs.length === 0) return prev;

        // Instantiate independent schedulers immediately for new widgets
        queueMicrotask(() => {
          for (const cfg of newConfigs) {
            createSchedulerForConfig(cfg);
          }
        });

        return [...prev, ...newConfigs];
      });
    },
    [createSchedulerForConfig]
  );

  const removeWidget = useCallback((widgetId: string) => {
    const scheduler = schedulersRef.current.get(widgetId);
    if (scheduler) {
      scheduler.destroy();
      schedulersRef.current.delete(widgetId);
    }

    setWidgetConfigs((prev) => prev.filter((w) => w.id !== widgetId));
    setWidgetStates((prev) => {
      const next = {...prev};
      delete next[widgetId];
      return next;
    });
  }, []);

  const pauseWidget = useCallback((widgetId: string) => {
    schedulersRef.current.get(widgetId)?.pause();
  }, []);

  const resumeWidget = useCallback((widgetId: string) => {
    schedulersRef.current.get(widgetId)?.resume();
  }, []);

  const resetWidget = useCallback((widgetId: string) => {
    schedulersRef.current.get(widgetId)?.reset();
  }, []);

  const toggleMinimizeWidget = useCallback((widgetId: string) => {
    setWidgetConfigs((prev) =>
      prev.map((w) => {
        if (w.id !== widgetId) return w;
        const nextMin = !w.minimized;
        schedulersRef.current.get(widgetId)?.setMinimized(nextMin);
        return {...w, minimized: nextMin};
      })
    );
  }, []);

  const pauseAllWidgets = useCallback(() => {
    for (const scheduler of schedulersRef.current.values()) {
      scheduler.pause();
    }
  }, []);

  const resumeAllWidgets = useCallback(() => {
    for (const scheduler of schedulersRef.current.values()) {
      scheduler.resume();
    }
  }, []);

  const resetAllWidgets = useCallback(() => {
    for (const scheduler of schedulersRef.current.values()) {
      scheduler.reset();
    }
  }, []);

  const renamePairInWidgets = useCallback((oldPair: string, newPair: string) => {
    setWidgetConfigs((prev) =>
      prev.map((w) => {
        if (w.pair !== oldPair) return w;
        schedulersRef.current.get(w.id)?.updatePair(newPair);
        return {...w, pair: newPair};
      })
    );
  }, []);

  const orderedWidgets: WidgetRuntimeState[] = widgetConfigs
    .map((cfg) => widgetStates[cfg.id])
    .filter((state): state is WidgetRuntimeState => Boolean(state));

  return {
    widgetConfigs,
    widgets: orderedWidgets,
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
  };
}
