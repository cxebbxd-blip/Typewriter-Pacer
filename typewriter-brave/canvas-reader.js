// Only the canvas reader runs in the page. No extension APIs or keyboard commands here.
(() => {
  'use strict';
  const proto = CanvasRenderingContext2D.prototype;
  const fill = proto.fillText, clear = proto.clearRect, rect = proto.fillRect;
  const memory = new WeakMap();
  let revision = 0;

  function lesson(canvas) {
    if (!canvas || !document.getElementById('input_area')) return false;
    return canvas.closest?.('.text_todo') ||
      (canvas.width >= 300 && canvas.height >= 40 && canvas.height <= 210);
  }
  function slot(canvas) {
    let state = memory.get(canvas);
    if (!state) {
      state = {x:Infinity, char:'', seq:0, gap:false, highlight:0, preview:''};
      memory.set(canvas,state);
    }
    return state;
  }
  function record(ctx, text, x, maxWidth) {
    const canvas = ctx.canvas;
    if (!lesson(canvas) || !text) return;
    const t = ctx.getTransform();
    if (Math.abs(t.b) > .01 || Math.abs(t.c) > .01 || t.a <= 0) return;
    const align = ctx.textAlign;
    let left = x * t.a + t.e, scale = t.a;
    const right = align === 'right' || (align === 'end' && ctx.direction !== 'rtl') ||
      (align === 'start' && ctx.direction === 'rtl');
    if (right || align === 'center' || Number.isFinite(maxWidth)) {
      const width = ctx.measureText(text).width;
      if (Number.isFinite(maxWidth)) {
        if (maxWidth <= 0) return;
        if (width > maxWidth) scale *= maxWidth / width;
      }
      if (right) left -= width * scale;
      else if (align === 'center') left -= width * scale / 2;
    }
    if (left > 28 * t.a) return;
    let index = 0;
    // Exponential search followed by binary search only when a prefix was clipped.
    if (left < -2 * t.a) {
      const pos = n => left + ctx.measureText(text.slice(0,n)).width * scale;
      let lo = 0, hi = 1;
      while (hi < text.length && pos(hi) < -2 * t.a) {
        lo = hi;
        hi = Math.min(text.length, hi * 2);
      }
      while (hi - lo > 1) {
        const mid = (lo + hi) >>> 1;
        if (pos(mid) < -2 * t.a) lo = mid;
        else hi = mid;
      }
      if (hi >= text.length) return;
      index = hi;
      left = pos(index);
    }
    if (left < -2 * t.a || left > 28 * t.a) return;
    // Preserve leading spaces. Skip only zero-width formatting characters.
    const head = text.slice(index,index+24).replace(/^[\u200b-\u200f\u2060\ufeff]+/u,'').normalize('NFC');
    if (!head) return;
    const first = String.fromCodePoint(head.codePointAt(0));
    const state = slot(canvas);
    const x0 = left / t.a;
    const distance = Math.abs(x0);
    if (distance > state.x + .1 && distance > 2 && !state.read) return;
    let ch = first;
    if (/^[\p{Zs}␣␠⎵]$/u.test(first)) ch = ' ';
    if (/^[↵⏎␍␊\r]$/u.test(first)) ch = '\n';
    if (/^[⇥␉]$/u.test(first)) ch = '\t';
    // Some renderers draw words separately and only leave a gap for a space.
    // Require the gap to match the width of a space in the actual canvas font.
    let gap = false;
    if (x0 > 3.5 && ch !== ' ' && ch !== '\t' && ch !== '\n') {
      const space = ctx.measureText(' ').width * scale / t.a;
      const delta = Math.max(1.35, space * .17);
      gap = space > 3 && (Math.abs(x0 - space) <= delta ||
        (state.highlight > 0 && Math.abs(state.highlight - space) <= delta && x0 >= space - delta));
    }
    if (distance > state.x + .1 && distance > 2 && !gap) return;
    Object.assign(state,{char:gap ? ' ' : ch, gap, x:distance, read:false, seq:++revision, preview:head.slice(0,12)});
  }
  proto.clearRect = function(x,y,w,h) {
    const value = clear.apply(this,arguments);
    if (memory.has(this.canvas)) {
      const t = this.getTransform();
      const x1 = x*t.a+t.e, x2 = x1+w*t.a;
      if (Math.min(x1,x2) <= 24*t.a && Math.max(x1,x2) > 0 &&
          Math.abs(h*t.d) >= this.canvas.height*.4) memory.delete(this.canvas);
    }
    return value;
  };
  proto.fillRect = function(x,y,w,h) {
    const value = rect.apply(this,arguments);
    if (lesson(this.canvas)) {
      const t = this.getTransform();
      if (Math.abs(x*t.a+t.e) <= 2*t.a && Math.abs(h*t.d) >= this.canvas.height*.35) {
        if (Math.abs(w*t.a) >= this.canvas.width*.8) memory.delete(this.canvas);
        else if (w > 2 && w < 58) slot(this.canvas).highlight = w;
      }
    }
    return value;
  };
  proto.fillText = function(text,x,y,maxWidth) {
    const value = fill.apply(this,arguments);
    try { record(this,String(text),x,maxWidth); } catch (_) {}
    return value;
  };
  // Reply synchronously to a request on this exact canvas. The controller lives
  // in an isolated content script. It never accepts start/stop messages from the page.
  document.addEventListener('tw-pacer-read-v3', e => {
    const state = memory.get(e.target);
    if (!state?.char) return;
    state.read = true;
    e.target.dispatchEvent(new CustomEvent('tw-pacer-frame-v3', {detail:JSON.stringify({
      char:state.char, seq:state.seq, preview:state.preview, gap:state.gap
    })}));
  },true);
})();
