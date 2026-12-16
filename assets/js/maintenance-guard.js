(function () {
  // Include this script in the <head> of every application page except maintenance.html.
  const API_URL = 'https://waf.pnppro8.workers.dev/';
  const cachedStatus = typeof window.readCachedSystemStatus === 'function' ? window.readCachedSystemStatus() : null;
  if (cachedStatus) window.SYSTEM_STATUS = cachedStatus;
  const root = document.documentElement;
  root.classList.add('maintenance-check-pending');

  const style = document.createElement('style');
  style.textContent = [
    'html.maintenance-check-pending body{visibility:hidden!important}',
    '.maintenance-check-overlay{position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;overflow:hidden;color:#fff;background:transparent}',
    '.maintenance-check-panel{position:absolute;top:0;bottom:0;width:50.1%;background:#eaf4ff;transition:transform .9s cubic-bezier(.76,0,.24,1),background-color .9s ease}',
    '.maintenance-check-panel-left{left:0}',
    '.maintenance-check-panel-right{right:0}',
    '.maintenance-check-content{position:relative;z-index:1;display:grid;justify-items:center;gap:15px;transition:opacity .3s ease,transform .45s ease}',
    '.maintenance-check-content .cf-turnstile{position:relative!important;left:auto!important;top:auto!important;right:auto!important;bottom:auto!important;transform:none!important;justify-self:center;z-index:auto!important}',
    '.maintenance-check-content .cf-turnstile[hidden]{display:none!important}',
    '.maintenance-check-spinner{width:52px;height:52px;border:4px solid #c8ddf5;border-top-color:#1264e8;border-right-color:#1264e8;border-radius:50%;animation:maintenance-check-spin .8s linear infinite}',
    '.maintenance-check-caption{margin:0;color:#234363;font:700 11px/1.4 "Segoe UI",Arial,sans-serif;letter-spacing:1.1px;text-transform:uppercase}',
    '.maintenance-check-overlay.is-opening .maintenance-check-panel{background-color:rgba(234,244,255,.66)}',
    '.maintenance-check-overlay.is-opening .maintenance-check-panel-left{transform:translateX(-101%)}',
    '.maintenance-check-overlay.is-opening .maintenance-check-panel-right{transform:translateX(101%)}',
    '.maintenance-check-overlay.is-opening .maintenance-check-content{opacity:0;transform:scale(.92)}',
    '@keyframes maintenance-check-spin{to{transform:rotate(360deg)}}',
    '@media(prefers-reduced-motion:reduce){.maintenance-check-panel,.maintenance-check-content{transition-duration:.01ms!important}.maintenance-check-spinner{animation-duration:.01ms!important}}',
  ].join('');
  document.head.appendChild(style);

  const overlay = document.createElement('div');
  overlay.className = 'maintenance-check-overlay';
  overlay.setAttribute('role', 'status');
  overlay.setAttribute('aria-live', 'polite');
  overlay.setAttribute('aria-label', 'Cloudflare verification required');
  const leftPanel = document.createElement('div');
  leftPanel.className = 'maintenance-check-panel maintenance-check-panel-left';
  leftPanel.setAttribute('aria-hidden', 'true');
  const rightPanel = document.createElement('div');
  rightPanel.className = 'maintenance-check-panel maintenance-check-panel-right';
  rightPanel.setAttribute('aria-hidden', 'true');
  const content = document.createElement('div');
  content.className = 'maintenance-check-content';
  const spinner = document.createElement('span');
  spinner.className = 'maintenance-check-spinner';
  const caption = document.createElement('p');
  caption.className = 'maintenance-check-caption';
  caption.textContent = 'Checking service availability';
  content.append(spinner, caption);
  const turnstileWidget = document.createElement('div');
  turnstileWidget.className = 'cf-turnstile';
  turnstileWidget.setAttribute('data-sitekey', '0x4AAAAAAGvB1Anxe3fBcuCq');
  turnstileWidget.setAttribute('data-action', 'crms_session');
  turnstileWidget.setAttribute('data-callback', 'maintenanceCheckTurnstileSuccess');
  turnstileWidget.setAttribute('data-error-callback', 'maintenanceCheckTurnstileFailure');
  spinner.hidden = true;
  caption.hidden = true;
  content.appendChild(turnstileWidget);

  let resolveTurnstile;
  const turnstilePromise = new Promise(function (resolve) { resolveTurnstile = resolve; });
  window.maintenanceCheckTurnstileSuccess = function (token) {
    const verifiedToken = token || '';
    resolveTurnstile(verifiedToken);
    // Let pages that use the shared Turnstile promise reuse this verification.
    if (verifiedToken && typeof window.submit404Report === 'function') {
      window.submit404Report(verifiedToken);
    }
    document.querySelectorAll('.cf-turnstile').forEach(function (widget) {
      if (widget !== turnstileWidget) widget.hidden = true;
    });
  };
  window.maintenanceCheckTurnstileFailure = function () { resolveTurnstile(''); };
  overlay.append(leftPanel, rightPanel, content);
  root.appendChild(overlay);

  async function revealCheckedPage() {
    root.classList.remove('maintenance-check-pending');
    overlay.classList.add('is-opening');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    await new Promise(function (resolve) { window.setTimeout(resolve, reducedMotion ? 20 : 950); });
    overlay.remove();
  }

  window.MAINTENANCE_CHECK_PROMISE = (async function () {
    try {
      const turnstileToken = await Promise.race([
        turnstilePromise,
        new Promise(function (_, reject) {
          window.setTimeout(function () { reject(new Error('Turnstile verification timed out.')); }, 120000);
        }),
      ]);
      if (!turnstileToken) throw new Error('Turnstile verification failed.');

      overlay.setAttribute('aria-label', 'Checking service availability');
      turnstileWidget.hidden = true;
      spinner.hidden = false;
      caption.hidden = false;

      let result;
      if (cachedStatus) {
        await new Promise(function (resolve) { window.setTimeout(resolve, 300); });
        result = { success: true, server: { settings: cachedStatus.settings } };
      } else {
        const controller = new AbortController();
        const timeout = window.setTimeout(function () { controller.abort(); }, 8000);
        try {
          const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({
              action: btoa('systemStatus'),
              turnstile: btoa(turnstileToken),
            }),
            redirect: 'follow',
            signal: controller.signal,
          });
          if (!response.ok) throw new Error('System status request failed.');
          result = await response.json();
        } finally {
          window.clearTimeout(timeout);
        }
      }

      const settings = result && result.server && result.server.settings;
      if (!result || result.success !== true || !settings || typeof settings.Maintenance_mode !== 'string' || typeof settings.Allow_registration !== 'string') throw new Error('System status could not be verified.');
      if (!cachedStatus && typeof window.writeCachedSystemStatus === 'function') window.writeCachedSystemStatus(result);
      if (String(settings.Maintenance_mode).toLowerCase() === 'true') {
        try { sessionStorage.setItem('maintenance_message', String(settings.Maintenance_message || '')); } catch (error) { /* Storage may be unavailable. */ }
        window.location.replace('maintenance.html');
        return false;
      }
      if (String(settings.Maintenance_mode).toLowerCase() !== 'false') throw new Error('System status could not be verified.');
      await revealCheckedPage();
      return true;
    } catch (error) {
      console.warn('Could not check maintenance mode:', error);
      window.location.replace('maintenance.html');
      return false;
    }
  })();
})();
