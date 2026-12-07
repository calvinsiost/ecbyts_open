// AGPL-3.0-only - Clean-room implementation for ecbyts-zero.
// The watch link remains usable without JavaScript. Load the external player only on request.
(() => {
  const start = document.querySelector('[data-start-ai-lesson]');
  const screen = document.getElementById('ai-lesson-screen');
  const player = screen?.querySelector('iframe[data-source]');
  if (start && screen && player) {
    start.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      if (!player.hasAttribute('src')) player.src = player.dataset.source;
      screen.hidden = false;
      player.focus();
      player.scrollIntoView({ block: 'nearest' });
    });
  }
})();
