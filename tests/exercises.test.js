const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const { setData, getExercises } = require('../exercises.js');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data', 'exercises.json'), 'utf8'));

test.beforeEach(() => setData(data));

test('getExercises("back") returns exactly the 3 back exercises', () => {
  assert.deepStrictEqual(getExercises('back'), [
    { id: 'lat-pulldown', name: 'Lat pulldown', level: 'beginner' },
    { id: 'barbell-row', name: 'Barbell row', level: 'advanced' },
    { id: 'back-extension', name: 'Back extension', level: 'beginner' },
  ]);
});

test('getExercises throws a clear error for an unknown group', () => {
  assert.throws(() => getExercises('wings'), {
    name: 'Error',
    message: 'Unknown muscle group: "wings".',
  });
});

test('getExercises does not treat inherited object keys as groups', () => {
  assert.throws(() => getExercises('constructor'), /Unknown muscle group/);
  assert.throws(() => getExercises(undefined), /Unknown muscle group/);
});

test('getExercises returns a copy, so callers cannot change the data', () => {
  getExercises('back').pop();
  assert.strictEqual(getExercises('back').length, 3);
});

test('app uses only relative paths (site is served under /Build-it/)', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length > 0);
  for (const ref of refs) assert.ok(!ref.startsWith('/'), `absolute path in index.html: ${ref}`);
  assert.ok(!app.includes("'/data/exercises.json'"));
  assert.ok(!app.includes("'/data/exercises.json'"));
});
