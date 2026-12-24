// Orders are open now. The end is exclusive, including all of 31 January (Asia/Bangkok, UTC+7).
(() => {
  const end = Date.parse('2027-02-01T00:00:00+07:00');
  let timer;

  function updatePeriod() {
    clearTimeout(timer);
    const now = Date.now();
    document.documentElement.dataset.uniformPeriod = now < end ? 'open' : 'closed';

    // A full month exceeds the maximum delay supported by setTimeout.
    if (now < end) timer = setTimeout(updatePeriod, Math.min(end - now, 86400000));
  }

  updatePeriod();
  window.addEventListener('pageshow', updatePeriod);
  document.addEventListener('visibilitychange', updatePeriod);
})();
