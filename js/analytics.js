// App Store campaign links and cookieless web analytics (docs/site.md › Analytics). Nothing is stored in the browser.
(() => {
  const { key, api, origin, base } = document.currentScript.dataset;
  const query = new URLSearchParams(location.search), source = query.get('utm_source') ?? '';
  const tags = [...query].filter(([k]) => /^utm_(source|medium|campaign|term|content)$/.test(k));
  const ct = source.replace(/[^\w.-]+/g, '-').slice(0, 40); // Apple's limit for a campaign name

  // The incoming source names the App Store campaign, and links inside the site carry the tags: memory ends with the page.
  if (ct) for (const a of document.querySelectorAll('a[data-store]')) { const to = new URL(a.href); to.searchParams.set('ct', ct); a.href = to; }
  if (tags.length) for (const a of document.querySelectorAll(`a[href^="${base}"]:not([download])`)) {
    const to = new URL(a.href); tags.forEach(([k, v]) => to.searchParams.set(k, v)); a.href = to;
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[data-store]');
    if (a) window.posthog?.capture('app_store_click', { page: location.pathname, utm_source: source || null, ct: new URL(a.href).searchParams.get('ct') }, { send_instantly: true, transport: 'sendBeacon' });
  });

  const no = [navigator.doNotTrack, window.doNotTrack].some((v) => v === '1' || v === 'yes') || navigator.globalPrivacyControl;
  if (no || location.origin !== origin) return;

  // Only what the privacy policy lists leaves the page. Addresses lose their # part (the habit builder keeps a plan there)
  // and every parameter but the campaign tags.
  const keep = new Set(['token', 'distinct_id', '$insert_id', '$time', '$device_id', '$session_id', '$window_id', '$pageview_id', '$lib', '$lib_version', '$process_person_profile', '$geoip_disable', '$cookieless_mode',
    '$current_url', '$host', '$pathname', '$referrer', '$referring_domain', '$browser', '$browser_version', '$os', '$os_version', '$device_type', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'site', 'page', 'ct']);
  const clean = (v) => {
    if (!/^https?:/.test(v)) return v;
    const to = new URL(v); to.hash = '';
    for (const k of [...to.searchParams.keys()]) if (!/^utm_/.test(k)) to.searchParams.delete(k);
    return to.href;
  };
  const before_send = (e) => {
    if (!e || !['$pageview', 'app_store_click'].includes(e.event)) return null;
    delete e.$set; delete e.$set_once;
    for (const k of Object.keys(e.properties)) if (!keep.has(k)) delete e.properties[k];
    for (const k of ['$current_url', '$referrer']) if (e.properties[k]) e.properties[k] = clean(e.properties[k]);
    return e;
  };
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    // PostHog's snippet, with only the methods used here in its stub.
    !function(t,e){var o,n,p,r;e.__SV||(window.posthog && window.posthog.__loaded)||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}p||((p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",p.onerror=function(){p=null},(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r));var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],o="init capture register".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
    window.posthog.init(key, {
      api_host: api, defaults: '2026-08-30', persistence: 'memory', person_profiles: 'never', respect_dnt: true, before_send,
      capture_pageview: true, capture_pageleave: false, autocapture: false, rageclick: false, capture_heatmaps: false, capture_dead_clicks: false,
      capture_performance: false, capture_exceptions: false, disable_session_recording: true, disable_surveys: true,
      advanced_disable_flags: true, disable_external_dependency_loading: true,
      loaded: (p) => p.register({ site: 'ply', $geoip_disable: true }),
    });
  };
  // After the page has loaded and gone quiet, or on the first touch, so a quick tap on the App Store button still counts.
  const idle = () => (window.requestIdleCallback ? requestIdleCallback(start, { timeout: 2000 }) : setTimeout(start, 500));
  if (document.readyState === 'complete') idle(); else addEventListener('load', idle);
  addEventListener('pointerdown', start, { once: true, capture: true });
})();
