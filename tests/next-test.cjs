// Unit tests for the navigation logic. These run without a browser, network or packages.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {test} = require('node:test');
const script = new vm.Script(fs.readFileSync(path.join(__dirname,'..', 'typewriter-brave', 'next.js'), 'utf8'));
const origin = 'https://at4.typewriter.at';
const lesson = id => origin+'/index.php?r=typewriter/startPractise&id='+id;
const first = lesson(41), next = lesson(600), other = lesson(102);
const list = origin+'/index.php?r=typewriter/practise', page2 = list+'&Level_page=2';
const overview = origin+'/index.php?r=user/overview';

const {node,anchor,control,modal,main,table,area} = require('./test-dom.cjs');
function fixture(url,...children) {
  const document=node('document','',{},[node('body','',{},children)]);
  document.body=document.children[0];
  const location=new URL(url);
  for(const n of document.descendants())n.page=location;
  const ctx=vm.createContext({document,location,URL,getComputedStyle:n=>({visibility:n.attrs.visibility||'visible'})});
  script.runInContext(ctx);
  return ctx.TWNext;
}
function check(action, node, target, phase='lesson') {
  assert.ok(action,'Expected one navigation');
  assert.equal(action.node,node);
  assert.equal(action.target,target);
  assert.equal(action.phase,phase);
}

test('German and English results choose the visible next lesson',()=>{
  for(const [message,label] of [
    ['Übung abgeschlossen.','Nächste Übung'],
    ['Geschafft!','Naechste Lektion'],
    ['Gratuliere!','Zur nächsten Lektion'],
    ['Lektion ist beendet','Na\u0308chstes   Level'],
    ['Exercise finished','Next exercise'],
    ['Lesson complete','Next lesson'],
    ['You passed!','Lesson 3 start'],
    ['Results','Next practice']
  ]){
    const link=anchor(label,next);
    const ui=fixture(first,main(message,link));
    const result=ui.result();
    assert(result.complete && !result.blocked && result.hasNext,label);
    check(ui.findNext(result,first,[]),link,ui.canonical(next));
  }
});
test('visible modal wins over background links, last open dialog wins',()=>{
  const button=control('',{'aria-label':'Nächste Übung'});
  const ui=fixture(first,main('Congratulations',anchor('Next lesson',other)),
    modal('Result',anchor('Next lesson',next)),node('dialog','',{open:true},[button]),
    node('div','',{role:'dialog',hidden:true},[control('Next lesson')]));
  assert.equal(ui.dialogs().length,2);
  assert(ui.result().modal);
  check(ui.findNext(ui.result(),first,[]),button,'');
});
test('image, title, submit value and generic continuation with an explicit lesson link',()=>{
  for(const button of [
    node('a','',{href:next},[node('img','',{alt:'Nächste Übung'})]),
    anchor('',next,{title:'Next lesson'}),
    node('input','',{type:'submit',value:'Next exercise'}),
    anchor('Weiter »',next),anchor('Continue',next)
  ]){
    const ui=fixture(first,modal('Congratulations',button));
    check(ui.findNext(ui.result(),first,[]),button,button.tag==='input'?'':ui.canonical(next));
  }
});
test('failed results never continue, including when confirmation was separately observed',()=>{
  for(const message of ['Übung nicht bestanden','Fehlgeschlagen','Nicht gespeichert','Noch einmal versuchen',
    'Leider nicht geschafft','Test starten','Prüfung beginnen','Exam start','Save error','Session expired',
    'Lesson failed','Try again','You did not pass','Übung nicht abgeschlossen',
    'You did not complete this lesson','Lesson incomplete','You must repeat this exercise']){
    const ui=fixture(first,modal(message,anchor('Next lesson',next)));
    const result=ui.result(true);
    assert(result.blocked,message);
    assert.equal(ui.findNext(result,first,[]),null);
  }
});
test('no completion, no choice, and multiple different choices stop',()=>{
  for(const root of [main('In progress',anchor('Next exercise',next)),main('You passed!'),
    modal('Congratulations',anchor('Next lesson',next),anchor('Next lesson',other)),
    modal('Congratulations',control('Next lesson'),control('Next exercise')),
    modal('Congratulations',control('Continue')),modal('Congratulations',anchor('Continue',overview))]){
    const ui=fixture(first,root);
    assert.equal(ui.findNext(ui.result(),first,[]),null);
  }
  const single=anchor('Next lesson',next);
  const ui=fixture(first,main('You passed!',single,anchor('Next exercise',next+'#same')));
  check(ui.findNext(ui.result(),first,[]),single,ui.canonical(next));
});
test('hidden, disabled, other-window, download, retry and non-lesson controls are ignored',()=>{
  const invalid=[
    ...[{disabled:true},{display:'none'},{visibility:'hidden'},{target:'_blank'},{download:''},
      {hidden:true},{'aria-disabled':'true'},{'aria-hidden':'true'},{class:'btn disabled'}].map(a=>anchor('Next lesson',other,a)),
    node('div','',{inert:true},[anchor('Next lesson',other)]),
    anchor('Next exercise · Repeat',other),anchor('Next exercise · Test',other),
    anchor('Next exercise',overview),anchor('Next lesson',list),
    anchor('Next lesson','javascript:void(0)'),anchor('Next lesson','data:text/plain,abc'),
    anchor('Next lesson','https://edu.typewriter.at/index.php?r=typewriter/startPractise&id=2'),
    anchor('Next lesson','/index.php?r=typewriter/startTest')];
  for(const link of invalid){
    const ui=fixture(first,modal('Congratulations',link));
    assert.equal(ui.findNext(ui.result(),first,[]),null);
  }
});
test('previously visited practice IDs are not repeated, even with different query parameters',()=>{
  for(const route of [first,first+'&x=1',first.replace('startPractise','startPractice')]) {
    const ui=fixture(first,modal('Congratulations',anchor('Next exercise',route)));
    assert.equal(ui.findNext(ui.result(),first,[ui.canonical(first)]),null);
  }
});
test('practice result falls back to one visible list and follows displayed table order',()=>{
  const menu=anchor('Üben',list);
  const ui=fixture(first,menu,modal('Lektion beendet'));
  const visited=[ui.canonical(first)];
  check(ui.findNext(ui.result(),first,visited),menu,ui.canonical(list),'listing');
  const entry=anchor('Übung starten!',other);
  const page=fixture(list,anchor('Outside the table',next),table(
    anchor('Übung starten!',first),anchor('Hidden entry',next,{hidden:true}),entry,anchor('Übung starten!',next)));
  check(page.listing(first,visited),entry,page.canonical(other));
  assert.equal(page.listing(first,[...visited,page.canonical(other)]),null);
  assert.equal(page.listing(next,visited),null);
  assert.equal(page.listing(overview,visited),null);
});
test('list follows enabled pagination, marks an end row, and avoids a loop',()=>{
  for(const label of ['Nächste >','Next »','Naechste ›']){
    const pager=anchor(label,page2);
    const page=fixture(list,table(anchor('Übung starten!',first)),pager);
    const seen=[page.canonical(first),page.canonical(list)];
    const step=page.listing(first,seen);
    check(step,pager,page.canonical(page2),'listing');
    assert.equal(step.afterLast,true);
    assert.equal(page.listing(first,[...seen,page.canonical(page2)]),null);
    const row=anchor('Übung starten!',other);
    const more=fixture(page2,table(row,anchor('Übung starten!',next)));
    assert.equal(more.listing(first,seen),null);
    check(more.listing(first,[...seen,'after-last-row',page.canonical(page2)]),row,page.canonical(other));
  }
  const disabled=fixture(list,table(anchor('Start',first)),anchor('Next >',page2,{class:'disabled'}));
  assert.equal(disabled.listing(first,[]),null);
  const earlier=fixture(list,table(anchor('Start',other)),anchor('Next >',page2));
  const scan=earlier.listing(first,[]);
  assert.equal(scan.phase,'listing');
  assert(!scan.afterLast);
});
test('signed-in overview link is a results transition, never a lesson link',()=>{
  const from=origin+'/index.php?r=typewriter/startLevel';
  const button=anchor('Übersicht',overview);
  const ui=fixture(from,modal('Glückwunsch!',button));
  check(ui.findNext(ui.result(),from,[]),button,ui.canonical(overview),'results');
});
test('unique Start button needs a typing area and a visible matching dialog',()=>{
  for(const [label,button] of [
    ['Achtung! Fertig! ... Drücke eine beliebige Taste zum Starten',control('Start')],
    ['Ready... set!',node('input','',{type:'button',value:'Begin'})],
    ['Press any key',node('div','Start',{role:'button'})],
    ['Lektion starten',control('Los!')]
  ]){
    const ui=fixture(next,area(),modal(label,button,control('Abbrechen'),control('Start',{disabled:true})));
    assert.equal(ui.startButton(),button);
  }
  for(const nodes of [[modal('Press any key',control('Start'))],
    [area(),main('Press any key',control('Start'))],
    [area(),modal('Privacy choices',control('Start'))],
    [area(),modal('Prüfung: Drücke eine beliebige Taste zum Starten',control('Start'))],
    [area(),modal('Exam · Press any key',control('Start'))],
    [area(),modal('Press any key',control('Start',{hidden:true}))],
    [area(),modal('Press any key',control('Start'),control('Begin'))]]){
    assert.equal(fixture(next,...nodes).startButton(),null);
  }
});
test('URL checks keep origin, credentials, route, query encoding and hashes distinct',()=>{
  const ui=fixture(first);
  assert.equal(ui.canonical('?id=41&r=typewriter%2fstartPractise#one'),ui.canonical(first));
  assert.equal(ui.canonical('?q=a%20b&x=3'),ui.canonical('?x=3&q=a+b'));
  assert(ui.isPractice(first));
  assert(ui.isPractice('?r=typewriter%2FstartPractice&id=3'));
  assert(ui.isList('/typewriter/practise/'));
  assert(ui.isList(page2));
  assert(!ui.isList(next));
  for(const invalid of ['http://at4.typewriter.at/','//other.invalid/','https://at4.typewriter.at.invalid/',
    'https://usr:pwd@at4.typewriter.at/','https://at4.typewriter.at:8443/','data:text/plain,abc',
    'javascript:void(0)','https://[bad']){
    assert.equal(ui.canonical(invalid),'');assert(ui.unsafe(invalid));
  }
  for(const route of [undefined,null,'','/%6Cogin','/typewriter/%74est',
    '?r=site/Login','?r=typewriter%2Fstart%54est','?r=typewriter/practise&action=delete',
    '?r=typewriter/start&mode=exam','?r=typewriter/start&pr%C3%BCfung=1']){
    assert(ui.unsafe(route),'Expected unsafe route '+String(route));
  }
  assert(!ui.unsafe(first));assert(!ui.unsafe(list));
});
test('remaining count distinguishes zero from no result and accepts grouping separators',()=>{
  assert.equal(fixture(next).remaining(),null);
  for(const [raw,count] of [['0',0],['1.234',1234],['1’500',1500],['2 300',2300],['—',null],['-1',null]]){
    assert.equal(fixture(next,node('div','Remaining',{id:'charsRemaining'},[node('span',raw)])).remaining(),count);
  }
});
