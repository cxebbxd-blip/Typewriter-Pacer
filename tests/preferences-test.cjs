'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname,'..', 'typewriter-brave/preferences.js'), 'utf8');
const key = 'twPacerPreferences';
const turn = () => new Promise(resolve => setImmediate(resolve));

function mount(local) {
  const context = {chrome: {storage: {local}}};
  vm.runInNewContext(src, context);
  return context.TWPreferences;
}

async function test() {
  const records = {};
  const local = {
    async get(name) { assert.equal(name, key); return records; },
    async set(data) {
      assert.deepEqual(Object.keys(data), [key]);
      records[key] = {...data[key]};
    }
  };
  const api = mount(local);
  assert.equal(await api.flush(), undefined);
  assert.deepEqual({...await api.load()}, {});
  const prefs = {
    min:29, max:120, layout:'ch', mode:'keyboard', source:'manual',
    background:false, autoNext:false, mistakes:false, errorRate:10, named:false
  };
  const privateData = {
    text:'private text', message:'typing', running:true, history:['abc'],
    last:'x', url:'https://example.test/lesson', sent:144, spaces:18
  };
  const config = {...prefs, ...privateData};
  const write = api.save(config);
  config.layout = 'us';
  assert.equal(write, api.flush());
  assert.equal(await write, undefined);
  assert.deepEqual(records[key], prefs);
  Object.assign(records[key], privateData);
  const loaded = await mount(local).load();
  assert.deepEqual({...loaded}, prefs);
  loaded.min = 42;
  assert.equal(records[key].min, 29);

  for (const bad of [undefined, null, false, 'invalid', [], {
    min:80, max:30, layout:'DE', source:'arbitrary', mode:'false', errorRate:11,
    named:0, mistakes:null, background:'no', autoNext:'true'
  }, {min:28,max:120,errorRate:0}, {min:40,max:121,errorRate:2.5},
    {min:40.5,max:41}, {min:'40',max:40}, {min:60}, {max:30},
    Object.create(prefs)]) {
    records[key] = bad;
    assert.deepEqual({...await api.load()}, {});
    await api.save(bad);
    assert.deepEqual(records[key], {});
  }
  for (const [layout, mode, source] of [['de','auto','auto'], ['us','input','manual']]) {
    const expected = {min:40, max:40, errorRate:1, layout, mode, source,
      background:true, autoNext:true, mistakes:true, named:true};
    await api.save(expected);
    assert.deepEqual({...await api.load()}, expected);
  }
  records[key] = {layout:'ch', mode:'invalid', max:29, min:40, background:false};
  assert.deepEqual({...await api.load()}, {layout:'ch', background:false});
  await assert.rejects(mount({get:async () => { throw Error('storage read failed'); }}).load(), /read failed/);

  const pending = [];
  const queued = mount({set(data) {
    return new Promise((resolve, reject) => pending.push({resolve,reject,data:data[key]}));
  }});
  const a = queued.save({layout:'de'});
  const b = queued.save({layout:'ch'});
  const c = queued.save({layout:'us'});
  assert.equal(queued.flush(), c);
  await turn();
  assert.equal(pending.length, 1);
  pending[0].resolve();
  await a;
  await turn();
  assert.equal(pending.length, 2);
  pending[1].reject(Error('write failed'));
  await assert.rejects(b, /write failed/);
  await turn();
  assert.deepEqual(pending.map(job => job.data.layout), ['de','ch','us']);
  pending[2].resolve();
  await queued.flush();
  const latest = queued.save({min:40,max:40});
  await turn();
  pending[3].reject(Error('quota'));
  await assert.rejects(latest, /quota/);
  await assert.rejects(queued.flush(), /quota/);
  const retry = queued.save({autoNext:false});
  await turn();
  pending[4].resolve();
  await retry;
  assert.equal(await queued.flush(), undefined);
  console.log('PASS preference validation, no lesson data, reload, sequential writes, flush, failures and retries.');
}
test().catch(error => { console.error(error); process.exitCode = 1; });
