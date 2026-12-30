const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const { setData, getExercises } = require('../exercises.js');
const raw = fs.readFileSync(path.join(root, 'data', 'exercises.json'), 'utf8');
const data = JSON.parse(raw);

const EXPECTED = {
  back: {
    views: ['back'],
    exercises: [
      { id: 'lat-pulldown', name: 'Lat pulldown', level: 'beginner' },
      { id: 'barbell-row', name: 'Barbell row', level: 'advanced' },
      { id: 'back-extension', name: 'Back extension', level: 'beginner' },
    ],
  },
  legs: {
    views: ['front', 'back'],
    exercises: [
      { id: 'machine-leg-extension', name: 'Machine leg extension', level: 'beginner' },
      { id: 'squat', name: 'Squat', level: 'advanced' },
      { id: 'lunges', name: 'Lunges', level: 'beginner' },
    ],
  },
  chest: {
    views: ['front'],
    exercises: [
      { id: 'bench-press', name: 'Bench press', level: 'advanced' },
      { id: 'incline-dumbbell-press', name: 'Incline dumbbell press', level: 'advanced' },
      { id: 'machine-chest-press', name: 'Machine chest press', level: 'beginner' },
    ],
  },
  biceps: {
    views: ['front'],
    exercises: [
      { id: 'seated-dumbbell-curl', name: 'Seated dumbbell curl', level: 'beginner' },
      { id: 'barbell-curl', name: 'Barbell curl', level: 'advanced' },
      { id: 'dumbbell-hammer-curl', name: 'Dumbbell hammer curl', level: 'beginner' },
    ],
  },
  triceps: {
    views: ['back'],
    exercises: [
      { id: 'cable-pushdown-v-bar', name: 'Cable pushdown with V-bar', level: 'beginner' },
      { id: 'overhead-dumbbell-triceps-extension', name: 'Overhead dumbbell triceps extension', level: 'advanced' },
      { id: 'close-grip-bench-press', name: 'Close-grip bench press', level: 'advanced' },
    ],
  },
  abs: {
    views: ['front'],
    exercises: [
      { id: 'crunches', name: 'Crunches', level: 'beginner' },
      { id: 'russian-twist', name: 'Russian twist', level: 'advanced' },
      { id: 'plank', name: 'Plank', level: 'beginner' },
    ],
  },
};

test.beforeEach(() => setData(data));

test('data has exactly the 6 muscle groups', () => {
  assert.deepStrictEqual(Object.keys(data.groups).sort(), Object.keys(EXPECTED).sort());
});

for (const [group, expected] of Object.entries(EXPECTED)) {
  test(`getExercises("${group}") returns exactly its 3 exercises`, () => {
    assert.deepStrictEqual(getExercises(group), expected.exercises);
  });

  test(`group "${group}" is clickable on views ${expected.views.join(', ')}`, () => {
    assert.deepStrictEqual(data.groups[group].views, expected.views);
  });
}

test('there are 18 exercises in total, each in one group only', () => {
  const ids = Object.keys(EXPECTED).flatMap((g) => getExercises(g).map((ex) => ex.id));
  assert.strictEqual(ids.length, 18);
  assert.strictEqual(new Set(ids).size, 18);
});

test('every exercise has exactly one level: beginner or advanced', () => {
  for (const group of Object.keys(data.groups)) {
    for (const ex of getExercises(group)) {
      assert.strictEqual(typeof ex.level, 'string', `${ex.id} level must be a single string`);
      assert.ok(['beginner', 'advanced'].includes(ex.level), `${ex.id} has level ${ex.level}`);
    }
  }
});

test('every exercise id is English kebab-case', () => {
  for (const group of Object.keys(data.groups)) {
    for (const ex of getExercises(group)) {
      assert.match(ex.id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  }
});

test('data and page contain no Hebrew text, and the page is lang="en"', () => {
  const hebrew = /[\u0590-\u05FF]/;
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.ok(!hebrew.test(raw), 'data/exercises.json contains Hebrew');
  assert.ok(!hebrew.test(html), 'index.html contains Hebrew');
  assert.ok(!hebrew.test(app), 'app.js contains Hebrew');
  assert.match(html, /<html[^>]*\slang="en"/);
  assert.ok(!/dir="rtl"/.test(html), 'index.html still uses right-to-left direction');
});
