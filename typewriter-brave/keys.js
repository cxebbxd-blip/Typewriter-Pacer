globalThis.TWKeys = (() => {
  'use strict';

  const segmenter = typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, {granularity:'grapheme'}) : null;
  function normalize(text) {
    return String(text ?? '').normalize('NFC')
      .replace(/\r\n?|[\u0085\u2028\u2029]/gu, '\n')
      .replace(/[\p{Zs}\u000b\u000c]/gu, ' ');
  }
  function split(text) {
    return segmenter ? Array.from(segmenter.segment(text), s => s.segment) : Array.from(text);
  }

  // Map a produced character to its keyboard position, legacy key code and modifiers.
  function makeLayout(name) {
    const map = new Map();
    function add(code, vk, plain, shifted, alt) {
      if (plain) map.set(plain, {code, vk});
      if (shifted) map.set(shifted, {code, vk, shift:true});
      if (alt) map.set(alt, {code, vk, altGr:true});
    }
    for (const ch of 'abcdefghijklmnopqrstuvwxyz') {
      const pos = name === 'us' ? ch : ({y:'z', z:'y'}[ch] || ch);
      add('Key' + pos.toUpperCase(), ch.toUpperCase().charCodeAt(0), ch, ch.toUpperCase(),
        name === 'de' ? ({q:'@', e:'€', m:'µ'}[ch]) : name === 'ch' && ch === 'e' ? '€' : null);
    }
    const shifted = {de:'!"§$%&/()=', ch:'+"*ç%&/()=', us:'!@#$%^&*()'}[name];
    const alt = {de:{2:'²',3:'³',7:'{',8:'[',9:']',0:'}'}, ch:{1:'|',2:'@',3:'#',6:'¬',8:'¢'}, us:{}}[name];
    for (const [i,n] of Array.from('1234567890').entries()) {
      add('Digit'+n, n.charCodeAt(0), n, shifted[i], alt[n]);
    }
    if (name === 'us') {
      add('Backquote',192,'\x60','~'); add('Minus',189,'-','_'); add('Equal',187,'=','+');
      add('BracketLeft',219,'[','{'); add('BracketRight',221,']','}'); add('Backslash',220,'\\','|');
      add('Semicolon',186,';',':'); add('Quote',222,"'",'"');
      add('Comma',188,',','<'); add('Period',190,'.','>'); add('Slash',191,'/','?');
    } else {
      add('Comma',188,',',';'); add('Period',190,'.',':'); add('Slash',189,'-','_');
      add('IntlBackslash',226,'<','>', name === 'de' ? '|' : '\\');
      if (name === 'de') {
        add('Backquote',220,'^','°'); add('Minus',219,'ß','?','\\'); add('Equal',221,'´','\x60');
        add('BracketLeft',186,'ü','Ü'); add('BracketRight',187,'+','*','~'); add('Backslash',191,'#',"'");
        add('Semicolon',192,'ö','Ö'); add('Quote',222,'ä','Ä');
      } else {
        add('Backquote',220,'§','°'); add('Minus',219,"'",'?', '´'); add('Equal',221,'^','\x60','~');
        add('BracketLeft',186,'ü','è','['); add('BracketRight',187,'¨','!',']'); add('Backslash',191,'$','£','}');
        add('Semicolon',192,'ö','é'); add('Quote',222,'ä','à','{');
        for (const ch of 'äöü') map.set(ch.toUpperCase(), {...map.get(ch), caps:true});
      }
    }
    return map;
  }
  const layouts = new Map(['de','ch','us'].map(name => [name,makeLayout(name)]));
  const named = new Map();
  function special(code, vk, key=code, text=null, location=0, ...aliases) {
    const data = {code, vk, key, text, location};
    for (const name of [code, ...aliases]) named.set('[' + name.toLowerCase() + ']', data);
  }
  special('Space',32,' ',' ',0,'Spacebar'); special('Enter',13,'Enter','\n',0,'Return');
  special('Tab',9,'Tab','\t'); special('Escape',27,'Escape',null,0,'Esc');
  for (const [code, vk] of Object.entries({
    Backspace:8, Pause:19, CapsLock:20, PageUp:33, PageDown:34, End:35, Home:36,
    ArrowLeft:37, ArrowUp:38, ArrowRight:39, ArrowDown:40, PrintScreen:44,
    Insert:45, Delete:46, ContextMenu:93, NumLock:144, ScrollLock:145,
    Clear:12, Help:47, Fn:0, FnLock:0, AudioVolumeMute:173,
    AudioVolumeDown:174, AudioVolumeUp:175, MediaTrackNext:176,
    MediaTrackPrevious:177, MediaStop:178, MediaPlayPause:179
  })) special(code,vk);
  for (const [key, vk] of Object.entries({Shift:16, Control:17, Alt:18, Meta:91})) {
    special(key+'Left', vk, key, null, 1, key);
    special(key+'Right', key === 'Meta' ? 92 : vk, key, null, 2);
  }
  special('AltGraph',18,'AltGraph',null,2,'AltGr');
  for (const [alias,name] of Object.entries({
    ctrl:'control', cmd:'meta', win:'meta', del:'delete', ins:'insert', pgup:'pageup', pgdn:'pagedown',
    up:'arrowup', down:'arrowdown', left:'arrowleft', right:'arrowright'
  })) named.set('['+alias+']', named.get('['+name+']'));
  for (let i=1; i<=24; i++) special('F'+i,111+i);
  for (let i=0; i<=9; i++) special('Numpad'+i,96+i,String(i),String(i),3);
  for (const [code,vk,ch] of [
    ['Multiply',106,'*'],['Add',107,'+'],['Comma',108,','],['Subtract',109,'-'],
    ['Decimal',110,'.'],['Divide',111,'/'],['Equal',187,'=']
  ]) special('Numpad'+code,vk,ch,ch,3);
  special('NumpadEnter',13,'Enter','\n',3);

  function parse(text, interpretTokens=false) {
    const normalized = normalize(text);
    if (!interpretTokens) return split(normalized);
    const parts = normalized.split(/(\[[a-z][a-z0-9]{0,30}\])/gi);
    return parts.flatMap(s => named.has(s.toLowerCase()) ? [s] : split(s));
  }

  function resolve(token, layout) {
    const ch = normalize(token);
    const keyName = {' ':'[space]','\n':'[enter]','\t':'[tab]','\b':'[backspace]'}[ch];
    const entry = named.get(keyName || ch.toLowerCase());
    if (entry) {
      if (entry.code === 'AltGraph') return {...entry, code:'AltRight'};
      if (entry.code === 'NumpadDecimal' && layout === 'de') return {...entry, key:',', text:','};
      return entry;
    }
    if (!ch || split(ch).length !== 1 || /[\u0000-\u001f\u007f]/u.test(ch)) return null;
    const position = (layouts.get(layout) || layouts.get('de')).get(ch);
    // Composed characters and other scripts have no single physical key on every layout.
    return {key:ch, text:ch, code:'', vk:ch.codePointAt(0), shift:/^\p{Lu}/u.test(ch), ...position};
  }

  function keyEvent(input, type, spec) {
    const down = type === 'keydown';
    const press = type === 'keypress';
    const charCode = press ? (spec.key === 'Enter' ? 13 : spec.key.codePointAt(0)) : 0;
    const keyCode = press ? charCode : spec.vk;
    const event = new KeyboardEvent(type, {
      key:spec.key, code:spec.code, location:spec.location || 0,
      bubbles:true, composed:true, cancelable:true, keyCode, which:keyCode, charCode,
      shiftKey:!!spec.shift || (down && spec.key === 'Shift'),
      ctrlKey:!!spec.altGr || (down && spec.key === 'Control'),
      altKey:!!spec.altGr || (down && (spec.key === 'Alt' || spec.key === 'AltGraph')),
      metaKey:down && spec.key === 'Meta', modifierCapsLock:!!spec.caps,
      modifierAltGraph:!!spec.altGr || (down && spec.key === 'AltGraph'),
      modifierNumLock:spec.location === 3
    });
    for (const [field,value] of Object.entries({keyCode, which:keyCode, charCode})) {
      if (event[field] !== value) {
        try { Object.defineProperty(event, field, {value}); } catch (_) {}
      }
    }
    return input.dispatchEvent(event);
  }

  // This lesson's hidden textarea receives one character at a time.
  function write(input, text, handled) {
    const data = {bubbles:true, composed:true, data:text,
      inputType:text === '\n' ? 'insertLineBreak' : 'insertText'};
    const before = new InputEvent('beforeinput',{...data, cancelable:true});
    if (!input.dispatchEvent(before) || handled()) return true;
    if (!input.isConnected || input.disabled || input.readOnly) return false;
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value')?.set;
    if (!setter) return false;
    setter.call(input,text);
    input.dispatchEvent(new InputEvent('input',data));
    return true;
  }

  function send(input, token, mode='auto', layout='de', didAdvance=()=>false) {
    if (!(input instanceof HTMLTextAreaElement) || !input.isConnected || input.disabled || input.readOnly) return false;
    const spec = resolve(token,layout);
    if (!spec) return false;
    const oldValue = input.value;
    const handled = () => input.value !== oldValue || didAdvance();
    if (mode === 'input' && spec.text !== null) return write(input,spec.text,handled);
    const allowed = keyEvent(input,'keydown',spec);
    try {
      if (spec.text === null || (mode === 'auto' && handled())) return true;
      const pressed = spec.key === 'Tab' || keyEvent(input,'keypress',spec);
      if (mode === 'auto' && allowed && pressed && !handled()) return write(input,spec.text,handled);
      return true;
    } finally {
      keyEvent(input,'keyup',spec);
    }
  }
  return Object.freeze({normalize, parse, send});
})();
