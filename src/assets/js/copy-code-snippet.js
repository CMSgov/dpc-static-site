// Copy buttons for Shiki code blocks
document.addEventListener('DOMContentLoaded', function () {
  document.querySelectorAll('[data-shiki-highlighter] [data-copy-btn]').forEach(function (button) {
    button.setAttribute('aria-label', 'Copy code to clipboard');
    button.setAttribute('data-tealium', 'copy_button');
  });
});

document.addEventListener('click', function (event) {
  const button = event.target.closest('[data-copy-btn]');
  if (!button) return;

  const code = button.closest('[data-shiki-highlighter]')?.querySelector('pre code');
  if (!code) return;

  navigator.clipboard.writeText(code.innerText).then(function () {
    button.setAttribute('data-copied', 'true');
    button.setAttribute('aria-label', 'Copied');
    clearTimeout(button._copiedTimer);
    button._copiedTimer = setTimeout(function () {
      button.removeAttribute('data-copied');
      button.setAttribute('aria-label', 'Copy code to clipboard');
    }, 2000);
  });
});
