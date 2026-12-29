/* Direct delivery stays independent of the lab. The fallback accepts only
   portfolio-approved versions and keeps a pinned baseline for outages. */
(() => {
  if (location.origin !== 'https://brandontsueda.com' || window.__cfBeacon ||
      navigator.globalPrivacyControl || navigator.doNotTrack === '1' ||
      window.doNotTrack === '1' || window.top !== window.self) return;

  const token = 'dcf90111c0e843958d2950df8522c101';
  const asset = 'https://www.bratsusecureops.com/lab/api/portfolio-beacon.js';
  const baseline = '0d205f804d2ca2679c1533208add0ce2c35737c3b4250fcb18cdc31863d5be05c83d9bd6f87d734988dce8ef372cb06f';
  const valid = hash => typeof hash === 'string' && /^[a-f0-9]{96}$/.test(hash);

  function load(url, hash) {
    return new Promise(resolve => {
      if (window.__cfBeacon) return resolve(true);
      const script = document.createElement('script');
      script.type = 'module';
      script.crossOrigin = 'anonymous';
      script.referrerPolicy = 'no-referrer';
      script.dataset.cfBeacon = JSON.stringify({token, send: {to: '/cdn-cgi/rum'}});
      if (hash) {
        const bytes = hash.match(/../g).map(pair => parseInt(pair, 16));
        script.integrity = 'sha384-' + btoa(String.fromCharCode(...bytes));
      }
      script.src = url;
      script.onload = () => resolve(true);
      script.onerror = () => { script.remove(); resolve(false); };
      document.head.append(script);
    });
  }

  async function approvedVersions() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    try {
      const response = await fetch('/beacon-releases.json', {
        credentials: 'omit', cache: 'no-cache', redirect: 'error', signal: controller.signal
      });
      if (!response.ok) return [baseline];
      const {approved, blocked} = await response.json();
      if (!Array.isArray(approved) || !Array.isArray(blocked)) return [baseline];
      return [...new Set([...approved.slice(0, 3), baseline])]
        .filter(hash => valid(hash) && !blocked.includes(hash));
    } catch {
      return [baseline];
    } finally {
      clearTimeout(timer);
    }
  }

  async function start() {
    if (await load('https://static.cloudflareinsights.com/beacon.min.js')) return;
    for (const hash of await approvedVersions()) {
      if (await load(hash === baseline ? asset : asset + '?v=' + hash, hash)) break;
    }
  }
  start();
})();
