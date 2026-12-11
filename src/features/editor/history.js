export function createEditorHistory(limit = 100) {
  const maxEntries = Math.max(1, Number(limit) || 100);
  let undoEntries = [];
  let redoEntries = [];
  let currentSnapshot = JSON.stringify(['', '']);

  const snapshot = (title, body) => JSON.stringify([String(title ?? ''), String(body ?? '')]);

  return {
    reset(title = '', body = '') {
      undoEntries = [];
      redoEntries = [];
      currentSnapshot = snapshot(title, body);
    },
    capture(title, body) {
      const next = snapshot(title, body);
      if (next === currentSnapshot) return false;
      undoEntries.push(currentSnapshot);
      if (undoEntries.length > maxEntries) undoEntries.shift();
      redoEntries = [];
      currentSnapshot = next;
      return true;
    },
    undo(title, body) {
      const next = snapshot(title, body);
      if (next !== currentSnapshot) {
        undoEntries.push(currentSnapshot);
        if (undoEntries.length > maxEntries) undoEntries.shift();
        currentSnapshot = next;
      }
      if (!undoEntries.length) return null;
      redoEntries.push(currentSnapshot);
      currentSnapshot = undoEntries.pop();
      return currentSnapshot;
    },
    redo(title, body) {
      if (!redoEntries.length) return null;
      const current = snapshot(title, body);
      undoEntries.push(current);
      if (undoEntries.length > maxEntries) undoEntries.shift();
      currentSnapshot = redoEntries.pop();
      return currentSnapshot;
    },
    setCurrentSnapshot(value) {
      const pair = JSON.parse(value);
      if (!Array.isArray(pair) || pair.length !== 2) throw new TypeError('Invalid editor snapshot');
      currentSnapshot = snapshot(pair[0], pair[1]);
    },
    getState() {
      return { undoCount: undoEntries.length, redoCount: redoEntries.length };
    }
  };
}
