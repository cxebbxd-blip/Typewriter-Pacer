// Isolated extension code. An active run is bound to one document and one textarea.
(() => {
  'use strict';
  const el = id => document.getElementById(id);
  let current = null;
  let panel = null;
  const visible = node => node && node.getClientRects().length > 0 && getComputedStyle(node).visibility !== 'hidden';
  const paused = () => !!visible(el('pauseDialog'));
  const away = () => document.hidden || !document.hasFocus();

  function frame() {
    const preferred = document.querySelector('.text_todo canvas');
    const list = preferred ? [preferred] : document.querySelectorAll('canvas');
    for (const canvas of list) {
      let data = null;
      const reply = e => {
        try {
          const d = JSON.parse(e.detail);
          if (typeof d.char === 'string' && Array.from(d.char).length === 1) data = d;
        } catch {}
      };
      canvas.addEventListener('tw-pacer-frame-v3',reply);
      try { canvas.dispatchEvent(new Event('tw-pacer-read-v3')); }
      finally { canvas.removeEventListener('tw-pacer-frame-v3',reply); }
      if (data) return data;
    }
    return null;
  }
  function progress() {
    const done = el('amountRight') || el('amountDone');
    const line = el('doneText') || el('text_done');
    return {
      pos: done ? (done.textContent.trim() || '0') : (line?.textContent ?? null),
      wrong: el('amountWrong')?.textContent.trim() || '0'
    };
  }
  const isSpace = t => t === ' ' || /^\[space(bar)?\]$/i.test(t);
  const keyLabel = t => isSpace(t) ? 'Space' : t === '\n' ? 'Enter' : t === '\t' ? 'Tab' : t;
  function mistake(ch) {
    const alphabet = 'abcdefghijklmnopqrstuvwxyz';
    const lower = ch.toLowerCase();
    let other = alphabet[Math.floor(Math.random()*alphabet.length)];
    if (other === lower) other = alphabet[(alphabet.indexOf(lower)+1)%alphabet.length];
    return ch === lower ? other : other.toUpperCase();
  }
  function status(s, message, running = true, countdown = 0) {
    const t = s.times;
    const elapsed = t.at(-1) - t[0];
    const rate = elapsed > 0 ? Math.round(12000*(t.length-1)/elapsed) : 0;
    panel.update({running, countdown, message, rate, sent:s.sent, spaces:s.spaces, mistakes:s.mistakes, last:s.last || ''});
  }
  function stop(reason='Stopped', navigating=false) {
    const s = current;
    if (!s) return;
    current = null;
    if (!navigating) {
      try { s.advance?.cancel(); } catch {}
    }
    try { s.port.disconnect(); } catch {}
    status(s,reason,false);
  }
  function step(s) {
    if (s !== current) return;
    if (!panel.connected()) return stop('Lesson changed');
    if (!s.background && away()) return stop('Tab inactive');
    const now = performance.now();
    if (s.advance?.intercept(now)) return;
    if (s.input !== el('input_area') || !s.input.isConnected ||
        location.href !== s.href) return stop('Lesson changed');
    if (paused()) {
      if (!s.resumeAt && !(s.background && away()) && !panel.ownsFocus?.() && s.sent > 0) {
        return stop('Resume the lesson with Space');
      }
      // A tab change or focus entering the controls can pause the lesson.
      // It is independent of the text cursor and must never advance our index.
      if (!s.resumeAt) {
        s.resumeAt = now || 1;
        TWKeys.send(s.input,' ','keyboard',s.layout);
        status(s,'Resuming lesson');
      } else if (now-s.resumeAt > 2000) stop('Resume the lesson with Space');
      return;
    }
    s.resumeAt = 0;
    if (Array.from(document.querySelectorAll('.ui-dialog, dialog[open]')).some(visible)) {
      return stop('Check the lesson dialog');
    }
    const before = progress();
    const next = s.manual ? null : frame();
    const pending = s.pending;
    let forced = null;
    let mode = s.mode, recovery = false;
    if (pending) {
      const advanced = before.pos !== null ? before.pos !== pending.before.pos :
        s.manual ? !pending.typo : !next || next.char !== pending.expected ||
          next.preview !== pending.preview || (next.seq !== pending.seq && pending.onlyOneGlyph && !pending.typo);
      const error = before.wrong !== pending.before.wrong;
      if (pending.typo && error && (before.pos === null || before.pos === pending.before.pos)) {
        forced = pending.expected;
        recovery = true;
      } else if (advanced) {
        if (s.manual) s.index++;
        s.pending = null;
      } else if (pending.typo) {
        // A practice error is counted, but normally leaves the same character due.
        forced = pending.expected;
        recovery = true;
      } else if (error && !pending.recovery && !s.manual &&
                 document.querySelector('#key_32 .gruen') && !isSpace(pending.expected)) {
        forced = ' ';
        recovery = true;
      } else if (error) {
        return stop('Check the expected key');
      } else if (now - pending.at < (away() ? 850 : 450)) {
        return;
      } else if (isSpace(pending.expected) && !pending.recovery) {
        forced = ' ';
        mode = pending.mode === 'input' ? 'keyboard' : 'input';
        recovery = true;
      } else if (now - pending.at < 2000) {
        return;
      } else {
        return stop('No progress · check input method');
      }
    }
    if (s.manual && s.index >= s.manual.length) return stop('Text finished');
    if (!s.manual && !forced && document.querySelector('#key_32 .gruen')) {
      forced = ' ';
    }
    const expected = forced ?? (s.manual ? s.manual[s.index] : next?.char);
    if (!expected) {
      if (!s.emptySince) s.emptySince = now || 1;
      if (now - s.emptySince > 1100) return stop('No more lesson text');
      return;
    }
    s.emptySince = 0;
    const typo = !recovery && s.errorRate > 0 && /^\p{L}$/u.test(expected) &&
      Math.random() * 100 < s.errorRate;
    if (!typo && s.advance && !s.advance.beforeKey(now)) return;
    const token = typo ? mistake(expected) : expected;
    const handled = () => {
      const after = progress();
      return after.pos !== before.pos || after.wrong !== before.wrong ||
        (!s.manual && before.pos === null && frame()?.seq !== next?.seq);
    };
    if (!TWKeys.send(s.input, token, mode, s.layout, handled)) return stop('Key unavailable');
    if (current !== s) return;
    s.sent++;
    s.times.push(now);
    if (s.times.length > 11) s.times.shift();
    if (isSpace(token)) s.spaces++;
    if (typo) s.mistakes++;
    s.last = keyLabel(token);
    const namedControl = s.manual && /^\[.+\]$/.test(expected) && !isSpace(expected);
    if (s.manual && !typo && (namedControl || before.pos === null)) {
      s.index++;
      s.pending = null;
      if (s.index >= s.manual.length) return stop('Text finished');
    } else {
      s.pending = {expected, typo, before, at:now, seq:next?.seq, preview:next?.preview, onlyOneGlyph:next?.preview?.length === 1, mode, recovery};
    }
    status(s,away() ? 'Background' : 'Typing');
  }

  function advance(s, ticket) {
    return TWAdvance.create(s,ticket,{stop,show:(message,seconds) => status(s,message,true,seconds),
      editing:panel.editing, frame, away});
  }
  function configure(config) {
    TWPreferences.save(config).catch(() => panel.notice('Could not save settings on this device.'));
    if (!current) return;
    if (!current.manual && config.autoNext && !current.advance) current.advance = advance(current);
    if (!config.autoNext && current.advance) {
      if (!current.advance.typing()) return stop('Auto-start off');
      current.advance.cancel();
      current.advance = null;
    }
    current.errorRate = config.mistakes ? Math.min(10, Math.max(1, Number(config.errorRate)||2)) : 0;
    current.background = !!config.background;
    current.layout = config.layout;
    current.mode = config.mode;
    if (!current.background && away()) return stop('Tab inactive');
    try { current.port.postMessage({kind:'pace', min:config.min, max:config.max}); }
    catch { stop('Reload the lesson'); }
  }
  function start(config,ticket=null) {
    if (current) return;
    const input = el('input_area');
    const fail = message => panel.update({running:false,message,rate:0,sent:0,spaces:0,mistakes:0,last:''});
    if (!ticket && (!(input instanceof HTMLTextAreaElement) || input.disabled || input.readOnly)) return fail('Open a lesson first');
    const manual = config.source === 'manual' ? TWKeys.parse(config.text,config.named) : null;
    if (manual && !manual.length) return fail('Enter text in Settings');
    if (!ticket && !manual && !frame() && !paused()) return fail('Start the lesson first');
    let port;
    try { port = chrome.runtime.connect({name:'tw-pacer-v3'}); }
    catch { return fail('Reload the lesson'); }
    const s = current = {
      input, manual, port, href:location.href, index:0, times:[], sent:0, mistakes:0, spaces:0,
      layout:config.layout, mode:config.mode, background:config.background,
      errorRate:config.mistakes ? config.errorRate : 0
    };
    if (config.autoNext && !manual) s.advance = advance(s,ticket);
    port.onDisconnect.addListener(() => {
      void chrome.runtime.lastError;
      if (current === s) stop('Timer stopped');
    });
    port.onMessage.addListener(msg => {
      if (current !== s) return;
      if (msg.kind === 'stop') return stop(msg.reason);
      if (msg.kind === 'prepared') return s.advance?.acknowledge(msg.ok);
      if (msg.kind !== 'tick') return;
      try {
        step(s);
        if (current === s) port.postMessage({kind:'ack',id:msg.id});
      } catch { stop('Check the lesson and restart'); }
    });
    if (!ticket && !away()) input.focus({preventScroll:true});
    status(s,ticket ? 'Continuing lesson' : 'Starting');
    try { port.postMessage({kind:'start',min:config.min,max:config.max}); }
    catch { stop('Reload the lesson'); }
  }
  function focusChanged() {
    if (!current) return;
    if (away() && !current.background) return stop('Tab inactive');
    if (current.advance && !current.advance.typing()) return;
    status(current,away() ? 'Background' : 'Typing');
  }
  document.addEventListener('visibilitychange',focusChanged);
  window.addEventListener('blur',() => queueMicrotask(focusChanged));
  window.addEventListener('focus',focusChanged);
  window.addEventListener('pagehide',() => stop('Lesson closed',current?.advance?.navigating()));
  document.addEventListener('freeze',() => stop('Tab suspended'));
  window.addEventListener('keydown',e => {
    if (e.key === 'Escape' && e.isTrusted && current) stop();
  },true);
  async function init() {
    const [saved, claim] = await Promise.allSettled([
      TWPreferences.load(), chrome.runtime.sendMessage({kind:'claimNext'})
    ]);
    const ticket = claim.value;
    function attach() {
      if (!document.body || (!ticket && (!el('input_area') || !document.querySelector('canvas')))) return false;
      panel = TWPanel.mount({start,stop:() => stop(),configure}, saved.value);
      if (saved.status === 'rejected') panel.notice('Could not load settings. Using defaults.');
      if (ticket && saved.status === 'fulfilled') {
        const config = panel.settings();
        if (config.source === 'auto' && config.autoNext && !TWNext.unsafe(location.href)) start(config,ticket);
      }
      return true;
    }
    if (!attach()) {
      const observer = new MutationObserver(() => {if (attach()) observer.disconnect();});
      observer.observe(document.documentElement,{childList:true,subtree:true});
    }
  }
  init();
})();
