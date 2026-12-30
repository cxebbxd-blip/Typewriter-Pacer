// Use the initial blank iframe document for event isolation. Its controls do not
// bubble pointer, wheel, focus or keyboard events through the lesson's document.
globalThis.TWPanel = (() => {
  'use strict';
  const css = `
    :root{color-scheme:dark;--bg:#16191e;--line:#333840;--muted:#a8b1bf;--mint:#92ebc8}
    *{box-sizing:border-box}
    html,body{margin:0;width:100%;height:100%;overflow:hidden;overscroll-behavior:none}
    body{color:#f6f8fa;background:transparent;font:14px/1.42 system-ui,sans-serif;font-variant-numeric:tabular-nums}
    [hidden]{display:none!important}h1,h2,p{margin:0}button,input,select,textarea{font:inherit;color:inherit}
    button,select,input[type=checkbox],input[type=range]{cursor:pointer}
    button{border:0;padding:0;background:none;display:inline-flex;align-items:center;justify-content:center;
      border-radius:9px;font-weight:600;transition:background .12s}
    button:disabled,select:disabled,textarea:disabled,input:disabled{opacity:.52;cursor:default}
    :focus-visible{outline:2px solid var(--mint);outline-offset:2px}
    .row{display:flex;align-items:center;gap:9px}.between{justify-content:space-between}.grow{flex:1}
    .surface{background:var(--bg);border:1px solid var(--line);border-radius:17px;padding:16px;
      overscroll-behavior:contain;scrollbar-width:thin;overflow:auto}
    #main{max-height:100vh}h1{font-size:16px;font-weight:650;letter-spacing:-.3px}h2{font-size:18px;letter-spacing:-.4px}
    .brand{display:flex;gap:3px;align-items:center;transform:skewX(-15deg);margin:0 3px}
    .brand i{background:var(--mint);width:4px;border-radius:1px;height:12px}.brand i:nth-child(2){height:19px}
    .icon{width:30px;height:30px;color:var(--muted);font-size:20px;line-height:1}
    .icon:hover,#presets button:hover{background:#2f353f;color:white}
    .adjust{display:grid;gap:5px}.adjust i{position:relative;display:block;width:16px;height:1.5px;background:currentColor}
    .adjust i::before{content:"";position:absolute;top:-2px;left:3px;width:4px;height:4px;border:1.5px solid currentColor;
      background:var(--bg);border-radius:50%}.adjust i:last-child::before{left:9px}
    #reading{display:flex;align-items:baseline;gap:7px;margin-top:12px}
    #target{font-size:38px;line-height:1.1;letter-spacing:-1.6px;font-weight:620}
    .unit{font-size:12px;font-weight:650;letter-spacing:.6px;color:var(--muted)}
    #live{margin-left:auto;color:var(--mint);font-size:12px}
    #presets{display:flex;gap:3px;padding:3px;background:#0e1115;border-radius:11px;margin:14px 0}
    #presets button{min-width:0;flex:1;font-size:13px;line-height:31px;height:31px;color:#c5ccd5}
    #presets button:first-child{flex:1.45}
    #presets button[aria-pressed=true]{background:#303d39;color:var(--mint)}
    .primary{height:40px;width:100%;background:var(--mint);color:#0c251c;font-weight:680;gap:8px}
    .primary:hover{background:#b2f4db}.primary.stop{background:#43292d;color:#ffb0ac}
    .primary.stop:hover{background:#533137}
    #run::before{content:"";width:0;height:0;border:6px solid transparent;border-left:9px solid currentColor;border-right:0}
    #run.stop::before{width:10px;height:10px;background:currentColor;border:0;border-radius:2px}
    #line{margin:12px 0 1px;font-size:12px;color:var(--muted);gap:7px}
    #dot{background:#87909b;width:6px;height:6px;border-radius:50%;flex-shrink:0}#dot.on{background:var(--mint)}
    #message{overflow-wrap:anywhere}#key{max-width:116px;overflow:hidden;text-overflow:ellipsis;
      white-space:nowrap;font:12px ui-monospace,monospace;background:#262b33;border:1px solid #404650;border-radius:5px;padding:1px 6px}
    #stats{color:var(--muted);font-size:12px;overflow-wrap:anywhere;margin-top:6px}
    #notice{font-size:12px;color:#ffe3ab;overflow-wrap:anywhere;margin-top:7px}
    #mini{padding:9px 12px;gap:10px;border-radius:14px;font-size:13px}
    #expand{padding:6px 2px;gap:7px;min-width:0}#miniStop{color:#ffadad;padding:6px 7px;background:#42292e;flex-shrink:0}
    #miniSpeed{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    #shade{position:fixed;inset:0;display:grid;place-items:center;background:rgb(9 13 19 / 59%);
      overscroll-behavior:none;pointer-events:auto;padding:14px}
    #settings{width:min(384px,100%);max-height:calc(100vh - 28px);box-shadow:0 22px 65px #0508106b;padding:19px}
    #settings header{margin-bottom:13px}#settings .group{padding:14px 0;border-top:1px solid var(--line)}
    #github{display:inline-flex;align-items:center;gap:4px;padding:6px 4px;font-size:13px;font-weight:550;
      color:var(--mint);text-decoration:none;border-radius:5px;white-space:nowrap}
    #github:hover{text-decoration:underline;text-underline-offset:3px}
    #settings .column{display:grid;gap:12px}
    .sub,small{display:block;color:var(--muted);font-size:12px;line-height:1.45}small{margin:6px 0 0}
    label,legend{font-size:13px;font-weight:540}
    select,input[type=number],textarea{min-width:0;border:1px solid #3a404a;background:#22262d;border-radius:8px;padding:8px}
    input[type=number]{width:75px;padding:6px 8px}select{max-width:61%;font-size:13px}
    textarea{display:block;width:100%;height:82px;margin:9px 0;resize:vertical;font-size:13px;white-space:pre-wrap}
    .switch{display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:pointer}
    .switch:has(input:disabled){cursor:default;color:var(--muted)}
    #nextHint{margin-top:3px}
    .switch input{appearance:none;flex-shrink:0;width:35px;height:21px;border-radius:14px;margin:0;background:#48515e;position:relative}
    .switch input:before{content:'';background:white;width:15px;height:15px;position:absolute;top:3px;left:3px;border-radius:50%}
    .switch input:checked{background:var(--mint)}.switch input:checked:before{left:17px;background:#112b23}
    #probability{margin-top:8px;gap:13px}input[type=range]{min-width:0;accent-color:var(--mint);margin:0}
    output{color:var(--mint);min-width:32px;text-align:right}
    #hint{margin-top:5px}#validation{color:#ffaaa2;font-size:13px;margin-bottom:10px}
    #save{flex:1}#cancel{color:#c0c8d4;padding:9px 15px}#cancel:hover{background:#282e36}
    #settings footer{margin-top:4px}.pair{gap:6px}#manualBox{padding-top:3px}
    @media(max-width:365px){#settings{padding:13px}.pair{gap:3px}input[type=number]{width:58px}select{max-width:55%}}
    @media(max-width:275px){#settings .between{align-items:stretch;flex-direction:column}select{max-width:100%}}
  `;
  const markup = `
    <main id="main" class="surface">
      <header class="row">
        <span class="brand" aria-hidden="true"><i></i><i></i><i></i></span>
        <h1 class="grow">Pacer</h1>
        <button class="icon" id="open" title="Settings" aria-label="Settings" aria-haspopup="dialog"><span class="adjust"><i></i><i></i></span></button>
        <button class="icon" id="collapse" title="Minimize" aria-label="Minimize">−</button>
      </header>
      <div id="reading"><span id="target">40</span><span class="unit">WPM</span><span id="live"></span></div>
      <div id="presets" role="group" aria-label="Speed in words per minute">
        <button data-rate="29,40">29–40</button><button data-rate="40,40">40</button>
        <button data-rate="60,60">60</button><button data-rate="80,80">80</button><button data-rate="120,120">120</button>
      </div>
      <button class="primary" id="run">Start</button>
      <div class="row" id="line"><i id="dot"></i><span id="message" class="grow" role="status">Ready</span><span id="key" hidden></span></div>
      <p id="stats" hidden></p>
      <p id="notice" role="status" hidden></p>
    </main>
    <div id="mini" class="surface row between" hidden>
      <button id="expand" title="Expand Pacer" aria-label="Expand Pacer"><span class="brand"><i></i><i></i><i></i></span><span id="miniSpeed">40 WPM</span></button>
      <button id="miniStop" hidden>Stop</button>
    </div>
    <div id="shade" hidden>
      <section class="surface" id="settings" role="dialog" aria-modal="true" aria-labelledby="heading">
        <header class="row">
          <h2 class="grow" id="heading">Pacer settings</h2>
          <a id="github" href="https://github.com/cxebbxd-blip/Typewriter-Pacer" target="_blank" rel="noopener noreferrer"
             aria-label="Open Pacer on GitHub in a new tab">GitHub <span aria-hidden="true">↗</span></a>
          <button class="icon" id="close" aria-label="Close settings">×</button>
        </header>
        <div class="group column">
          <label class="switch"><span>Keep typing in background</span><input id="background" type="checkbox" role="switch" checked></label>
          <div>
            <label class="switch"><span>Auto-start next lesson</span><input id="autoNext" type="checkbox" role="switch" aria-describedby="nextHint" checked></label>
            <small id="nextHint">Only after a successful canvas lesson.</small>
          </div>
          <div>
            <label class="switch"><span>Fake mistakes</span><input id="mistakes" type="checkbox" role="switch"></label>
            <div id="typoOptions" hidden>
              <div class="row" id="probability"><input class="grow" id="errorRate" type="range" min="1" max="10" value="2" aria-label="Mistake chance per letter"><output id="pct" for="errorRate">2%</output></div>
              <small>Chance per letter. Typewriter counts the error even after correction.</small>
            </div>
          </div>
        </div>
        <div class="group column">
          <div class="row between">
            <label for="min">Speed range</label>
            <div class="row pair"><input id="min" type="number" min="29" max="120" aria-label="Minimum WPM"><span class="sub">to</span><input id="max" type="number" min="29" max="120" aria-label="Maximum WPM"></div>
          </div>
          <div class="row between"><label for="layout">Keyboard</label>
            <select id="layout"><option value="de">German / Austrian</option><option value="ch">Swiss German</option><option value="us">US English</option></select></div>
          <div class="row between"><label for="mode">Input method</label>
            <select id="mode"><option value="auto">Automatic</option><option value="keyboard">Keyboard events</option><option value="input">Input event</option></select></div>
          <div>
            <div class="row between"><label for="source">Text source</label>
              <select id="source"><option value="auto">Lesson canvas</option><option value="manual">Manual text</option></select></div>
            <div id="manualBox" hidden>
              <textarea id="text" placeholder="Enter practice text" aria-label="Manual text" spellcheck="false"></textarea>
              <label class="switch">Named keys<input type="checkbox" role="switch" id="named"></label>
              <small id="hint" hidden>Use [Space], [Tab], [Enter], [F1] or [ArrowLeft].</small>
            </div>
          </div>
          <p class="sub" id="sourceNote" hidden>Stop typing to change the text source.</p>
        </div>
        <p id="validation" role="alert" hidden></p>
        <footer class="row"><button id="cancel">Cancel</button><button id="save" class="primary">Save settings</button></footer>
      </section>
    </div>
  `;
  function mount(actions, initial = {}) {
    const root = document.createElement('div');
    const shadow = root.attachShadow({mode:'closed'});
    const box = document.createElement('iframe');
    box.title = 'Typewriter Pacer';
    box.style.cssText = 'display:block;border:0;width:100%;height:100%;pointer-events:auto;background:transparent;color-scheme:normal';
    shadow.appendChild(box);
    const base = 'all:initial!important;position:fixed!important;display:block!important;z-index:2147483647!important;' +
      'isolation:isolate!important;pointer-events:auto!important;overflow:hidden!important;';
    const fixed = 'right:14px!important;bottom:14px!important;border-radius:17px!important;box-shadow:0 9px 34px #05122240!important;';
    root.style.cssText = base + fixed + 'width:302px!important;height:238px!important;';
    document.body.appendChild(root);
    const doc = box.contentDocument;
    const style = doc.createElement('style');
    style.textContent = css;
    doc.head.appendChild(style);
    doc.body.innerHTML = markup;
    const q = id => doc.getElementById(id);
    const presets = Array.from(doc.querySelectorAll('[data-rate]'));
    const config = {min:40,max:40,layout:'de',mode:'auto',background:true,autoNext:true,
      mistakes:false,errorRate:2,source:'auto',named:false,...initial,text:''};
    const checks = ['background','autoNext','mistakes','named'];
    const values = ['min','max','layout','mode','source','text','errorRate'];
    let compact = false, open = false, active = false, countdown = 0, noticeTimer;
    function size() {
      if (open) {
        root.style.cssText = base + 'inset:0!important;width:100%!important;height:100%!important;';
        return;
      }
      const width = compact ? (active ? 206 : 149) : 302;
      const widthStyle = 'width:min('+width+'px,calc(100vw - 28px))!important;';
      root.style.cssText = base + fixed + widthStyle + 'height:min(320px,calc(100vh - 28px))!important;';
      const height = Math.ceil(q(compact ? 'mini' : 'main').scrollHeight) + 2;
      root.style.setProperty('height','min('+height+'px,calc(100vh - 28px))','important');
    }
    function speed() {
      const value = config.min === config.max ? String(config.min) : config.min + '–' + config.max;
      q('target').textContent = value;
      q('miniSpeed').textContent = countdown > 0 ? 'Next in ' + countdown + 's' : value + ' WPM';
      for (const button of presets) button.setAttribute('aria-pressed',String(button.dataset.rate === [config.min,config.max].join(',')));
    }
    function update(state) {
      const seconds = Math.ceil(Number(state.countdown) || 0);
      const running = !!state.running || seconds > 0;
      const resize = active !== running || q('message').textContent !== state.message ||
        q('stats').hidden !== !state.sent || q('key').hidden !== !state.last;
      active = running;
      if (countdown !== seconds) { countdown = seconds; speed(); }
      q('run').classList.toggle('stop',active);
      q('run').textContent = active ? 'Stop' : 'Start';
      q('dot').classList.toggle('on',active);
      q('miniStop').hidden = !active;
      q('live').textContent = state.rate ? state.rate + ' WPM sent' : '';
      if (q('message').textContent !== state.message) q('message').textContent = state.message;
      q('stats').hidden = !state.sent;
      q('stats').textContent = state.sent + ' sent · ' + state.spaces + ' spaces · ' + state.mistakes + ' simulated errors';
      q('key').hidden = !state.last;
      q('key').textContent = state.last || '';
      if (open) syncForm();
      if (resize) size();
    }
    function syncForm() {
      q('typoOptions').hidden = !q('mistakes').checked;
      q('pct').textContent = q('errorRate').value + '%';
      q('manualBox').hidden = q('source').value !== 'manual';
      q('autoNext').disabled = !q('manualBox').hidden;
      q('hint').hidden = !q('named').checked;
      q('sourceNote').hidden = !active;
      for (const name of ['text','source','named']) q(name).disabled = active;
    }
    function render() {
      q('main').hidden = compact || open;
      q('mini').hidden = !compact || open;
      q('shade').hidden = !open;
      scheduleNotice();
      size();
    }
    function scheduleNotice() {
      if (noticeTimer) clearTimeout(noticeTimer);
      if (q('notice').hidden || compact || open) return;
      noticeTimer = setTimeout(() => {
        q('notice').hidden = true;
        noticeTimer = null;
        size();
      }, 5000);
    }
    function notice(message) {
      q('notice').textContent = message || '';
      q('notice').hidden = !message;
      scheduleNotice();
      if (!compact && !open) size();
    }
    function settings() {
      for (const key of checks) q(key).checked = config[key];
      for (const key of values) q(key).value = config[key];
      q('validation').hidden = true;
      syncForm();
      open = true;
      render();
      q('close').focus({preventScroll:true});
    }
    function dismiss() {
      open = false;
      render();
      q('open').focus({preventScroll:true});
    }
    function fail(message, field) {
      q('validation').textContent = message;
      q('validation').hidden = false;
      q(field).focus();
    }
    function save() {
      const min = Number(q('min').value), max = Number(q('max').value);
      if (!Number.isInteger(min) || !Number.isInteger(max) || min < 29 || max > 120 || max < min) {
        return fail('Choose 29–120 WPM with the lower number first.','min');
      }
      if (!active && q('source').value === 'manual' && !q('text').value.length) {
        return fail('Enter practice text or select the lesson canvas.','text');
      }
      for (const key of checks) config[key] = q(key).checked;
      for (const key of values) config[key] = q(key).value;
      Object.assign(config,{min,max,errorRate:Number(q('errorRate').value)});
      speed();
      dismiss();
      actions.configure({...config});
    }
    q('open').onclick = settings;
    q('close').onclick = q('cancel').onclick = dismiss;
    q('save').onclick = save;
    q('source').onchange = q('named').onchange = q('mistakes').onchange = syncForm;
    q('errorRate').oninput = syncForm;
    q('collapse').onclick = () => {compact = true; render();};
    q('expand').onclick = () => {compact = false; render();};
    q('miniStop').onclick = actions.stop;
    q('run').onclick = () => active ? actions.stop() : actions.start({...config});
    for (const button of presets) button.onclick = () => {
      [config.min,config.max] = button.dataset.rate.split(',').map(Number);
      speed();
      actions.configure({...config});
    };
    // A click on the backdrop is consumed in the full-screen iframe. Only
    // explicit controls or Escape dismiss settings. Do not forward any input.
    doc.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (active) actions.stop();
        if (open) dismiss();
      } else if (open && e.key === 'Tab') {
        const targets = Array.from(q('settings').querySelectorAll('a[href], input, button, select, textarea'))
          .filter(item => !item.disabled && item.getClientRects().length);
        const first = targets[0], last = targets.at(-1);
        if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    },true);
    doc.addEventListener('wheel',e => { if (open && !q('settings').contains(e.target)) e.preventDefault(); },{passive:false});
    for (const type of ['click','dblclick','pointerdown','pointerup','contextmenu','touchstart','touchend']) {
      q('shade').addEventListener(type,e => {
        if (e.target === q('shade')) { e.preventDefault(); e.stopPropagation(); }
      },{passive:false});
    }
    // Recheck height only for real line-wrap changes, including long key names.
    if (typeof ResizeObserver !== 'undefined') {
      const reflow = new ResizeObserver(() => {
        if (!open && !compact && q('main').scrollHeight + 2 !== root.clientHeight &&
            root.clientHeight < window.innerHeight - 28) size();
      });
      reflow.observe(q('stats'));
      reflow.observe(q('line'));
    }
    window.addEventListener('resize',size);
    speed();
    render();
    return {update, notice, settings:() => ({...config}), editing:() => open,
      connected:() => root.isConnected && box.contentDocument === doc,
      ownsFocus:() => document.activeElement === root || doc.hasFocus()};
  }
  return Object.freeze({mount});
})();
