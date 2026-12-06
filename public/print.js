// Reveals the "Print CV" buttons and wires them to the browser's print dialog.
// Kept as a tiny external file so the strict CSP (script-src 'self') still holds;
// without JavaScript the buttons simply stay hidden and Ctrl+P works the same.
for (const button of document.querySelectorAll('[data-print]')) {
  button.hidden = false
  button.addEventListener('click', () => window.print())
}
