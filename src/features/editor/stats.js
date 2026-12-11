export function calculateWritingStats(value) {
  const text = String(value ?? '');
  const trimmed = text.trim();
  return {
    words: trimmed ? trimmed.split(/\s+/).length : 0,
    characters: text.length,
    paragraphs: trimmed ? text.split(/\n+/).filter(part => part.trim()).length : 0
  };
}

export function formatWritingStats(value) {
  const { words, characters, paragraphs } = calculateWritingStats(value);
  return words + ' kata · ' + characters + ' karakter · ' + paragraphs + ' paragraf';
}
