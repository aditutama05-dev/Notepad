export function createNoteListRenderer(options) {
  const {
    allNotes,
    selectVisibleNotes,
    notesList,
    emptyState,
    $,
    selectedIds,
    dateText,
    putNote,
    restoreTrashedNote,
    showToast,
    askConfirm,
    deleteNote,
    renderDeleteBar,
    openEditor,
    getListFilter,
    getSortNewest,
    isDeleteMode,
    setDeleteMode,
    setSelectionAction
  } = options;

  let renderSequence = 0;

  function createTrashActions(note) {
    const actions = document.createElement('div');
    actions.className = 'trash-actions';

    const restore = document.createElement('button');
    restore.textContent = 'Pulihkan';
    restore.addEventListener('click', async event => {
      event.stopPropagation();
      try {
        await putNote(restoreTrashedNote(note));
        await renderList();
        showToast('Catatan dipulihkan');
      } catch (error) {
        console.error('Restore note failed', error);
        showToast('Catatan gagal dipulihkan.');
      }
    });

    const remove = document.createElement('button');
    remove.className = 'permanent';
    remove.textContent = 'Hapus Permanen';
    remove.addEventListener('click', async event => {
      event.stopPropagation();
      if (!await askConfirm('Hapus catatan ini secara permanen? Tindakan ini tidak dapat dibatalkan.')) return;
      try {
        await deleteNote(note.id);
        await renderList();
        showToast('Catatan dihapus permanen');
      } catch (error) {
        console.error('Permanent note deletion failed', error);
        showToast('Catatan gagal dihapus.');
      }
    });

    actions.append(restore, remove);
    return actions;
  }

  function createNoteCard(note, trash) {
    const card = document.createElement('article');
    card.className = 'note-card';
    card.tabIndex = 0;
    card.setAttribute('role', 'button');

    const selecting = isDeleteMode();
    const icon = document.createElement('span');
    icon.className = 'note-icon' + (selecting ? ' select-indicator' : '');
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = selecting
      ? '<span class="select-dot"></span>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3.75h7l4 4v12.5H7z"/><path d="M14 3.75v4h4M10 12h5M10 15.5h5"/></svg>';

    if (selecting && selectedIds.has(note.id)) {
      icon.classList.add('selected');
      icon.querySelector('.select-dot').textContent = '✓';
      card.classList.add('is-selected');
    }

    const content = document.createElement('span');
    content.className = 'note-content';
    const heading = document.createElement('span');
    heading.className = 'note-heading';
    const title = document.createElement('span');
    title.className = 'note-title';
    title.textContent = note.title.trim() || 'Tanpa judul';

    const badges = document.createElement('span');
    badges.className = 'note-badges';
    if (note.pinned) {
      const pin = document.createElement('span');
      pin.className = 'note-pin-mark';
      pin.title = 'Disematkan';
      pin.setAttribute('aria-label', 'Disematkan');
      pin.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m8 3 8 0-1 6 3 3v2H6v-2l3-3-1-6Z"/><path d="M12 14v7"/></svg>';
      badges.append(pin);
    }

    const date = document.createElement('span');
    date.className = 'note-date';
    date.textContent = dateText(note.updatedAt);
    heading.append(title, badges, date);

    const divider = document.createElement('span');
    divider.className = 'note-divider';
    const preview = document.createElement('span');
    preview.className = 'note-preview';
    preview.textContent = (note.body || '').replace(/\s+/g, ' ').trim() || 'Catatan kosong';
    content.append(heading, divider, preview);

    if (trash) content.append(createTrashActions(note));
    card.append(icon, content);

    let timer = null;
    let held = false;
    let startX = 0;
    let startY = 0;
    card.addEventListener('pointerdown', event => {
      if (event.target.closest('button')) return;
      held = false;
      startX = event.clientX;
      startY = event.clientY;
      timer = setTimeout(() => {
        held = true;
        if (!isDeleteMode()) {
          history.pushState({ notepadLayer: 'selection' }, '', location.pathname + location.search);
          setDeleteMode(true);
          setSelectionAction('delete');
          selectedIds.clear();
        }
        selectedIds.add(note.id);
        renderDeleteBar();
        renderList();
        showToast('Catatan dipilih');
      }, 1000);
    });

    const cancelLongPress = () => {
      clearTimeout(timer);
      timer = null;
    };
    card.addEventListener('pointerup', cancelLongPress);
    card.addEventListener('pointerleave', cancelLongPress);
    card.addEventListener('pointercancel', cancelLongPress);
    card.addEventListener('pointermove', event => {
      if (Math.abs(event.clientX - startX) > 10 || Math.abs(event.clientY - startY) > 10) cancelLongPress();
    });
    const activateCard = () => {
      if (held) {
        held = false;
        return;
      }
      if (isDeleteMode()) {
        selectedIds.has(note.id) ? selectedIds.delete(note.id) : selectedIds.add(note.id);
        renderDeleteBar();
        renderList();
      } else if (!trash) {
        openEditor(note.id);
      }
    };
    card.addEventListener('click', activateCard);
    card.addEventListener('keydown', event => {
      if (event.target !== card || (event.key !== 'Enter' && event.key !== ' ')) return;
      event.preventDefault();
      activateCard();
    });

    return card;
  }

  async function renderList() {
    const sequence = ++renderSequence;
    const trash = getListFilter() === 'trash';
    const query = $('searchInput').value;
    const sortNewest = getSortNewest();

    try {
      const storedNotes = await allNotes();
      if (sequence !== renderSequence) return;

      const notes = selectVisibleNotes(storedNotes, { trash, query, sortNewest });
      notesList.replaceChildren();
      emptyState.hidden = !!notes.length;
      $('trashDescription').hidden = !trash;
      $('addButton').hidden = isDeleteMode() || trash;
      emptyState.querySelector('strong').textContent = trash ? 'Keranjang Sampah' : 'Belum ada catatan';
      emptyState.lastChild.textContent = trash
        ? 'Tidak ada catatan yang dihapus.'
        : 'Tekan tombol + untuk mulai menulis.';

      for (const note of notes) notesList.append(createNoteCard(note, trash));
    } catch (error) {
      if (sequence === renderSequence) {
        console.error('Render notes failed', error);
        showToast('Gagal membaca catatan.');
      }
    }
  }

  return renderList;
}
