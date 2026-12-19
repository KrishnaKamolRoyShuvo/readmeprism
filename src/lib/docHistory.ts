export interface DocHistoryState<T> {
  past: T[];
  future: T[];
  maxSteps: number;
}

export function createDocHistory<T>(maxSteps = 30): DocHistoryState<T> {
  return { past: [], future: [], maxSteps: Math.max(1, Math.floor(maxSteps)) };
}

function cloneSnapshot<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function pushDocHistory<T>(
  history: DocHistoryState<T>,
  previousSnapshot: T,
  nextSnapshot: T
): DocHistoryState<T> {
  const prevKey = JSON.stringify(previousSnapshot);
  const nextKey = JSON.stringify(nextSnapshot);
  if (prevKey === nextKey) return history;

  const past = [...history.past, cloneSnapshot(previousSnapshot)];
  const trimmedPast =
    past.length > history.maxSteps ? past.slice(past.length - history.maxSteps) : past;

  return {
    past: trimmedPast,
    future: [],
    maxSteps: history.maxSteps,
  };
}

export function undoDocHistory<T>(
  history: DocHistoryState<T>,
  currentSnapshot: T
): { history: DocHistoryState<T>; snapshot: T } | null {
  if (history.past.length === 0) return null;
  const previous = history.past[history.past.length - 1];
  const past = history.past.slice(0, -1);
  const future = [cloneSnapshot(currentSnapshot), ...history.future].slice(0, history.maxSteps);
  return {
    history: {
      past,
      future,
      maxSteps: history.maxSteps,
    },
    snapshot: cloneSnapshot(previous),
  };
}

export function redoDocHistory<T>(
  history: DocHistoryState<T>,
  currentSnapshot: T
): { history: DocHistoryState<T>; snapshot: T } | null {
  if (history.future.length === 0) return null;
  const next = history.future[0];
  const future = history.future.slice(1);
  const past = [...history.past, cloneSnapshot(currentSnapshot)];
  const trimmedPast =
    past.length > history.maxSteps ? past.slice(past.length - history.maxSteps) : past;
  return {
    history: {
      past: trimmedPast,
      future,
      maxSteps: history.maxSteps,
    },
    snapshot: cloneSnapshot(next),
  };
}

export function canUndo<T>(history: DocHistoryState<T>): boolean {
  return history.past.length > 0;
}

export function canRedo<T>(history: DocHistoryState<T>): boolean {
  return history.future.length > 0;
}
