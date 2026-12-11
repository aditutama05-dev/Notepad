const MAX_IMPORT_BYTES = 120 * 1024 * 1024;
const MAX_ATTACHMENT_DATA_URL_LENGTH = 140000000;
const MAX_ATTACHMENT_BYTES = 100 * 1024 * 1024;

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"]/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'
  })[character]);
}

async function dataURLToBlob(data) {
  if (typeof data !== 'string' || !/^data:[^,]*,/i.test(data)) throw new Error('Invalid attachment data URL');
  if (data.length > MAX_ATTACHMENT_DATA_URL_LENGTH) throw new Error('Attachment data is too large');
  const separator = data.indexOf(',');
  const metadata = data.slice(5, separator);
  const payload = data.slice(separator + 1);
  const base64 = /;base64/i.test(metadata);
  let bytes;
  if (base64) {
    const estimatedBytes = Math.floor(payload.length * 3 / 4);
    if (estimatedBytes > MAX_ATTACHMENT_BYTES + 2) throw new Error('Attachment is too large');
    const binary = atob(payload);
    bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
  } else {
    const decoded = decodeURIComponent(payload);
    bytes = new TextEncoder().encode(decoded);
  }
  if (bytes.byteLength > MAX_ATTACHMENT_BYTES) throw new Error('Attachment is too large');
  const mime = metadata.split(';')[0] || 'application/octet-stream';
  return new Blob([bytes], { type: mime });
}

async function blobToDataURL(blob) {
  if (blob.size > MAX_ATTACHMENT_BYTES) throw new Error('Attachment is too large to export as JSON');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return 'data:' + (blob.type || 'application/octet-stream') + ';base64,' + btoa(binary);
}

export async function parseImportFile(file, { makeId = () => crypto.randomUUID(), now = Date.now() } = {}) {
  if (!file || typeof file.text !== 'function') throw new TypeError('A readable file is required');
  if (file.size > MAX_IMPORT_BYTES) throw new Error('Import file is too large');
  const extension = String(file.name || '').split('.').pop().toLowerCase();
  if (!['json', 'txt', 'md', 'markdown', 'html', 'htm', 'csv', 'rtf'].includes(extension)) {
    throw new Error('Unsupported note import format');
  }
  const raw = await file.text();
  if (extension === 'json') {
    const data = JSON.parse(raw);
    if (data?.format === 'notepad-complete-backup') throw new Error('Backup files are not note imports');
    const source = Array.isArray(data) ? data : Array.isArray(data?.notes) ? data.notes :
      data && typeof data.title === 'string' && typeof data.body === 'string' ? [data] : null;
    if (!source || source.length > 10000) throw new Error('Invalid note JSON');
    const notes = [];
    for (const item of source) {
      if (!item || typeof item !== 'object' || typeof item.title !== 'string' || typeof item.body !== 'string') {
        throw new Error('Invalid note entry');
      }
      const note = {
        id: makeId(), title: item.title || file.name, body: item.body,
        createdAt: Number(item.createdAt) || now, updatedAt: Number(item.updatedAt) || now
      };
      if (Array.isArray(item.attachments)) {
        note.attachments = [];
        for (const attachment of item.attachments) {
          if (!attachment || typeof attachment.name !== 'string' || typeof attachment.type !== 'string') continue;
          const blob = attachment.blob instanceof Blob ? attachment.blob :
            attachment.blobData ? await dataURLToBlob(attachment.blobData) : null;
          if (blob) note.attachments.push({
            id: makeId(), name: attachment.name, type: attachment.type, blob,
            addedAt: Number(attachment.addedAt) || now
          });
        }
      }
      notes.push(note);
    }
    return notes;
  }
  let title = file.name.replace(/\.(txt|md|markdown|html?|csv|rtf)$/i, '');
  let body = raw;
  if (extension === 'html' || extension === 'htm') {
    if (typeof DOMParser !== 'undefined') {
      const document = new DOMParser().parseFromString(raw, 'text/html');
      title = document.querySelector('title')?.textContent?.trim() || title;
      body = document.body?.innerText || document.body?.textContent || raw;
    } else {
      const titleMatch = raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      title = titleMatch?.[1]?.replace(/<[^>]+>/g, '').trim() || title;
      body = raw.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
        .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
        .replace(/<br\s*\/?\s*>|<\/p\s*>|<\/div\s*>/gi, '\n')
        .replace(/<[^>]+>/g, '').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').trim();
    }
  } else if (extension === 'md' || extension === 'markdown') {
    const heading = raw.match(/^#\s+(.+)$/m);
    if (heading) { title = heading[1].trim(); body = raw.replace(/^#\s+.+(?:\r?\n)?/m, '').trim(); }
  } else if (extension === 'rtf') {
    body = raw.replace(/\\'[0-9a-f]{2}/gi, ' ').replace(/\\par[d]?\b/g, '\n')
      .replace(/\\[a-z]+-?\d* ?/gi, '').replace(/[{}]/g, '').trim();
  }
  return [{ id: makeId(), title, body, createdAt: now, updatedAt: now }];
}

export async function serializeNote(note, format) {
  if (!note || typeof note !== 'object') throw new TypeError('A note is required');
  const title = note.title || 'Tanpa judul';
  const body = note.body || '';
  if (format === 'json') {
    const exported = { ...note };
    if (exported.attachments) exported.attachments = await Promise.all(exported.attachments.map(async item => ({
      ...item, blobData: item.blob ? await blobToDataURL(item.blob) : null, blob: undefined
    })));
    return { data: JSON.stringify(exported, null, 2), mime: 'application/json', extension: 'json' };
  }
  if (format === 'html') {
    const data = '<!doctype html><meta charset="utf-8"><title>' + escapeHtml(title) +
      '</title><h1>' + escapeHtml(title) + '</h1><pre style="white-space:pre-wrap">' +
      escapeHtml(body) + '</pre>';
    return { data, mime: 'text/html', extension: 'html' };
  }
  if (format === 'md') return { data: '# ' + title + '\n\n' + body, mime: 'text/markdown', extension: 'md' };
  if (format === 'txt') return { data: title + '\n\n' + body, mime: 'text/plain', extension: 'txt' };
  throw new Error('Unsupported export format');
}
