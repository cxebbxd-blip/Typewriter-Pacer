// MV3 extension worker. Only the lesson tab handles characters and key events.
(() => {
  'use strict';
  const sites = new Set(['https://edu.typewriter.at', 'https://at4.typewriter.at']);
  const sessions = new Set();
  let active = null;
  let ticket = null;
  const handoffMs = 25_000;
  const phases = new Set(['lesson', 'results', 'listing']);
  const blocked = /log[\s_-]?(?:in|out)|sign[\s_-]?(?:in|out|up)|register|passwor|pwrecover|anmeld|abmeld|test|exam|pr(?:ü|ue)fung|assessment|delete|payment|checkout/i;

  function badge(text) {
    chrome.action.setBadgeText({text}).catch(() => {});
  }

  // Only same-site Typewriter links can cross a navigation. Compare URLs after
  // decoding and sorting the search parameters. Fragments aren't sent to the site.
  function link(raw, origin) {
    if (typeof raw !== 'string' || !raw || raw.length > 4096) return null;
    try {
      const url = new URL(raw);
      if (url.protocol !== 'https:' || !sites.has(url.origin) || url.username || url.password ||
          (origin !== undefined && origin !== url.origin)) return null;
      if (blocked.test(decodeURIComponent(url.pathname))) return null;
      for (const [key, value] of url.searchParams) {
        if (blocked.test(key) || blocked.test(value)) return null;
      }
      url.hash = '';
      url.searchParams.sort();
      return url;
    } catch {
      return null;
    }
  }

  function source(sender) {
    const id = sender?.tab?.id;
    if (sender?.frameId !== 0 || !Number.isSafeInteger(id) || id < 0 || id > 2147483647) return null;
    return link(sender.url, sender.origin);
  }

  function clearTicket() {
    if (ticket) clearTimeout(ticket.timer);
    ticket = null;
  }

  function prepare(run, msg) {
    clearTicket();
    const {phase, previous, visited, nextUrl = '', target} = msg;
    const origin = run.origin;
    const destination = target === '' ? '' : link(target, origin)?.href;
    // The pagination marker in next.js is state, never a navigation target.
    const validVisit = value => value === 'after-last-row' || !!link(value, origin);
    if (destination === undefined || !phases.has(phase) || !link(previous, origin) ||
        (nextUrl !== '' && !link(nextUrl, origin)) || !Array.isArray(visited) ||
        visited.length > 300 || !visited.every(validVisit)) return false;
    const {tab, documentId} = run.port.sender;
    // A navigation closes the old port. Keep only the short-lived route data.
    ticket = {
      tabId:tab.id, documentId, origin, destination, expires:performance.now() + handoffMs,
      data:{phase, previous, visited:[...visited], nextUrl},
      timer:setTimeout(clearTicket, handoffMs)
    };
    return true;
  }

  function claim(sender) {
    if (!ticket || sender?.frameId !== 0 || sender.tab?.id !== ticket.tabId) return null;
    if (ticket.documentId && (!sender.documentId || sender.documentId === ticket.documentId)) return null;
    // The first new document in that tab consumes the handoff, even on a redirect.
    const next = ticket;
    clearTicket();
    const page = source(sender);
    if (performance.now() >= next.expires || !page || page.origin !== next.origin ||
        (next.destination && page.href !== next.destination)) return null;
    return next.data;
  }

  function close(run, reason, disconnected = false) {
    if (!sessions.delete(run)) return;
    clearTimeout(run.timer);
    if (active === run) {
      active = null;
      if (reason) clearTicket();
      badge('');
    }
    if (disconnected) return;
    if (reason) {
      try { run.port.postMessage({kind:'stop', reason}); } catch {}
    }
    try { run.port.disconnect(); } catch {}
  }

  function pace(run, msg) {
    const clamp = n => Math.max(29, Math.min(120, n));
    run.min = clamp(Number.isFinite(msg.min) ? msg.min : 40);
    run.max = Math.max(run.min, clamp(Number.isFinite(msg.max) ? msg.max : run.min));
  }

  function tick(run, due) {
    if (active !== run || run.waiting) return;
    run.due = due;
    run.sent = performance.now();
    run.waiting = true;
    run.timer = setTimeout(() => close(run, 'Lesson stopped responding'), 8000);
    try {
      run.port.postMessage({kind:'tick', id:++run.id});
    } catch {
      close(run);
    }
  }

  function schedule(run) {
    clearTimeout(run.timer);
    const wpm = run.min === run.max ? run.min : run.min + Math.random() * (run.max - run.min);
    const gap = 12000 / wpm;
    // Keep small timer errors from accumulating. Rebase after a stall and
    // allow time after delayed delivery, with just one outstanding tick.
    const due = Math.max(run.due + gap, run.sent + gap * .95, run.acked + gap * .4);
    const delay = Math.max(0, Math.ceil(due - performance.now()));
    run.timer = setTimeout(() => tick(run, due), delay);
  }

  chrome.runtime.onConnect.addListener(port => {
    const page = source(port.sender);
    if (port.name !== 'tw-pacer-v3' || !page) {
      port.disconnect();
      return;
    }
    const run = {port, origin:page.origin, id:0, waiting:false};
    sessions.add(run);
    run.timer = setTimeout(() => close(run, 'Start timed out'), 5000);
    port.onDisconnect.addListener(() => close(run, null, true));
    port.onMessage.addListener(msg => {
      if (!sessions.has(run)) return;
      if (msg?.kind === 'stop') {
        if (active === run) clearTicket();
        return close(run);
      }
      if (msg?.kind === 'start' && !run.id) {
        clearTimeout(run.timer);
        clearTicket();
        if (active) close(active, 'Stopped by another lesson');
        active = run;
        pace(run, msg);
        badge('ON');
        tick(run, performance.now());
      } else if (msg?.kind === 'prepareNext') {
        const ok = active === run && prepare(run, msg);
        try { port.postMessage({kind:'prepared', ok}); }
        catch {
          if (ok) clearTicket();
          close(run);
        }
      } else if (active === run && msg?.kind === 'cancelNext') {
        clearTicket();
      } else if (active === run && msg?.kind === 'pace') {
        pace(run, msg);
        if (!run.waiting) schedule(run);
      } else if (active === run && msg?.kind === 'ack' && run.waiting && msg.id === run.id) {
        run.waiting = false;
        run.acked = performance.now();
        schedule(run);
      }
    });
  });

  chrome.runtime.onMessage.addListener((msg, sender, reply) => {
    if (msg?.kind === 'claimNext') reply(claim(sender));
  });

  chrome.action.onClicked.addListener(() => {
    clearTicket();
    for (const run of sessions) close(run, 'Stopped from toolbar');
    badge('');
  });

  // A restarted worker has no active ports. Never resume a previous lesson.
  badge('');
})();
