'use strict';
// Player counting with GoatCounter (no cookies). Empty code = counting is off, the game works the same.
// What is counted: visits (automatic), first sale, depth milestones, upgrades, waitlist clicks,
// and returns: "return-d1" when a player comes back on the next calendar day, "-d2", "-d3", "-d7"...
const GC_CODE = 'deepclaim';                    // GoatCounter site code, e.g. 'deepclaim' for deepclaim.goatcounter.com
const DEPTH_MARKS = [10, 25, 50, 100, 150, 200];
const RETURN_DAYS = [1, 2, 3, 7, 14, 30];
const META_KEY = 'deepclaim.meta.v1';

const GC = (() => {
  const queue = [];
  function send(path, title) {
    if (!GC_CODE) return;
    if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) path = 'app-' + path;
    if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path, title: title || path, event: true });
    else queue.push([path, title]);
  }
  if (GC_CODE) {
    // inside the Android app (Capacitor) the page runs on "localhost": count it anyway, under paths starting with "app/"
    const app = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
    window.goatcounter = app ? { no_onload: false, allow_local: true, path: p => 'app' + p } : { no_onload: false };
    const s = document.createElement('script');
    s.async = true; s.src = 'https://gc.zgo.at/count.js';
    s.dataset.goatcounter = 'https://' + GC_CODE + '.goatcounter.com/count';
    s.onload = () => { while (queue.length) send(...queue.shift()); };
    document.head.appendChild(s);
  }
  return { send };
})();

(function trackPlayer() {
  let meta;
  try { meta = JSON.parse(localStorage.getItem(META_KEY) || 'null'); } catch (e) { meta = null; }
  const today = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);   // local calendar day
  if (!meta) { meta = { first: today, days: {}, sold: false, depth: 0 }; GC.send('new-player'); }
  const n = today - meta.first;
  if (n > 0 && !meta.days[n]) {
    meta.days[n] = 1;
    GC.send('return-any');
    if (RETURN_DAYS.includes(n)) GC.send('return-d' + n);
  }
  const store = () => { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) {} };
  store();
  const adSeen = {};   // ad offers are counted once per session per placement
  onEvent((name, d) => {
    if (name === 'ad-offer' && !adSeen[d.placement]) { adSeen[d.placement] = 1; GC.send('ad-offer-' + d.placement); }
    if (name === 'ad-tap') GC.send('ad-tap-' + d.placement);
    if (name === 'ad-done') GC.send('ad-done-' + d.placement);
    if (name === 'sell' && !meta.sold) { meta.sold = true; GC.send('first-sale'); store(); }
    if (name === 'upgrade') GC.send('upgrade-' + d.k + '-' + d.lv);
    if (name === 'record') for (const m of DEPTH_MARKS) if (d.depth >= m && meta.depth < m) { meta.depth = m; GC.send('depth-' + m); store(); }
    if (name === 'fast-climb' && !adSeen._ff) { adSeen._ff = 1; GC.send('fast-climb'); }   // once per session: do players use it
    if (name === 'waitlist') GC.send('waitlist-click');
    if (name === 'contract') GC.send('contract-' + d.kind);
    if (name === 'daily') GC.send('daily-streak-' + d.streak);
  });
})();

// First-minute funnel (6.12.2026): where do new players drop before the first sale?
// Counts each step once per player (stored in the same meta record). It only reads the game state, it changes no gameplay.
(function trackFunnel() {
  const KEY = 'deepclaim.funnel.v1';
  let done; try { done = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { done = {}; }
  const mark = name => { if (done[name]) return; done[name] = 1; GC.send('f-' + name); try { localStorage.setItem(KEY, JSON.stringify(done)); } catch (e) {} };
  const t0 = Date.now();
  window.addEventListener('pointerdown', () => mark('1-touch'), { once: true, capture: true });
  setInterval(() => {
    try {
      if (typeof G === 'undefined' || !G) return;
      const secs = (Date.now() - t0) / 1000;
      if (G.dug >= 1) mark('2-dig1');
      if (G.dug >= 5) mark('3-dig5');
      if (G.cargo && G.cargo.length >= 1) mark('4-first-ore');
      if (G.cargo && G.cargo.length >= 4) mark('5-cargo4');
      if (G.cargo && G.cargo.length >= 8) mark('6-cargo-full');
      if (G.sold) mark('8-sold');
      if (secs >= 60) mark('9-alive-60s');
      if (secs >= 180) mark('9-alive-180s');
    } catch (e) { /* never break the game */ }
  }, 700);
  onEvent(name => { if (name === 'surface' && typeof G !== 'undefined' && G.dug > 0) mark('7-back-up'); });
})();
