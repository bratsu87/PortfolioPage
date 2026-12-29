/* Try the standard Cloudflare script first. The read-only fallback
   requires the portfolio Origin and the home connection, with no credentials. */
(() => {
  if (location.origin !== 'https://brandontsueda.com' || window.__cfBeacon ||
      navigator.globalPrivacyControl || navigator.doNotTrack === '1' ||
      window.doNotTrack === '1' || window.top !== window.self) return;

  const token = 'dcf90111c0e843958d2950df8522c101';
  function load(home) {
    if (window.__cfBeacon) return;
    const script = document.createElement('script');
    script.type = 'module';
    script.crossOrigin = 'anonymous';
    script.referrerPolicy = 'no-referrer';
    script.dataset.cfBeacon = JSON.stringify({token, send: {to: '/cdn-cgi/rum'}});
    if (home) {
      script.src = 'https://www.bratsusecureops.com/lab/api/portfolio-beacon.js';
      script.integrity = 'sha384-DSBfgE0somecFTMgit0M4sNXN8O0JQ/LGM3DGGPVvgXIPZvW+H1zSYjc6O83LLBv';
    } else {
      script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
      script.onerror = () => {
        script.remove();
        load(true);
      };
    }
    document.head.append(script);
  }
  load(false);
})();
