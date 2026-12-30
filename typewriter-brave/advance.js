// Each running lesson gets one controller. Navigation never survives an
// explicit stop. Only the worker can hand a run off to a new document.
globalThis.TWAdvance = (() => {
  'use strict';
  const {canonical, unsafe, isList, route, remaining, dialogs} = TWNext;
  const currentURL = () => canonical(location.href);
  const input = () => document.getElementById('input_area');
  const usable = n => n instanceof HTMLTextAreaElement && n.isConnected && !n.disabled && !n.readOnly;

  function create(s, ticket, {stop, show, editing, frame, away}) {
    let phase = ticket?.phase || 'typing';
    let previous = ticket?.previous || currentURL();
    let visited = ticket?.visited.slice() || [previous];
    let since = performance.now(), candidate = null, due = 0;
    let preparing = null, prepared = null, sentLast = false, clicked = null, opened = false;
    let confirmed = false;

    function cancel() {
      if (preparing || prepared) s.port.postMessage({kind:'cancelNext'});
      preparing = prepared = null;
      sentLast = false;
    }
    function enter(next, now) {
      phase = next;
      since = now;
      candidate = null;
      due = 0;
    }
    function arm(step, now) {
      const history = [...visited];
      if (step.afterLast) history.push('after-last-row');
      if (!history.includes(currentURL()) || step.afterLast) history.push(currentURL());
      preparing = {...step, at:now};
      s.port.postMessage({kind:'prepareNext', phase:step.phase, target:step.target,
        previous, visited:history});
    }
    function acknowledge(ok) {
      if (!preparing) return;
      if (!ok) return stop('Next lesson unavailable');
      prepared = preparing;
      preparing = null;
    }
    function beginLesson(now) {
      const field = input();
      if (isList(location.href)) {
        if (visited.includes(currentURL())) return stop('Practice list repeated');
        enter('listing', now);
        return;
      }
      if (route(location.href) === 'user/overview') {
        enter('results', now);
        return;
      }
      const button = TWNext.startButton();
      if (button && !opened) {
        if (TWNext.result().blocked) return stop('Check the lesson dialog');
        opened = true;
        button.click();
        show('Starting lesson');
        return;
      }
      if (!usable(field) || dialogs().length || !frame() || remaining() === 0) return;
      cancel();
      s.input = field;
      s.href = location.href;
      previous = currentURL();
      visited = visited.filter(url => url !== 'after-last-row' && !isList(url) && route(url) !== 'user/overview');
      if (!visited.includes(previous)) visited.push(previous);
      Object.assign(s, {pending:null, times:[], sent:0, spaces:0, mistakes:0, last:'', resumeAt:0, emptySince:0});
      confirmed = opened = false;
      clicked = null;
      enter('typing', now);
      if (!away()) field.focus({preventScroll:true});
      show('Starting');
    }
    function choose(now) {
      if (phase === 'listing') return TWNext.listing(previous, visited);
      if (isList(location.href)) {
        enter('listing', now);
        return null;
      }
      const result = TWNext.result(confirmed);
      if (result.blocked) {
        stop('Check the lesson result');
        return null;
      }
      // Some result pages redirect immediately to the overview.
      if (route(location.href) === 'user/overview' && result.hasNext) result.complete = true;
      const step = TWNext.findNext(result, previous, visited);
      if (step?.target && (step.target === currentURL() || visited.includes(step.target))) return null;
      // Let a late success or failure dialog take precedence over the navigation menu.
      if (step && step.phase !== 'lesson' && now-since < 1200) return null;
      return step;
    }
    function transition(now) {
      if (unsafe(location.href)) return stop('Check the lesson page');
      if (editing()) {
        candidate = null;
        since = now;
        if (!clicked) cancel();
        return show('Waiting for settings');
      }
      if (now - since > 12000) return stop(phase === 'lesson' ? 'Open the next lesson manually' : 'No clear next lesson');
      if (phase === 'lesson') return beginLesson(now);
      if (phase === 'opening') {
        // Also support pages that replace the lesson in place.
        if (clicked.phase === 'lesson' && (TWNext.startButton() || (input() && input() !== clicked.oldField))) {
          enter('lesson', now);
        } else if (location.href !== clicked.from) {
          enter(clicked.phase, now);
        }
        return;
      }
      const step = choose(now);
      if (!step) {
        candidate = null;
        if (!sentLast && (prepared || preparing)) cancel();
        return;
      }
      if (!candidate || step.node !== candidate.node || step.target !== candidate.target || step.phase !== candidate.phase) {
        cancel();
        candidate = step;
        due = now + (step.phase === 'lesson' ? 3000 : 0);
      }
      if (now < due) {
        const seconds = Math.ceil((due-now)/1000);
        return show('Next lesson in ' + seconds + 's', seconds);
      }
      if (preparing) return;
      if (!prepared) {
        show(step.phase === 'lesson' ? 'Opening lesson' : 'Finding next lesson');
        arm(step, now);
        return;
      }
      // Re-read the actual target on every tick, including the last one.
      if (prepared.node !== step.node || prepared.target !== step.target || !step.node.isConnected) return cancel();
      clicked = {...step, oldField:input(), from:location.href};
      enter('opening', now);
      step.node.click();
    }
    function intercept(now) {
      if (phase === 'typing' && s.sent > 0) {
        const left = remaining();
        const changed = input() !== s.input || location.href !== s.href;
        const check = left === 0 || changed || dialogs().length || s.emptySince || sentLast;
        if (check && !document.getElementById('pauseDialog')?.getClientRects().length) {
          const result = TWNext.result(left === 0);
          if (result.blocked) {
            stop('Check the lesson result');
            return true;
          }
          if (result.complete) {
            confirmed = true;
            enter('results', now);
            show('Lesson finished');
          }
        }
      }
      if (phase === 'typing') return false;
      transition(now);
      return true;
    }
    function beforeKey(now) {
      if (remaining() !== 1) return true;
      if (editing()) {
        show('Waiting for settings');
        return false;
      }
      if (!prepared && !preparing) arm({phase:'results',target:''},now);
      if (!prepared) return false;
      sentLast = true;
      return true;
    }
    return {acknowledge, intercept, beforeKey, cancel, typing:() => phase === 'typing',
      navigating:() => !!prepared && (!!clicked || sentLast)};
  }
  return Object.freeze({create});
})();
