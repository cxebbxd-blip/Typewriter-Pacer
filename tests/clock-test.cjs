'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname,'..','typewriter-brave/clock.js'),'utf8');
let now = 0, sequence = 0, badge = 'ON';
const timers = new Map();
function advance(ms) {
  const end = now + ms;
  while (timers.size) {
    const [id, next] = [...timers].sort((a,b)=>a[1].due-b[1].due)[0];
    if (next.due > end) break;
    timers.delete(id);
    now = Math.max(now,next.due);
    next.fn();
  }
  now = end;
}
function event(){const listeners = [];return {
  addListener(fn) {listeners.push(fn)},
  emit(...args){for(const fn of listeners)fn(...args)}
}}
const onConnect = event(), onClicked = event(), onMessage = event();
const chrome = {runtime:{onConnect, onMessage}, action:{onClicked, async setBadgeText({text}) {badge=text}}};
vm.runInNewContext(source, {chrome, URL, performance:{now:()=>now},
  setTimeout(fn,ms){timers.set(++sequence,{fn,due:now+ms});return sequence},
  clearTimeout(id){timers.delete(id)},
  Math:Object.assign(Object.create(Math),{random:()=>.25})
});
assert.equal(badge,'');
function connect(sender={}, name='tw-pacer-v3'){
  const p = {
    sender:{frameId:0,tab:{id:5},documentId:'doc-a',url:'https://edu.typewriter.at/index.php',...sender}, name,
    onMessage:event(),onDisconnect:event(), messages:[], disconnected:false,
    disconnect(){this.disconnected=true;this.onDisconnect.emit()},
    postMessage(msg){assert(!this.disconnected);this.messages.push({...msg,time:now})},
    send(kind, data){this.onMessage.emit({kind,...data})},
    start(min,max=min){this.send('start',{min,max})},
    ack(){this.send('ack',{id:this.messages.at(-1).id})}
  };
  onConnect.emit(p);
  return p;
}
for (const sender of [{frameId:1},{url:'http://edu.typewriter.at/'},{url:'invalid'},
  {url:'https://edu.typewriter.at.attacker.test/'},{url:'https://at4.typewriter.at:8443/'},
  {url:'blob:https://edu.typewriter.at/xyz'},{origin:'null'},{url:'https://user@edu.typewriter.at/'},
  {url:'https://edu.typewriter.at/index.php?r=site%2Flogin'}, {url:'https://at4.typewriter.at/test'},
  {tab:null},{tab:{id:-1}},{tab:{id:4.3}},{tab:{id:'42'}},{tab:{id:2**32}}]) assert(connect(sender).disconnected);
assert(connect({},'other').disconnected);
assert.equal(timers.size,0);

for (const [min,max,expected] of [[40,40,40],[29,29,29],[120,120,120],[0,0,29],[190,190,120],[30,70,40]]) {
  const p=connect();
  const zero=now;
  p.start(min,max);
  assert.equal(badge,'ON');
  assert.deepEqual(p.messages[0],{kind:'tick',id:1,time:zero});
  for(let n=1;n<=100;n++) {
    advance(32);
    p.ack();
    p.ack();
    const at=zero+Math.ceil(n*12000/expected);
    advance(at-now);
    assert.equal(p.messages.length,n+1);
    assert(Math.abs(p.messages.at(-1).time - at)<=1);
  }
  console.log(expected+' WPM nominal, '+(1200000/(now-zero)).toFixed(3)+' measured, including 32 ms ACK time');
  p.send('stop');
  assert(p.disconnected);
  assert.equal(timers.size,0);
  assert.equal(badge,'');
}
const p=connect({url:'https://at4.typewriter.at/lesson'});
p.start(40);
p.send('start',{min:120,max:120});
p.send('ack',{id:100});
advance(1000);
assert.equal(p.messages.length,1);
p.ack();
advance(119);
assert.equal(p.messages.length,1);
advance(1);
assert.equal(p.messages.length,2);
p.ack();
advance(20);
p.send('pace',{min:120,max:120});
advance(80);
assert.equal(p.messages.length,3);
p.send('pace',{min:40,max:40});
p.ack();
advance(299);
assert.equal(p.messages.length,3);
advance(1);
assert.equal(p.messages.length,4);
p.ack();
now += 2050; // Late timer. No queued burst allowed.
advance(0);
assert.equal(p.messages.length,5);
p.ack();
advance(284);
assert.equal(p.messages.length,5);
advance(1);
assert.equal(p.messages.length,6);

const q=connect();
q.start(40);
assert.equal(p.messages.at(-1).kind,'stop');
assert.match(p.messages.at(-1).reason,/another lesson/);
assert(p.disconnected);
assert.equal(badge,'ON');
p.send('ack',{id:6});
q.ack();
advance(300);
assert.equal(p.messages.length,7);
assert.equal(q.messages.length,2);
onClicked.emit({id:987});
assert(q.disconnected);
assert.match(q.messages.at(-1).reason,/toolbar/);
assert.equal(badge,'');
assert.equal(timers.size,0);

const r=connect();r.start(120);r.ack();r.disconnect();advance(10000);
assert.equal(r.messages.length,1);
assert.equal(badge,'');
assert.equal(timers.size,0);
const slow=connect();slow.start(29);advance(8000);
assert.equal(slow.messages.length,2);
assert.equal(slow.messages.at(-1).kind,'stop');
assert(slow.disconnected);
assert.equal(badge,'');
const noStart=connect();advance(5000);assert(noStart.disconnected);
const broken=connect();broken.postMessage=()=>{throw Error('closed')};broken.start(40);
assert(broken.disconnected);
assert.equal(badge,'');
assert.equal(timers.size,0);
console.log('PASS: origins, timing, live pace, late ACKs, stalled timers, cross-tab supersession, toolbar stop, disconnects, timeouts and send failure');

// Each fixture mimics a top-level document with the extension content script.
const base='https://edu.typewriter.at/index.php?r=typewriter/';
const first=base+'startPractise&id=100', second=base+'startPractise&id=101';
const listing=base+'practise&Level_page=2', results=base+'results&id=100';
const defaultData={phase:'lesson',previous:first,visited:[first],nextUrl:''};
function claim(url=second, sender={}){
  let result;
  const from={tab:{id:5},frameId:0,documentId:'doc-b',url,...sender};
  onMessage.emit({kind:'claimNext'},from,response=>{result=structuredClone(response)});
  assert.notEqual(result,undefined);
  return result;
}
function prepare(port,overrides={},expected=true){
  const msg={...defaultData,target:second,...overrides};
  port.send('prepareNext',msg);
  assert.deepEqual(port.messages.at(-1),{kind:'prepared',ok:expected,time:now});
}
function started(url=first) {
  const port=connect({url});
  port.start(40);
  return port;
}
function navigate(overrides={},url=first){
  const port=started(url);
  prepare(port,overrides);
  port.disconnect();
  assert.equal(badge,'');
}
assert.equal(claim(),null);
const pending=connect();
prepare(pending,{},false);
pending.disconnect();
assert.equal(claim(),null);
navigate({target:second+'#top'});
for(const from of [{frameId:1},{tab:{id:6}},{tab:{}},{tab:{id:-1}},{documentId:'doc-a'},{documentId:undefined}]){
  assert.equal(claim(second,from),null);
}
assert.deepEqual(claim('https://edu.typewriter.at/index.php?id=101&r=typewriter%2fstartPractise#bottom'),defaultData);
assert.equal(claim(),null);
assert.equal(timers.size,0);
navigate({target:second+'&key=value%20with%20spaces'});
assert.deepEqual(claim(second+'&key=value+with+spaces'),defaultData);
navigate({target:first});
assert.deepEqual(claim(first),defaultData);
navigate({target:'',phase:'results',nextUrl:second});
assert.deepEqual(claim(results),{...defaultData,phase:'results',nextUrl:second});
navigate({target:listing,phase:'listing'},results);
assert.deepEqual(claim(listing),{...defaultData,phase:'listing'});
const rows=[first,'after-last-row',base+'practise'];
navigate({target:listing,phase:'listing',visited:rows},base+'practise');
assert.deepEqual(claim(listing),{...defaultData,phase:'listing',visited:rows});
navigate({},listing);
assert.deepEqual(claim(),defaultData);
const visited = Array.from({length:300},(_,i)=>base+'startPractise&id='+i);
navigate({visited});
assert.deepEqual(claim(),{...defaultData,visited});
const otherOrigin=second.replace('edu.','at4.');
const disallowed=[otherOrigin,'/index.php','ftp://edu.typewriter.at/','https://edu.typewriter.at.invalid/',
  'http://edu.typewriter.at/','https://usr:pwd@edu.typewriter.at/','https://:pwd@edu.typewriter.at/',
  'https://edu.typewriter.at:8443/', 'https://edu.typewriter.at/Lo%67in', base+'start%54est',
  base+'startPractice&mode=exam', base+'startPr%C3%BCfung', base+'startPractice&test=1',
  base+'startPractice&next=site%2FLogin',base+'a'.repeat(4097)];
for(const link of disallowed){
  const port=started();
  for(const invalid of [{target:link},{previous:link},{visited:[link]},{nextUrl:link}]){
    prepare(port,invalid,false);
  }
  port.disconnect();
  assert.equal(claim(),null);
  navigate({target:''});
  assert.equal(claim(link),null);
  assert.equal(claim(),null);
}
for(const invalid of [{phase:'other'},{phase:null},{target:undefined},{target:5},{target:'after-last-row'},{previous:''},
  {visited:'x'},{visited:null},{visited:[...visited,second]},{visited:[42]},{nextUrl:null}]){
  const port=started();
  prepare(port);
  prepare(port,invalid,false);
  port.disconnect();
  assert.equal(claim(),null);
}
for(const bad of [first,second+'&extra=1',second.replace('id=101','id=201'),otherOrigin]){
  navigate();
  assert.equal(claim(bad),null);
  assert.equal(claim(),null);
}
navigate();
assert.equal(claim(second,{origin:'https://at4.typewriter.at'}),null);
assert.equal(claim(),null);
navigate();
advance(24999);
assert.deepEqual(claim(),defaultData);
navigate();
advance(25000);
assert.equal(claim(),null);
navigate();
now+=25001; // Worker was suspended long enough for the timer callback to be stale.
assert.equal(claim(),null);
assert.equal(timers.size,0);
for(const command of ['stop','cancelNext','toolbar','toolbarAfterDisconnect','newRun','newRunAfterDisconnect']){
  const port=started();
  prepare(port);
  if(command.endsWith('AfterDisconnect'))port.disconnect();
  if(command.startsWith('toolbar'))onClicked.emit({id:1});
  else if(command.startsWith('newRun'))started(second).send('stop');
  else port.send(command);
  port.disconnect();
  assert.equal(claim(),null,command);
  assert.equal(timers.size,0);
}
const stalled=started();
prepare(stalled);
advance(8000);
assert.equal(stalled.disconnected,true);
assert.equal(claim(),null);
const failure=started();
failure.postMessage=()=>{throw Error('closed')};
failure.send('prepareNext',{target:second,...defaultData});
assert(failure.disconnected);
assert.equal(claim(),null);
assert.equal(timers.size,0);
console.log('PASS: single-use navigation, 300 entries, canonical links, route validation, origin and tab isolation, expiry and cancellation');
