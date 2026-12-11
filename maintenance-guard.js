(function () {
  // Include this script in the <head> of every application page except maintenance.html.
  const API_URL = 'https://script.google.com/macros/s/AKfycbx1hrl_2lj7VcbcUJ5w42u9xmp8KArTs7_p0BO65AJ39tZSYAKvD0raufinfWChZUoi/exec';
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
    '.maintenance-check-content .cf-turnstile{position:relative!important;right:auto!important;bottom:auto!important;z-index:auto!important}',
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
  overlay.setAttribute('aria-label', window.TURNSTILE_IN_MAINTENANCE_OVERLAY ? 'Cloudflare verification required' : 'Checking service availability');
  const leftPanel = document.createElement('div');
  leftPanel.className = 'maintenance-check-panel maintenance-check-panel-left';
  leftPanel.setAttribute('aria-hidden', 'true');
  const rightPanel = document.createElement('div');
  rightPanel.className = 'maintenance-check-panel maintenance-check-panel-right';
  rightPanel.setAttribute('aria-hidden', 'true');
  const content = document.createElement('div');
  content.className = 'maintenance-check-content';
  if (!window.TURNSTILE_IN_MAINTENANCE_OVERLAY) content.setAttribute('aria-hidden', 'true');
  const spinner = document.createElement('span');
  spinner.className = 'maintenance-check-spinner';
  const caption = document.createElement('p');
  caption.className = 'maintenance-check-caption';
  caption.textContent = 'Checking service availability';
  content.append(spinner, caption);
  let turnstileWidget = null;
  if (window.TURNSTILE_IN_MAINTENANCE_OVERLAY) {
    turnstileWidget = document.createElement('div');
    turnstileWidget.className = 'cf-turnstile';
    turnstileWidget.setAttribute('data-sitekey', '0x4AAAAAAGqMtFgLmd8gqQtM');
    turnstileWidget.setAttribute('data-action', 'drms_session');
    turnstileWidget.setAttribute('data-callback', 'submit404Report');
    spinner.hidden = true;
    caption.hidden = true;
    content.appendChild(turnstileWidget);
  }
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
    if (turnstileWidget) {
      if (!window.TURNSTILE_VERIFICATION) return false;
      await window.TURNSTILE_VERIFICATION;
      if (typeof window.hideTurnstileWidget === 'function') window.hideTurnstileWidget();
      overlay.setAttribute('aria-label', 'Checking service availability');
      spinner.hidden = false;
      caption.hidden = false;
    }
    const controller = new AbortController();
    const timeout = window.setTimeout(function () { controller.abort(); }, 8000);
    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: btoa('maintenanceStatus') }),
        redirect: 'follow',
        signal: controller.signal,
      });
      if (!response.ok) throw new Error('Maintenance status request failed.');
      const result = await response.json();
      if (result && result.success === true && result.maintenanceMode === true) {
        try { sessionStorage.setItem('maintenance_message', String(result.maintenanceMessage || '')); } catch (error) { /* Storage may be unavailable. */ }
        window.location.replace('maintenance.html');
        return false;
      }
      if (!result || result.success !== true || result.maintenanceMode !== false) throw new Error('Maintenance status could not be verified.');
      await revealCheckedPage();
      return true;
    } catch (error) {
      console.warn('Could not check maintenance mode:', error);
      window.location.replace('maintenance.html');
      return false;
    } finally {
      window.clearTimeout(timeout);
    }
  })();
})();
