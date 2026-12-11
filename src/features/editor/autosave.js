export function createAutosaveController({
  getCurrentId,
  getValues,
  getNote,
  putNote,
  isDeleting = () => false,
  onStatus = () => {},
  onError = () => {},
  delay = 250
}) {
  let queue = Promise.resolve();
  let timer = null;
  let pending = null;

  function persist(snapshot) {
    const { id, values } = snapshot || {};
    if (!id) return Promise.resolve(true);
    const task = queue.catch(() => {}).then(async () => {
      if (isDeleting(id)) return true;
      const old = await getNote(id);
      if (!old || isDeleting(id)) return true;
      if (old.title !== values.title || old.body !== values.body) {
        const history = [...(old.history || [])];
        if (!history.length ||
            history[history.length - 1].body !== old.body ||
            history[history.length - 1].title !== old.title) {
          history.push({ title: old.title, body: old.body, at: Date.now() });
        }
        while (history.length > 30) history.shift();
        if (!isDeleting(id)) {
          await putNote({ ...old, title: values.title, body: values.body, history, updatedAt: Date.now() });
        }
      }
      if (getCurrentId() === id) onStatus('Tersimpan');
      return true;
    }).catch(error => {
      if (getCurrentId() === id) onStatus('Gagal menyimpan');
      onError(error);
      return false;
    });
    queue = task;
    return task;
  }

  function snapshotCurrent() {
    const id = getCurrentId();
    return id ? { id, values: { ...getValues() } } : null;
  }

  function save() {
    return persist(snapshotCurrent());
  }

  function schedule() {
    const snapshot = snapshotCurrent();
    if (!snapshot) return;
    pending = snapshot;
    onStatus('Menyimpan…');
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      const scheduled = pending;
      pending = null;
      persist(scheduled);
    }, delay);
  }

  function flush() {
    clearTimeout(timer);
    timer = null;
    const snapshot = pending || snapshotCurrent();
    pending = null;
    return persist(snapshot);
  }

  function cancelScheduled() {
    clearTimeout(timer);
    timer = null;
    pending = null;
  }

  function whenIdle() {
    return queue.catch(() => {});
  }

  return { schedule, save, flush, cancelScheduled, whenIdle };
}
