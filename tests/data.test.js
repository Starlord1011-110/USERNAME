const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..', 'public');
const context = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(root, 'data.js'), 'utf8'), context);

test('provides four populated camping checklists with unique items', () => {
  const state = vm.runInContext('createDefaultState()', context);
  assert.deepEqual(Object.keys(state.lists), ['pretrip', 'packing', 'arrival', 'departure']);
  const items = Object.values(state.lists).flat();
  assert.equal(new Set(items.map(item => item.id)).size, items.length);
  for (const type of ['tent', 'rv', 'car']) {
    for (const list of Object.values(state.lists)) {
      assert(list.some(item => !item.types.length || item.types.includes(type)));
    }
  }
  assert.equal(state.ordered.arrival, true);
  assert.equal(state.ordered.departure, true);
});

test('offline cache includes all referenced local app files', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const match = sw.match(/const ASSETS = (\[[\s\S]*?\]);/);
  assert(match);
  const assets = vm.runInNewContext(match[1]);
  for (const asset of assets) {
    if (asset !== './') assert(fs.existsSync(path.join(root, asset)), asset);
  }
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  for (const [, reference] of html.matchAll(/(?:src|href)="(\.\/[^"]*)"/g)) {
    assert(assets.includes(reference), `Not cached: ${reference}`);
  }
});
