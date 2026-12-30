// Navigation is based on visible lesson controls and the published practice list.
// Never derive the next exercise by incrementing an opaque ID.
globalThis.TWNext = (() => {
  'use strict';
  const visible = n => !!n && !!n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden' &&
    !n.disabled && !n.closest('[hidden], [inert], [aria-disabled="true"], [aria-hidden="true"], .disabled');
  const clean = t => (t || '').normalize('NFC').toLowerCase().replace(/\s+/gu,' ').trim();
  const text = n => clean(n?.innerText || n?.textContent);
  const controls = 'a[href],button,input[type=button],input[type=submit],[role=button]';
  const labels = n => [text(n), n.value, n.title, n.getAttribute('aria-label'), n.querySelector('img')?.alt]
    .map(clean).filter(Boolean);
  const forbidden = /(?:test|examen|prüfung|pruefung|exam|logout|login|register|delete|payment|checkout|passwor|anmelden|abmelden)/i;
  const nextName = /(?:^|\s)(?:nächste(?:n|r|s)?|naechste(?:n|r|s)?|folgende(?:n|r|s)?|weitere|next) (?:standard)?(?:übung|uebung|lektion|level|lesson|exercise|practice|aufgabe)\b|^(?:lektion|übung|lesson|exercise)\s+\d+\s+(?:starten|beginnen|start)/iu;
  const failed = /nicht (?:abgeschlossen|beendet|erfolgreich|bestanden|geschafft|erreicht)|leider|durchgefallen|wiederholen (?:sie|musst)|musst .{0,45}wiederholen|noch einmal versuchen|fehlgeschlagen|nicht gespeichert|fehlgeschlagene|erneut versuchen|failed|incomplete|not (?:pass|complete|finish)|must (?:repeat|retry)|try again|save error|session expired/i;
  const success = /bestanden|geschafft|gratuliere|glückwunsch|erfolgreich (?:beendet|abgeschlossen|absolviert)|(?:lektion|übung) (?:ist )?(?:beendet|abgeschlossen|fertig)|congratulations|(?:lesson|exercise) (?:is )?(?:complete|finished)|you passed/i;
  const summary = /auswertung|ergebnis|statistik|result|statistics|genauigkeit|fehlerquote/i;
  function canonical(raw) {
    if (typeof raw !== 'string' || !raw.trim()) return '';
    try {
      const u = new URL(raw,location.href);
      if (u.origin !== location.origin || u.protocol !== 'https:' || u.username || u.password) return '';
      u.hash = '';
      u.searchParams.sort();
      return u.href;
    } catch {return '';}
  }
  function route(raw) {
    const href = canonical(raw);
    if (!href) return '';
    const u = new URL(href);
    return clean(u.searchParams.get('r') || u.pathname).replace(/^\/+|\/+$/g,'');
  }
  function unsafe(raw) {
    const href = canonical(raw);
    if (!href) return true;
    const u = new URL(href);
    try { if (forbidden.test(decodeURIComponent(u.pathname))) return true; } catch { return true; }
    return forbidden.test(route(href)) || [...u.searchParams].some(([k,v]) => forbidden.test(k+' '+v));
  }
  const isPractice = url => /^typewriter\/startpracti[cs]e$/.test(route(url));
  const isList = url => /^typewriter\/practi[cs]e$/.test(route(url));
  function id(url) {
    const href = canonical(url);
    return href && new URL(href).searchParams.get('id');
  }
  function destination(n) {
    if (!visible(n) || n.hasAttribute('download') || (n.target && n.target !== '_self') ||
        labels(n).some(v => forbidden.test(v) || /wiederhol|repeat|retry|erneut/.test(v))) return null;
    const path = n.getAttribute('href');
    if (!path || path === '#') return '';
    if (/^\s*(?:javascript|data|blob):/i.test(path) || unsafe(path)) return null;
    return canonical(path);
  }
  function action(n, phase, visited) {
    const target = destination(n);
    if (target === null) return null;
    if (phase === 'lesson' && target) {
      if (visited.includes(target) || isList(target)) return null;
      if (isPractice(target) && visited.some(old => isPractice(old) && id(old) === id(target))) return null;
      if (!/(?:typewriter|lesson|lektion|exercise|level|uebung|übung|practi[cs]e)/i.test(route(target))) return null;
    }
    return {node:n, target, phase};
  }
  const matches = (n,re) => labels(n).some(label => re.test(label));
  function unique(list) {
    const found = list.filter(Boolean);
    if (!found.length) return null;
    if (found.length === 1 || (found[0].target && found.every(v => v.target === found[0].target))) return found[0];
    return null;
  }
  function remaining() {
    const node = document.getElementById('charsRemaining');
    if (!node) return null;
    const value = text(node.querySelector('span') || node).replace(/[.\s'’]/g,'');
    return /^\d+$/.test(value) ? Number(value) : null;
  }
  function dialogs() {
    return Array.from(document.querySelectorAll('.ui-dialog,dialog[open],[role=dialog]')).filter(visible);
  }
  function result(confirmed=false) {
    const modals = dialogs();
    const root = modals.at(-1) || document.querySelector('#contentBodyKeyboard, #contentBody, main, [role=main]') || document.body;
    const info = text(root);
    const hasNext = Array.from(root.querySelectorAll(controls)).some(n => visible(n) && matches(n,nextName));
    const blocked = failed.test(info) || /(?:^|\s)(?:test|prüfung|exam)\s+(?:starten|beginnen|start)/i.test(text(modals.at(-1)));
    const complete = confirmed || success.test(info) || (hasNext && (modals.length > 0 || summary.test(info)));
    return {root, blocked, complete, hasNext, modal:!!modals.length};
  }
  function findNext(result, previous, visited) {
    if (result.blocked || !result.complete) return null;
    const all = Array.from(result.root.querySelectorAll(controls)).filter(visible);
    const named = all.filter(n => matches(n,nextName));
    if (named.length) return unique(named.map(n => action(n,'lesson',visited)));
    const onward = all.filter(n => matches(n,/^(?:weiter|continue|next|weiter zur nächsten lektion|zum nächsten level)\s*[!›»→]*$/i))
      .map(n => action(n,'lesson',visited)).filter(a => a?.target && /start|lektion|lesson|level/.test(route(a.target)));
    if (onward.length) return unique(onward);
    if (isPractice(previous)) {
      const list = Array.from(document.querySelectorAll('a[href]')).filter(n => isList(n.href));
      return unique(list.map(n => action(n,'listing',visited)));
    }
    const overview = all.filter(n => route(n.href) === 'user/overview' &&
      matches(n,/übersicht|uebersicht|overview|weiter/i));
    return unique(overview.map(n => action(n,'results',visited)));
  }
  function listing(previous,visited) {
    if (!isList(location.href) || !isPractice(previous) || !id(previous)) return null;
    const entries = Array.from(document.querySelectorAll('table a[href]')).filter(n => visible(n) && isPractice(n.href));
    const index = entries.findIndex(n => id(n.href) === id(previous));
    if (index !== -1 && index+1 < entries.length) return action(entries[index+1],'lesson',visited);
    const last = visited.at(-1);
    if (index === -1 && isList(last) && entries.length && visited.includes('after-last-row')) {
      return action(entries[0],'lesson',visited);
    }
    // Follow only the list's own enabled pagination. The row order, not the
    // value of the link's id parameter, determines the next lesson.
    const more = Array.from(document.querySelectorAll('a[href]')).filter(n => isList(n.href) &&
      matches(n,/^(?:nächste|naechste|next)\s*[>›»→]*$/i) && !visited.includes(canonical(n.href)));
    const step = unique(more.map(n => action(n,'listing',visited)));
    if (step && index !== -1 && index === entries.length-1) step.afterLast = true;
    return step;
  }
  function startButton() {
    if (!document.getElementById('input_area')) return null;
    const modal = dialogs().at(-1);
    if (!modal || forbidden.test(text(modal)) || failed.test(text(modal)) || !/achtung.{0,15}fertig|taste zum starten|beliebige taste|press any key|ready.{0,10}set|lektion starten|übung starten|start (?:lesson|exercise)/i.test(text(modal))) return null;
    const choices = Array.from(modal.querySelectorAll('button,[role=button],input[type=button]'))
      .filter(n => visible(n) && matches(n,/^(?:start|starten|los|begin|beginnen|übung starten|lektion starten)[! .]*$/i));
    return choices.length === 1 ? choices[0] : null;
  }
  return Object.freeze({canonical, unsafe, isPractice, isList, remaining, result, findNext, listing, startButton, dialogs, visible, route});
})();
