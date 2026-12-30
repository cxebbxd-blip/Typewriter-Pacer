// Local integration fixture. The lesson controller, key mapper and canvas reader are real.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const assert = require('node:assert/strict');
const {createCanvas} = require('@napi-rs/canvas');
const source = file => fs.readFileSync(path.join(__dirname,'..','typewriter-brave',file+'.js'),'utf8');
class DOMEvent {
  constructor(type,props={}){this.type=type;Object.assign(this,props)}
  preventDefault(){if(this.cancelable)this.defaultPrevented=true}
}
class Target {
  handlers=new Map();
  addEventListener(name,fn){if(!this.handlers.has(name)) this.handlers.set(name,new Set());this.handlers.get(name).add(fn)}
  removeEventListener(name,fn){this.handlers.get(name)?.delete(fn)}
  dispatchEvent(e){
    if(!e.target)e.target=this;
    if(this.parent)this.parent.dispatchEvent(e);
    for(const fn of this.handlers.get(e.type)||[])fn(e);
    return !e.defaultPrevented;
  }
  emit(name,props){return this.dispatchEvent(new DOMEvent(name,props))}
}
const portEvent=()=>{const callbacks=[]; return {addListener(fn){callbacks.push(fn)},fire(msg){for(const fn of callbacks)fn(msg)}}};
function fixture(text, opts={}) {
  const win = new Target(), doc = new Target(), canvas = new Target();
  const location={href:'https://edu.typewriter.at/index.php?r=typewriter/startPractise&id=433'};
  const raw=createCanvas(600,70).getContext('2d');
  raw.font='34px serif';
  Object.assign(canvas,{width:600,height:70,parent:doc,closest:s=>s==='.text_todo'?{}:null});
  class Context {
    canvas=canvas;
    getTransform(){return raw.getTransform()}
    get textAlign(){return raw.textAlign}
    get direction(){return raw.direction}
    measureText(...a){return raw.measureText(...a)}
    fillText(...a){return raw.fillText(...a)}
    clearRect(...a){return raw.clearRect(...a)}
    fillRect(...a){return raw.fillRect(...a)}
  }
  const ctx=new Context();
  const space=ctx.measureText(' ').width;
  assert(space>3.5);
  let now=1,id=0,focusCalls=0,config,controls,panelConnected=true;
  const attempts=[],accepted=[],statuses=[],events=[],ports=[];
  class Area extends Target {
    isConnected=true;
    _value='';
    get value(){return this._value}
    set value(v){this._value=v}
    focus(){focusCalls++;doc.activeElement=this}
  }
  const input=new Area();
  const nodes={input_area:input,amountWrong:{textContent:'0'}};
  if(!opts.noCounter)nodes.amountDone={textContent:'0'};
  const state={focused:true,paused:false,green:false};
  Object.assign(doc,{
    body:{},hidden:false,activeElement:null,hasFocus:()=>state.focused,
    getElementById:id=>id==='pauseDialog'&&state.paused?{getClientRects:()=>[{}]}:nodes[id]||null,
    querySelector:s=>s==='canvas'||s==='.text_todo canvas'?canvas:s==='#key_32 .gruen'&&state.green?{}:null,
    querySelectorAll:s=>s==='canvas'?[canvas]:[]
  });
  const runtime={sendMessage(){return null},connect({name}){
    assert.equal(name,'tw-pacer-v3');
    const port={onMessage:portEvent(),onDisconnect:portEvent(),sent:[],disconnected:false,
     postMessage(msg){assert(!this.disconnected);this.sent.push({...msg})},
     disconnect(){if(!this.disconnected){this.disconnected=true;this.onDisconnect.fire()}}
    };
    ports.push(port);
    return port;
  }};
  const ambient={document:doc,window:win,location,performance:{now:()=>now},
    CustomEvent:DOMEvent,Event:DOMEvent,KeyboardEvent:DOMEvent,InputEvent:DOMEvent,
    CanvasRenderingContext2D:Context, HTMLTextAreaElement:Area,queueMicrotask,
    getComputedStyle:()=>({visibility:'visible'}),Math:Object.assign(Object.create(Math),{random:()=>opts.random??.8})};
  const page=vm.createContext({...ambient});
  const isolated=vm.createContext({...ambient, chrome:{runtime},TWPreferences:{load:()=>({}),save:()=>Promise.resolve()},TWPanel:{
    mount(callbacks){controls=callbacks;return {connected:()=>panelConnected,update:status=>statuses.push({...status})}}
  }},{microtaskMode:'afterEvaluate'});
  vm.runInContext(source('canvas-reader'),page);
  vm.runInContext(source('keys'),isolated);
  vm.runInContext(source('lesson'),isolated);
  const render=()=>{
    if(!opts.overwrite)ctx.clearRect(0,0,600,70);
    const left=text.slice(accepted.length);
    if(!left)return;
    if(opts.gap && left[0]===' ' && left[1] && left[1]!==' ')ctx.fillText(left.slice(1),space,44);
    else if(opts.clipped)ctx.fillText('aaa'+left,-ctx.measureText('aaa').width,44);
    else ctx.fillText(left,0,44);
  };
  const normalize=ch=>ch==='\u00a0'?' ':ch==='Enter'?'\n':ch==='Tab'?'\t':ch;
  const accept=key=>{
    if(key!==normalize(text[accepted.length])) {
      nodes.amountWrong.textContent=String(Number(nodes.amountWrong.textContent)+1);
      return false;
    }
    accepted.push(key);
    if(nodes.amountDone)nodes.amountDone.textContent=String(accepted.length);
    render();
    return true;
  };
  const listen=opts.listen||['keypress'];
  for(const type of ['keydown','keypress','keyup','beforeinput','input']){
    input.addEventListener(type,e=>{
      events.push([type,e.key??e.data]);
      if(!listen.includes(type))return;
      const key=normalize(e.key??e.data);
      attempts.push(key);
      if(opts.onAttempt)opts.onAttempt({key,type,accept,state,nodes,attempts,ctx,render});
      else accept(key);
    });
  }
  render();
  const api={doc,win,ports,attempts,accepted,events,statuses,state,nodes,location,controls,ctx,render,accept,
    get last(){return statuses.at(-1)},get port(){return ports.at(-1)},get focusCalls(){return focusCalls},
    start(overrides={}){
      config={source:'canvas',min:40,max:40,mode:'auto',background:false,layout:'de',mistakes:false,errorRate:2,...overrides};
      controls.start(config);
    },
    configure(overrides){config={...config,...overrides};controls.configure(config)},
    tick(ms=300){
      now+=ms;
      const port=api.port;
      assert(port && !port.disconnected,'no live port: '+api.last?.message);
      port.onMessage.fire({kind:'tick',id:++id});
      if(!port.disconnected)assert.deepEqual(port.sent.at(-1),{kind:'ack',id});
    },
    ticks(n,ms=300){for(let i=0;i<n;i++)api.tick(ms)},
    away(){state.focused=false;doc.hidden=true;doc.activeElement=null;win.emit('blur');doc.emit('visibilitychange')},
    detach(){panelConnected=false}
  };
  return api;
}
function sample(name,fn){try{fn();console.log('PASS',name)}catch(err){console.error('FAIL',name,err);process.exitCode=1}}
for(const [mode,listen] of [['keyboard',['keypress']],['input',['input']],['auto',['input']],['auto',['keypress','input']],['auto',['keydown','keypress','input']]]){
  sample('prefix spaces, repeated letters, NBSP, umlauts, single event per glyph '+mode+' -> '+listen,()=>{
    const expected='  aaa  äÄÖü  bb  SSß!';
    const f=fixture(expected,{listen});
    f.start({mode});f.ticks(expected.length);
    assert.equal(f.accepted.join(''),expected.replaceAll('\u00a0',' '));
    assert.equal(f.attempts.length,expected.length);
    assert.equal(f.last.spaces,8);
    assert.equal(f.last.rate,40);
    f.ticks(5);
    assert.equal(f.port.disconnected,true);
    assert.equal(f.attempts.length,expected.length);
  });
}
for(const opts of [{gap:true},{noCounter:true},{clipped:true},{overwrite:true},{gap:true,overwrite:true}]){
 sample('reader configuration '+JSON.stringify(opts),()=>{
   const expected=' aaa öö üß ff';
   const f=fixture(expected,opts);
   f.start();f.ticks(expected.length);
   assert.equal(f.attempts.join(''),expected);
   assert.equal(f.accepted.join(''),expected);
   f.controls.stop();assert(f.port.disconnected);
 });
}
sample('background after foreground start preserves focus and sends only to lesson',()=>{
 const f=fixture('aaa a');
 f.start({background:true});f.tick();assert.equal(f.focusCalls,1);
 f.away();f.ticks(4);
 assert.equal(f.accepted.join(''),'aaa a');
 assert.equal(f.focusCalls,1);
 assert.equal(f.doc.activeElement,null);
 assert.equal(f.last.message,'Background');
 f.configure({background:false});assert(f.port.disconnected);
});
sample('background start and resume pause do not steal focus or skip text',()=>{
 const f=fixture('abc',{onAttempt:({key,state,accept})=>{if(state.paused&&key===' ')state.paused=false;else accept(key)}});
 f.away();f.start({background:true});f.tick();
 f.state.paused=true;f.tick();f.ticks(2);
 assert.equal(f.attempts.join(''),'a bc');assert.equal(f.accepted.join(''),'abc');
 assert.equal(f.focusCalls,0);assert.equal(f.last.spaces,0);assert.equal(f.last.sent,3);
});
sample('foreground stops when hidden',()=>{
 const f=fixture('abc');f.start();f.tick();f.away();
 assert.equal(f.last.running,false);assert(f.port.disconnected);assert.equal(f.attempts.join(''),'a');
});
sample('deterministic mistakes retry only the intended character on the next tick',()=>{
 const f=fixture('a Aö',{random:0});f.start({mistakes:true,errorRate:2});
 f.tick();assert.equal(f.attempts.join(''),'b');assert.equal(f.last.mistakes,1);assert.equal(f.accepted.length,0);
 f.tick();assert.equal(f.accepted.join(''),'a');f.tick();assert.equal(f.accepted.join(''),'a ');
 f.ticks(4);assert.equal(f.accepted.join(''),'a Aö');assert.equal(f.attempts.join(''),'ba BAaö');
 assert.equal(f.last.mistakes,3);assert.equal(f.last.spaces,1);
});
sample('stale progress does not issue more letters and times out',()=>{
 const f=fixture('aaa',{onAttempt:({render})=>render()});f.start({mode:'keyboard'});f.ticks(8);
 assert.equal(f.attempts.length,1);assert.match(f.last.message,/No progress/);assert(f.port.disconnected);
});
sample('delayed progress preserves repeated tokens',()=>{
 const f=fixture('aa',{onAttempt:()=>{}});f.start({mode:'keyboard'});f.ticks(2);
 assert.deepEqual(f.attempts,['a']);f.accept('a');f.tick();assert.deepEqual(f.attempts,['a','a']);
});
sample('unhandled space uses alternate input method once',()=>{
 const f=fixture(' a',{listen:['keypress','input'],onAttempt:({key,type,accept})=>{
  if(key!==' '||type==='input')accept(key);
 }});
 f.start({mode:'keyboard'});f.ticks(4);
 assert.deepEqual(f.attempts,[' ',' ','a']);assert.equal(f.accepted.join(''),' a');
});
sample('manual named keys and literal letters, no output duplication',()=>{
 const f=fixture('a \t\nX',{listen:['keydown']});
 f.start({source:'manual',named:true,text:'a[Space][Tab][Return]X[ArrowLeft][F7]',mode:'keyboard'});
 f.ticks(7);
 assert.deepEqual(f.attempts,['a',' ','\t','\n','X','ArrowLeft','F7']);
 assert.equal(f.last.message,'Text finished');assert(f.port.disconnected);
});
for(const [name,act] of Object.entries({
  url:f=>f.location.href+='&other=1', 'replaced textarea':f=>f.nodes.input_area={},
  'detached panel':f=>f.detach(), 'disconnected input':f=>f.nodes.input_area.isConnected=false,
  'page closed':f=>f.win.emit('pagehide'),freeze:f=>f.doc.emit('freeze'),escape:f=>f.win.emit('keydown',{key:'Escape',isTrusted:true}),
  'worker disconnect':f=>f.port.disconnect(), 'worker stop':f=>f.port.onMessage.fire({kind:'stop',reason:'Toolbar'}),
  'stop button':f=>f.controls.stop()
})){
 sample('stops for '+name+' and ignores stale ticks',()=>{
   const f=fixture('aaa');f.start();f.tick();act(f);
   f.port.onMessage.fire({kind:'tick',id:2});assert(f.port.disconnected);
   assert.equal(f.last.running,false);assert.equal(f.attempts.length,1);
 });
}
sample('rapid restart, configure and unexpected old port tick',()=>{
 const f=fixture('aaa');f.start();f.start();assert.equal(f.ports.length,1);f.tick();
 const old=f.port;f.controls.stop();f.start();f.configure({min:80,max:90,mode:'input'});
 old.onMessage.fire({kind:'tick',id:2});assert.equal(f.attempts.length,1);
 assert.deepEqual(f.port.sent.at(-1),{kind:'pace',min:80,max:90});
 f.tick();assert.equal(f.events.at(-1)[0],'input');
});
sample('manual mistakes leave punctuation and repeated spaces untouched',()=>{
 const f=fixture('a!  2B',{random:0});f.start({source:'manual',text:'a!  2B',mistakes:true,errorRate:5});
 f.ticks(9);
 assert.equal(f.accepted.join(''),'a!  2B');
 assert.equal(f.attempts.join(''),'ba!  2AB');assert.equal(f.last.mistakes,2);assert.equal(f.last.spaces,2);
});
sample('a site hint resolves a missing space',()=>{
 const f=fixture(' a');f.ctx.clearRect(0,0,600,70);f.ctx.fillText('a',0,42);
 f.start();f.tick();f.state.green=true;f.tick();f.state.green=false;f.tick();
 assert.equal(f.accepted.join(''),' a');assert.equal(f.last.spaces,1);
});
sample('unmarked whitespace, visual markers, tabs and returns',()=>{
 const f=fixture(' \t\n',{listen:['keydown']});
 f.start();for(const ch of ['␣','⇥','↵']){f.ctx.clearRect(0,0,600,70);f.ctx.fillText(ch,0,42);f.tick()}
 assert.deepEqual(f.accepted,[' ','\t','\n']);
});
sample('tab switch within settings does not cause repeated spaces when paused',()=>{
 const f=fixture('aaa',{onAttempt:({key,accept})=>{if(key!==' ')accept(key)}});
 f.start({background:true});f.tick();f.away();f.state.paused=true;f.ticks(8);
 assert.equal(f.attempts.join(''),'a ');assert.equal(f.last.sent,1);assert(f.port.disconnected);
});
sample('no duplicate letter from a repainted stalled exercise without counters',()=>{
 const f=fixture('a test',{noCounter:true,onAttempt:({render})=>render()});f.start({mode:'keyboard'});f.ticks(8);assert.equal(f.attempts.length,1);assert.equal(f.port.disconnected,true);
});
