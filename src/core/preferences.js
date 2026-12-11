export function createPreferenceStore(getStorage = () => globalThis.localStorage) {
  return {
    get(key) {
      try {
        const storage = getStorage();
        return storage ? storage.getItem(String(key)) : null;
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        const storage = getStorage();
        if (!storage) return false;
        storage.setItem(String(key), String(value));
        return true;
      } catch {
        return false;
      }
    }
  };
}
