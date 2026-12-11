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

  function save() {
    const id = getCurrentId();
    if (!id) return Promise.resolve(true);
    const { title, body } = getValues();
    const task = queue.catch(() => {}).then(async () => {
      if (isDeleting(id)) return true;
      const old = await getNote(id);
      if (!old || isDeleting(id)) return true;
      if (old.title !== title || old.body !== body) {
        const history = [...(old.history || [])];
        if (!history.length ||
            history[history.length - 1].body !== old.body ||
            history[history.length - 1].title !== old.title) {
          history.push({ title: old.title, body: old.body, at: Date.now() });
        }
        while (history.length > 30) history.shift();
        if (!isDeleting(id)) {
          await putNote({ ...old, title, body, history, updatedAt: Date.now() });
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

  function schedule() {
    if (!getCurrentId()) return;
    onStatus('Menyimpan…');
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      save();
    }, delay);
  }

  function flush() {
    clearTimeout(timer);
    timer = null;
    return save();
  }

  function cancelScheduled() {
    clearTimeout(timer);
    timer = null;
  }

  function whenIdle() {
    return queue.catch(() => {});
  }

  return { schedule, save, flush, cancelScheduled, whenIdle };
}
