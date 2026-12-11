export function resetViewportZoom() {
  const meta = document.querySelector('meta[name="viewport"]');
  if (!meta) return;
  meta.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    meta.setAttribute('content', 'width=device-width, initial-scale=1');
  }));
}
