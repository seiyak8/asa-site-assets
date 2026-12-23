// Asia/Bangkok (UTC+7). The end is exclusive, including all of 31 January.
(() => {
  const start = Date.parse('2027-01-01T00:00:00+07:00');
  const end = Date.parse('2027-02-01T00:00:00+07:00');
  let timer;

  function updatePeriod() {
    clearTimeout(timer);
    const now = Date.now();
    document.documentElement.dataset.uniformPeriod =
      now < start ? 'before' : now < end ? 'open' : 'closed';

    if (now < end) {
      const next = now < start ? start : end;
      // A full month exceeds the maximum delay supported by setTimeout.
      timer = setTimeout(updatePeriod, Math.min(next - now, 86400000));
    }
  }

  updatePeriod();
  window.addEventListener('pageshow', updatePeriod);
  document.addEventListener('visibilitychange', updatePeriod);
})();
