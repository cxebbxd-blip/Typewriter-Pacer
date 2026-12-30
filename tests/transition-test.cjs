// Run the worker, storage, navigation and lesson scripts across simulated page loads.
'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const {node,anchor,control,modal,table,area,Element} = require('./test-dom.cjs');
const source = file => fs.readFileSync(path.join(__dirname,'..','typewriter-brave',file+'.js'),'utf8');
const base = 'https://at4.typewriter.at/index.php?r=';
const lesson = id => base+'typewriter/startPractise&id='+id;
const list = base+'typewriter/practise';
const event = () => {
  const listeners = [];
  return {addListener(f){listeners.push(f)}, emit(...args){for (const f of listeners) f(...args)}};
};
function browser() {
  const onConnect=event(), onMessage=event(), onClicked=event(), timers=new Map(), local={};
  let now=0, serial=0, badge;
  const performance = {now:()=>now};
  vm.runInNewContext(source('clock'), {
    URL,performance,chrome:{runtime:{onConnect,onMessage},action:{onClicked,async setBadgeText({text}){badge=text}}},
    setTimeout(fn,ms){timers.set(++serial,{fn,at:now+ms});return serial},
    clearTimeout(id){timers.delete(id)}
  });
  function run(ms) {
    const end = now+ms;
    while(timers.size) {
      const [id,task] = [...timers].sort((a,b)=>a[1].at-b[1].at)[0];
      if(task.at>end) break;
      timers.delete(id); now=task.at; task.fn();
    }
    now=end;
  }
  async function page(url, {text='ab',children=[],tab=5,noLesson=false}={}) {
    const location=new URL(url);
    const sender={documentId:'page'+ ++serial,frameId:0,tab:{id:tab},url,origin:location.origin};
    const runtime={
      sendMessage(msg){let reply;onMessage.emit(msg,sender,data=>{reply=data});return reply},
      connect({name}){
        const server={sender,name,onMessage:event(),onDisconnect:event()};
        const client={onMessage:event(),onDisconnect:event()};
        let closed=false;
        client.disconnect=server.disconnect=()=>{
          if (closed) return;
          closed=true; server.onDisconnect.emit(); client.onDisconnect.emit();
        };
        client.postMessage=msg=>server.onMessage.emit(msg);
        server.postMessage=msg=>client.onMessage.emit(msg);
        onConnect.emit(server);
        return client;
      }
    };
    const input=area(), canvas=node('canvas'), remaining=node('span',String(text.length));
    const right=node('span','0',{id:'amountRight'});
    const attempts=[], states=[], handlers={};
    const lessonNodes=noLesson ? [] : [input,canvas,right,node('div','',{id:'charsRemaining'},[remaining])];
    const body=node('body','',{},[...lessonNodes,...children]);
    const document=node('document','',{},[body]);
    for (const n of document.descendants()) {
      n.page=location; n.isConnected=true; n.clicks=0; n.click=()=>n.clicks++;
    }
    input.focus=()=>{};
    let index=0, answer;
    canvas.addEventListener=(name,fn)=>{answer=fn};
    canvas.removeEventListener=()=>{};
    canvas.dispatchEvent=()=>{if(index<text.length)answer({detail:JSON.stringify({char:text[index],seq:index,preview:text.slice(index)})})};
    const window={addEventListener(name,fn){handlers[name]=fn}};
    Object.assign(document,{body,hidden:false,hasFocus:()=>true,addEventListener:window.addEventListener});
    let actions, editing=false, settings;
    const ctx=vm.createContext({
      window,document,location,URL,performance,queueMicrotask,Event,HTMLTextAreaElement:Element,
      getComputedStyle:()=>({visibility:'visible'}),
      chrome:{runtime,storage:{local:{get:async()=>local,set:async data=>Object.assign(local,data)}}},
      TWKeys:{parse:t=>Array.from(t),send(field,key){
        assert.equal(field,input);attempts.push(key);
        if(key===text[index])index++;
        remaining.text=String(text.length-index);right.text=String(index);
        return true;
      }},
      TWPanel:{mount(callbacks,config){
        actions=callbacks;
        settings={min:40,max:40,background:true,source:'auto',autoNext:true,mode:'auto',layout:'de',...config};
        return {settings:()=>settings,connected:()=>true,editing:()=>editing,update:s=>states.push(s),notice(){}};
      }}
    });
    for(const file of ['preferences','next','advance','lesson'])vm.runInContext(source(file),ctx);
    await new Promise(resolve=>setImmediate(resolve));
    return {attempts,states,remaining,settings,get last(){return states.at(-1)},
      start:()=>actions.start(settings),stop:()=>actions.stop(),close:()=>handlers.pagehide(),
      edit:v=>{editing=v},save:async patch=>{
        Object.assign(settings,patch);actions.configure(settings);await ctx.TWPreferences.flush();
      }};
  }
  return {run,page,local,get badge(){return badge},stop:()=>onClicked.emit()};
}
const results = (name='Geschafft!') => {
  const next=anchor('Nächste Übung',lesson(9)), dialog=modal(name,next);
  dialog.attrs.hidden=true;
  return {next,dialog};
};
test('settings persist without manual text or an automatic run on reload',async()=>{
  const b=browser(), a=await b.page(lesson(6));
  await a.save({min:29,max:40,layout:'ch',mistakes:true,errorRate:4,text:'private',autoNext:false});
  a.close();
  const p=await b.page(lesson(6));
  assert.equal(p.settings.layout,'ch');assert.equal(p.settings.min,29);
  assert.equal(p.settings.autoNext,false);assert.equal(p.settings.errorRate,4);
  assert(!JSON.stringify(b.local).includes('private'));
  b.run(1500);assert.equal(b.badge,'');assert.deepEqual(p.attempts,[]);
});
test('finish, count down, follow one link, start once, and type again in the same tab',async()=>{
  const b=browser(),{next,dialog}=results(), p=await b.page(lesson(6),{children:[dialog]});
  await p.save({layout:'ch'});
  p.start(); b.run(600);assert.deepEqual(p.attempts,['a','b']);
  delete dialog.attrs.hidden;b.run(300);assert.equal(p.last.countdown,3);
  b.run(2999);assert.equal(next.clicks,0);
  b.run(601);assert.equal(next.clicks,1);
  p.close();
  const button=control('Start'), start=modal('Achtung! Fertig! Drücke eine beliebige Taste zum Starten',button);
  const other=await b.page(lesson(9),{tab:4});
  assert(!other.last);
  const q=await b.page(lesson(9),{text:'xy',children:[start]});
  assert.equal(button.clicks,1);assert.equal(q.settings.layout,'ch');
  b.run(600);assert.equal(button.clicks,1);assert.deepEqual(q.attempts,[]);
  start.attrs.hidden=true;b.run(600);assert.deepEqual(q.attempts,['x']);
  b.stop();b.run(2000);assert.deepEqual(q.attempts,['x']);
});
for(const action of ['Stop','toolbar','disable','failure','changed destination','settings open']){
  test(action+' prevents a pending jump',async()=>{
    const b=browser(), {next,dialog}=results(), p=await b.page(lesson(6),{children:[dialog]});
    p.start();b.run(600);delete dialog.attrs.hidden;b.run(1800);
    assert(p.last.countdown);
    if(action==='Stop')p.stop();
    if(action==='toolbar')b.stop();
    if(action==='disable')await p.save({autoNext:false});
    if(action==='failure')dialog.text='Leider nicht bestanden';
    if(action==='changed destination')next.attrs.href='https://example.org/';
    if(action==='settings open')p.edit(true);
    b.run(16000);assert.equal(next.clicks,0);
    p.close();const q=await b.page(lesson(9));assert.equal(q.last,undefined);
  });
}
test('result redirect through practice list follows the row after the completed exercise',async()=>{
  const b=browser(), p=await b.page(lesson(6));
  p.start();b.run(600);p.close();
  const menu=anchor('Üben',list);
  const r=await b.page(base+'typewriter/results',{noLesson:true,children:[modal('Übung abgeschlossen.'),menu]});
  b.run(2100);assert.equal(menu.clicks,1);r.close();
  const row=anchor('Übung starten!',lesson(3));
  const l=await b.page(list,{noLesson:true,children:[table(anchor('Übung starten!',lesson(6)),row)]});
  b.run(3600);assert.equal(row.clicks,1);l.close();
  const q=await b.page(lesson(3),{text:'yx'});
  b.run(300);assert.deepEqual(q.attempts,['y']);
});
test('a reload near the last character cannot start the same lesson again',async()=>{
  const b=browser(), p=await b.page(lesson(6));
  p.start();b.run(600);p.close();
  const q=await b.page(lesson(6));b.run(14000);
  assert.deepEqual(q.attempts,[]);assert.equal(b.badge,'');
});
test('manual source and a disabled preference suppress advancement',async()=>{
  for (const config of [{source:'manual',text:'ab'},{autoNext:false}]) {
    const b=browser(),{next,dialog}=results(),p=await b.page(lesson(6),{children:[dialog]});
    await p.save(config);p.start();b.run(600);delete dialog.attrs.hidden;
    b.run(6000);assert.equal(next.clicks,0);assert.equal(b.badge,'');
  }
});
