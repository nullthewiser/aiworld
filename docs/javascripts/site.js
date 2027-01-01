// Sets the landing page sky from the visitor's local time, and sends the contact form.
const hero = document.querySelector('.hero');
if (hero) {
  const hour = new Date().getHours();
  const dusk = (hour >= 5 && hour < 8) || (hour >= 18 && hour < 21);
  if (dusk) hero.dataset.time = 'dusk';
  else hero.dataset.time = hour >= 8 && hour < 18 ? 'day' : 'night';
}

// Without a configured form service the message becomes a GitHub issue that the visitor reviews and posts.
const form = document.querySelector('form.contact');
if (form && !form.getAttribute('action')) {
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const query = new URLSearchParams({ title: data.get('subject'), body: data.get('message') });
    window.location.assign(`https://github.com/nullthewiser/aiworld/issues/new?${query}`);
  });
}
