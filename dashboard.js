for (const group of document.querySelectorAll('.switch')) {
  const buttons = [...group.querySelectorAll('button')];
  function select(active) {
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button === active));
      const id = button.getAttribute('aria-controls');
      if (id) document.getElementById(id).hidden = button !== active;
    }
    if (active.dataset.count) {
      let count = 0;
      for (const row of document.querySelectorAll('[data-sources]')) {
        row.hidden = active.dataset.count !== '0' && active.dataset.count !== row.dataset.sources;
        if (!row.hidden) count++;
      }
      document.getElementById('total').textContent = count + ' contracts';
    }
  }
  for (const button of buttons) button.addEventListener('click', () => select(button));
  select(buttons.find(button => button.getAttribute('aria-pressed') === 'true'));
  group.hidden = false;
}
function revealReceipts(){
  if (location.hash === '#receipts') document.getElementById('receipts').open = true;
}
window.addEventListener('hashchange', revealReceipts);
revealReceipts();
