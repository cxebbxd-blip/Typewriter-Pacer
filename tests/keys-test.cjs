const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');
class Area {
  isConnected=true;
  get value() {return this.v || '';}
  set value(v) {this.v = v;}
  dispatchEvent(event) {
    this.events.push(event);
    if (this.handle) this.handle(event);
    return !event.defaultPrevented;
  }
  constructor(fn) {this.events=[];this.handle=fn;}
}
class Event {
 constructor(type,opts) {this.type=type;Object.assign(this,opts)}
 preventDefault(){if(this.cancelable)this.defaultPrevented=true}
}
const box={HTMLTextAreaElement:Area, KeyboardEvent:Event,InputEvent:Event};
vm.runInNewContext(fs.readFileSync('typewriter-brave/keys.js','utf8'),box);
const {send,normalize,parse}=box.TWKeys;
assert.equal(normalize('a  \r\n b a\u0308 \u2009\u2007\u00a0\u202f\u3000'), 'a  \n b ä      ');
assert.equal(normalize('é🙂\t\r\n\r\u2029'), 'é🙂\t\n\n\n');
assert.deepEqual([...parse('A[Space]a')],Array.from('A[Space]a'));
assert.deepEqual([...parse('👩🏽‍💻 ä\t\r\n[Foo][Return][Tab][ArrowLeft][F1][Esc][Numpad9][Space][AltGr]',true)],['👩🏽‍💻',' ','ä','\t','\n','[','F','o','o',']','[Return]','[Tab]','[ArrowLeft]','[F1]','[Esc]','[Numpad9]','[Space]','[AltGr]']);
function events(token,mode,layout,handler,advanced) {
 const a=new Area(handler);
 assert.equal(send(a,token,mode,layout,advanced),true,token);
 return a.events;
}
function types(events) {return events.map(e=>e.type).join(' ')}
for(const token of [' ','\u00a0','\u202f','\u2007','\u3000','[Space]','[Spacebar]']) {
 const e=events(token,'auto');
 assert.equal(types(e),'keydown keypress beforeinput input keyup');
 for (const i of [0,1,4]) {
  assert.equal(e[i].key,' ');assert.equal(e[i].code,'Space');
  assert.equal(e[i].keyCode,32);assert.equal(e[i].which,32);
  assert.equal(e[i].charCode,i===1?32:0);
 }
 assert.equal(e[3].data,' ');
 assert.equal(e[2].inputType,'insertText');
}
for(const layout of ['de','ch','us']) {
 for(let i=32; i<=126; i++) {
  const ch = String.fromCharCode(i);
  const evt=events(ch,'auto',layout);
  assert.equal(evt[0].key,ch);assert.ok(evt[0].code,layout+' '+ch);
  assert.equal(evt[1].charCode,i);
  assert.equal(evt[3].data,ch);
 }
}
for (const [key,layout,code,shift,altGr] of [
 ['Ä','de','Quote',true,false], ['ü','de','BracketLeft',false,false],['Y','de','KeyZ',true,false],
 ['@','de','KeyQ',false,true],['@','us','Digit2',true,false],['@','ch','Digit2',false,true],
 ['ß','de','Minus',false,false],['ẞ','de','',true,false],['Z','us','KeyZ',true,false],
 ['#','ch','Digit3',false,true],['€','de','KeyE',false,true],['!','ch','BracketRight',true,false],
 ['{','de','Digit7',false,true],['}','ch','Backslash',false,true],['😀','us','',false,false],
 ['é','ch','Semicolon',true,false],['è','ch','BracketLeft',true,false],
 ['_','de','Slash',true,false],['$','de','Digit4',true,false],["'",'de','Backslash',true,false]
]) {
 const e=events(key,'keyboard',layout);assert.equal(types(e),'keydown keypress keyup');
 assert.equal(e[0].code,code);assert.equal(e[0].shiftKey,shift);
 assert.equal(e[0].modifierAltGraph,altGr);
}
for (const [key,code] of [['[Shift]','ShiftLeft'],['[ShiftRight]','ShiftRight'],['[Ctrl]','ControlLeft'],['[AltGr]','AltRight'],['[ArrowLeft]','ArrowLeft'], ['[F24]','F24'],['[Backspace]','Backspace'],['[Esc]','Escape']]) {
 const e=events(key,'auto');assert.equal(types(e),'keydown keyup');assert.equal(e[0].code,code);
}
assert.equal(events('[Numpad4]','auto')[0].location,3);
assert.equal(events('[NumpadDecimal]','auto','de')[0].key,',');
assert.equal(events('[NumpadDecimal]','auto','us')[0].key,'.');
assert.equal(events('\r\n','auto')[3].inputType,'insertLineBreak');
assert.equal(events('\n','auto')[1].charCode,13);
assert.equal(events('\t','auto')[2].data,'\t');
assert.equal(types(events('a','auto','de',e=>e.type==='keypress'&&e.preventDefault())),'keydown keypress keyup');
let advanced=false;
assert.equal(types(events(' ','auto','de',e=>{if(e.type==='keydown')advanced=true},()=>advanced)),'keydown keyup');
advanced=false;
assert.equal(types(events(' ','auto','de',e=>{if(e.type==='keypress')advanced=true},()=>advanced)),'keydown keypress keyup');
assert.equal(types(events(' ','auto','de',e=>{if(e.type==='beforeinput')e.preventDefault()})),'keydown keypress beforeinput keyup');
const target=new Area();
for (const key of parse(' a  b ö € ü 😀\t\t\n'))assert(send(target,key,'input','ch'));
assert.equal(target.events.filter(e=>e.type==='input').map(e=>e.data).join(''),' a  b ö € ü 😀\t\t\n');
assert.equal(target.value,'\n');
assert.equal(send(null,'x'),false); assert.equal(send(new Area(),'xyz'),false);
target.isConnected=false;assert.equal(send(target,'x'),false);
console.log('All key tests passed (3 layouts x 95 ASCII, Unicode, modifiers, named tokens, cancellation, spaces, repeated input)');
