const params = new URLSearchParams(window.location.search);
const titleEl = document.getElementById('notice-title');
const detailEl = document.getElementById('notice-detail');
const closeBtn = document.getElementById('btn-close');

const title = params.get('title');
const detail = params.get('detail');

if (titleEl && title) {
  titleEl.textContent = title;
}
if (detailEl && detail) {
  detailEl.textContent = detail;
}

closeBtn?.addEventListener('click', () => {
  window.close();
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    window.close();
  }
});
