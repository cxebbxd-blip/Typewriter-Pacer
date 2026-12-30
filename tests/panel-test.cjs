const vm = require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const fields={},presets=[],frames=[],handlers={};
const obj=(node={})=>Object.assign({
  style:{setProperty(k,v){this[k]=v}},textContent:'',hidden:false,scrollHeight:240,
  isConnected:true, childNodes:[],listeners:{},classList:{toggle(){}},dataset:{},
  appendChild(el){this.childNodes.push(el)},attachShadow(){return obj()},
  addEventListener(n,h){this.listeners[n]=h},setAttribute(k,v){this[k]=v},focus(){doc.activeElement=this},
  getClientRects(){return this.hidden?[]:[{}]},querySelectorAll(selector){
    return selector.includes('a[href]') ? [fields.github,fields.close,fields.save] : [fields.close,fields.save]
  }
},node);
const body=obj();
Object.defineProperty(body,'innerHTML',{set(html){
 for(const [,tag,attr] of html.matchAll(/<(\w+)\b([^>]*)>/g)){
    const id=attr.match(/\bid="([^"]+)"/)?.[1], rate=attr.match(/data-rate="([^"]+)"/)?.[1];
    const node=obj({tag,id,dataset:{rate},hidden:/\bhidden\b/.test(attr),checked:attr.includes('checked'),value:attr.match(/value="([^"]+)"/)?.[1]||''});
    if(tag==='a') Object.assign(node,Object.fromEntries([...attr.matchAll(/(href|target|rel)="([^"]+)"/g)].map(([,k,v])=>[k,v])));
    if(id){assert(!fields[id]);fields[id]=node}
    if(rate)presets.push(node);
 }
}});
const doc=obj({head:obj(),body,createElement:()=>obj(),getElementById:id=>{assert(fields[id],'Missing '+id);return fields[id]},querySelectorAll(){return presets}});
const outer=obj({body:obj(),createElement(tag){if(tag==='iframe'){const f=obj({contentDocument:doc});frames.push(f);return f}return obj()}});
const timers=new Map();
let timerId=0;
const box={document:outer,window:obj(),
  setTimeout(fn,delay){timers.set(++timerId,{fn,delay});return timerId},
  clearTimeout(id){timers.delete(id)}};
const src=fs.readFileSync('typewriter-brave/panel.js','utf-8');
vm.runInNewContext(src,box);
let started,changes,stopped=0;
const panel=box.TWPanel.mount({start(c){started=c},configure(c){changes=c},stop(){stopped++}});
const host=outer.body.childNodes[0], q=fields;
assert.equal(frames.length,1);
assert(panel.connected());assert.equal(presets.length,5);assert(q.shade.hidden);
assert.equal(panel.settings().autoNext,true);assert.equal(panel.settings().text,'');
const local=panel.settings();local.autoNext=false;assert.equal(panel.settings().autoNext,true);
assert(!panel.editing());
q.run.onclick();assert(started.background);assert.equal(started.mistakes,false);assert.equal(started.mode,'auto');
assert.equal(started.autoNext,true);
q.open.onclick();assert(!q.shade.hidden);assert(q.main.hidden);assert.match(host.style.cssText,/pointer-events:auto!important/);assert.match(host.style.cssText,/inset:0!important/);
assert(panel.editing());assert(q.autoNext.checked&&!q.autoNext.disabled);q.autoNext.checked=false;
assert.equal(q.github.tag,'a');assert.equal(q.github.href,'https://github.com/cxebbxd-blip/Typewriter-Pacer');
assert.equal(q.github.target,'_blank');assert.equal(q.github.rel,'noopener noreferrer');
q.save.focus();doc.listeners.keydown({key:'Tab',preventDefault(){}});assert.equal(doc.activeElement,q.github);
doc.listeners.keydown({key:'Tab',shiftKey:true,preventDefault(){}});assert.equal(doc.activeElement,q.save);
for(const type of ['pointerdown','pointerup','click','dblclick','contextmenu','touchstart','touchend']){
 let blocked=false,prevented=false;q.shade.listeners[type]({target:q.shade,preventDefault(){prevented=true},stopPropagation(){blocked=true}});assert(blocked&&prevented&& !q.shade.hidden);
}
q.mistakes.checked=true;q.mistakes.onchange();assert(!q.typoOptions.hidden);q.errorRate.value='7';q.errorRate.oninput();assert.equal(q.pct.textContent,'7%');
q.min.value='121';q.save.onclick();assert(!q.validation.hidden);assert(!q.shade.hidden);
q.min.value='29';q.max.value='40';q.layout.value='ch';q.save.onclick();
assert.equal(changes.layout,'ch');assert.equal(changes.errorRate,7);assert(changes.mistakes&&changes.background);assert.equal(q.target.textContent,'29–40');
assert(!panel.editing());assert.equal(changes.autoNext,false);
assert(q.shade.hidden);assert(!q.main.hidden);assert(!host.style.cssText.includes('inset:0'));
q.open.onclick(); q.mistakes.checked=false;q.cancel.onclick();q.run.onclick();assert(started.mistakes);
q.open.onclick();q.source.value='manual';q.source.onchange();assert(!q.manualBox.hidden);assert(q.autoNext.disabled);
q.source.value='auto';q.source.onchange();assert(!q.autoNext.disabled);assert.equal(q.autoNext.checked,false);
q.source.value='manual';q.source.onchange();q.text.value='  ';q.save.onclick();assert.equal(changes.text,'  ');
presets[3].onclick();assert.equal(changes.min,80);assert.equal(changes.autoNext,false);
panel.update({running:true,message:'Typing',rate:80,sent:22,spaces:4,last:'Space',mistakes:1});
assert.equal(q.key.textContent,'Space');assert.equal(q.run.textContent,'Stop');q.open.onclick();assert(q.source.disabled);assert(!q.mistakes.disabled);
doc.listeners.keydown({key:'Escape',preventDefault(){}});assert.equal(stopped,1);assert(q.shade.hidden);q.collapse.onclick();assert(!q.mini.hidden);q.miniStop.onclick();assert.equal(stopped,2);q.expand.onclick();
assert(!q.main.hidden);assert.equal(q.live.textContent,'80 WPM sent');
q.collapse.onclick();
panel.update({running:false,countdown:3,message:'Next lesson in 3s',sent:30,spaces:6,mistakes:0});
assert(!q.mini.hidden);assert(!q.miniStop.hidden);assert.equal(q.miniSpeed.textContent,'Next in 3s');
q.miniStop.onclick();assert.equal(stopped,3);
panel.update({running:false,message:'Stopped',sent:30,spaces:6,mistakes:0});
assert(q.miniStop.hidden);assert.equal(q.miniSpeed.textContent,'80 WPM');
panel.notice('Storage unavailable');assert.equal(timers.size,0);assert(!q.mini.hidden);
q.expand.onclick();assert(!q.notice.hidden);assert.equal(q.notice.textContent,'Storage unavailable');
assert.equal(q.message.textContent,'Stopped');assert.equal(timers.size,1);
assert.equal(timers.get(timerId).delay,5000);
timers.get(timerId).fn();assert(q.notice.hidden);
for(const key of Object.keys(fields)) delete fields[key];presets.length=0;
const initial={layout:'us',mode:'input',min:60,max:60,autoNext:false,background:false,text:'retained by mistake'};
const restored=box.TWPanel.mount({start(){},configure(c){changes=c},stop(){}},initial);
assert.equal(restored.settings().text,'');assert.equal(restored.settings().layout,'us');assert.equal(q.target.textContent,'60');
q.open.onclick();assert(!q.autoNext.checked&&!q.background.checked);assert.equal(q.mode.value,'input');
q.autoNext.checked=true;q.save.onclick();assert.equal(changes.autoNext,true);assert.equal(initial.autoNext,false);
console.log('PASS settings defaults, restore, Save, presets, notice, auto-next, disabled manual switch, countdown Stop, modal shield, pointer cancellation, error rate, Escape and compact mode.');
