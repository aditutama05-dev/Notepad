export function createNoteDownloader({
  getNote,
  serializeNote,
  askText,
  showToast,
  documentRef = globalThis.document,
  urlApi = globalThis.URL,
  pause = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds)),
  schedule = (callback, milliseconds) => setTimeout(callback, milliseconds)
}) {
  function safeFilename(value) {
    const cleaned = String(value || 'catatan')
      .replace(/[\\/:*?"<>|]/g, '_')
      .replace(/[\x00-\x1f]/g, '_')
      .replace(/[. ]+$/g, '')
      .trim();
    return cleaned || 'catatan';
  }

  async function downloadNotes(ids) {
    const choice = ((await askText('Unduh Catatan', 'Pilih format: TXT, MD, HTML, atau JSON', 'TXT')) || '')
      .trim().toLowerCase();
    if (!['txt', 'md', 'html', 'json'].includes(choice)) {
      if (choice) showToast('Format tidak tersedia');
      return false;
    }

    let downloaded = 0;
    try {
      for (const id of ids) {
        const note = await getNote(id);
        if (!note) continue;
        const exported = await serializeNote(note, choice);
        const url = urlApi.createObjectURL(new Blob([exported.data], { type: exported.mime }));
        const anchor = documentRef.createElement('a');
        anchor.href = url;
        anchor.download = safeFilename(note.title) + '.' + exported.extension;
        documentRef.body.append(anchor);
        try {
          anchor.click();
        } finally {
          anchor.remove();
          schedule(() => urlApi.revokeObjectURL(url), 1500);
        }
        downloaded++;
        if (downloaded < ids.length) await pause(250);
      }
      showToast(downloaded + ' catatan diunduh');
      return downloaded > 0;
    } catch (error) {
      console.error('Note export failed', error);
      showToast('Unduh catatan gagal.');
      return false;
    }
  }

  return { downloadNotes };
}
