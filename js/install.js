// "Install" button. Android and desktop offer a real prompt; iPhone needs manual steps.
(() => {
  const button = document.getElementById('installBtn');
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let prompt = null;
  if (installed) return;
  if (ios) button.hidden = false;
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    prompt = e;
    button.hidden = false;
  });
  addEventListener('appinstalled', () => { button.hidden = true; toast('Installed. Find it on your home screen.'); });
  button.addEventListener('click', async () => {
    if (prompt) {
      prompt.prompt();
      await prompt.userChoice;
      prompt = null;
      button.hidden = true;
      return;
    }
    modal(h('h2', {}, 'Add to your home screen'),
      h('p', {}, '1. Tap the Share button in your browser (the square with an arrow).'),
      h('p', {}, '2. Choose "Add to Home Screen".'),
      h('p', {}, '3. Tap "Add".'),
      h('p', { className: 'soft' }, 'The installed app keeps its own storage, so sign in or add your things after installing.'));
  });
})();
