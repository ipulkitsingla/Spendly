export const shortcutItems = [
  { name: 'Add expense', path: '/?action=expense' },
  { name: 'Add income', path: '/?action=income' },
  { name: 'Transfer money', path: '/?action=transfer' },
  { name: 'View accounts', path: '/accounts' },
];
export function safeReturn(value) {
  if (typeof value !== 'string') return '/';
  return [
    '/',
    '/calendar',
    '/accounts',
    '/stats',
    '/pending',
    '/search',
    '/profile',
    ...shortcutItems.map((s) => s.path),
  ].includes(value)
    ? value
    : '/';
}
let installPrompt = null;
export function captureInstallPrompt(event) {
  event.preventDefault();
  installPrompt = event;
  window.dispatchEvent(new Event('spendly-install-ready'));
}
export function getInstallPrompt() {
  return installPrompt;
}
export function clearInstallPrompt() {
  installPrompt = null;
}
