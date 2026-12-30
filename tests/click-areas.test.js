// Click areas: one per muscle group in each of its views, built from data/exercises.json.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const appSource = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const readData = () => JSON.parse(fs.readFileSync(path.join(root, 'data', 'exercises.json'), 'utf8'));
// Correct answers (read only): view -> muscle -> exercise ids.
const expected = JSON.parse(fs.readFileSync(path.join(root, 'checks', 'expected_mapping.json'), 'utf8'));
const Exercises = require('../exercises.js');

// Minimal fake DOM element: enough for app.js.
function fakeElement(tag, dataset = {}) {
  const listeners = {};
  const classes = new Set();
  return {
    tagName: tag,
    dataset,
    textContent: '',
    children: [],
    classList: {
      toggle(name, on) { if (on) classes.add(name); else classes.delete(name); },
      remove(name) { classes.delete(name); },
      contains(name) { return classes.has(name); },
    },
    replaceChildren(...kids) { this.children = kids; },
    append(...kids) { this.children.push(...kids); },
    appendChild(kid) { this.children.push(kid); return kid; },
    addEventListener(type, fn) { listeners[type] = fn; },
    click() { listeners.click(); },
  };
}

// Start app.js with two empty view boxes, like index.html. Data loads from `data`.
async function startApp(data) {
  const message = fakeElement('p');
  const list = fakeElement('ul');
  const boxes = { front: fakeElement('section', { view: 'front' }), back: fakeElement('section', { view: 'back' }) };
  const document = {
    getElementById(id) { return { message, 'exercise-list': list }[id]; },
    querySelectorAll(selector) {
      if (selector === '[data-view]') return Object.values(boxes);
      if (selector === '[data-muscle]') return []; // the page has no hard-coded areas
      throw new Error('unexpected selector ' + selector);
    },
    createElement(tag) { return fakeElement(tag); },
  };
  const window = { Exercises };
  vm.runInNewContext(appSource, {
    window,
    document,
    fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve(data) }),
  });
  await new Promise((resolve) => setImmediate(resolve));
  // Like document.querySelector('[data-view="<view>"] [data-muscle="<muscle>"]').
  const area = (view, muscle) => boxes[view].children.filter((el) => el.dataset.muscle === muscle);
  const muscles = (view) => boxes[view].children.map((el) => el.dataset.muscle);
  return { message, list, boxes, area, muscles };
}

const ids = (list) => list.children.map((li) => li.dataset.exercise);

test('index.html has a front and a back box and no hard-coded click areas', () => {
  assert.match(html, /<section[^>]*\sdata-view="front"/);
  assert.match(html, /<section[^>]*\sdata-view="back"/);
  assert.ok(!/data-muscle=/.test(html), 'click areas must come from the data, not index.html');
});

test('getViewAreas lists each group in each of its views and nowhere else', () => {
  const data = readData();
  Exercises.setData(data);
  const areas = Exercises.getViewAreas();
  for (const [group, info] of Object.entries(data.groups)) {
    for (const view of Object.keys(areas)) {
      const count = areas[view].filter((g) => g === group).length;
      assert.strictEqual(count, info.views.includes(view) ? 1 : 0, `${group} in ${view}`);
    }
  }
});

test('getViewAreas throws a clear error when a group has no views list', () => {
  Exercises.setData({ groups: { chest: { exercises: [] } } });
  assert.throws(() => Exercises.getViewAreas(), {
    message: 'Invalid exercise data: group "chest" needs a "views" list.',
  });
});

test('front box has chest, biceps, abs, legs; back box has back, triceps, legs', async () => {
  const { muscles } = await startApp(readData());
  assert.deepStrictEqual(muscles('front').sort(), ['abs', 'biceps', 'chest', 'legs']);
  assert.deepStrictEqual(muscles('back').sort(), ['back', 'legs', 'triceps']);
  assert.deepStrictEqual(muscles('front').sort(), Object.keys(expected.front).sort());
  assert.deepStrictEqual(muscles('back').sort(), Object.keys(expected.back).sort());
});

test('every group gets exactly one area in each of its views and none elsewhere', async () => {
  const data = readData();
  const { area } = await startApp(data);
  for (const [group, info] of Object.entries(data.groups)) {
    for (const view of ['front', 'back']) {
      assert.strictEqual(area(view, group).length, info.views.includes(view) ? 1 : 0, `${group} in ${view}`);
    }
  }
});

test('areas are real buttons with a visible label', async () => {
  const { boxes } = await startApp(readData());
  for (const box of Object.values(boxes)) {
    for (const el of box.children) {
      assert.strictEqual(el.tagName, 'button');
      assert.strictEqual(el.type, 'button');
      assert.ok(el.textContent.length > 0);
    }
  }
});

for (const [view, muscles] of Object.entries(expected)) {
  for (const [muscle, expectedIds] of Object.entries(muscles)) {
    test(`clicking [data-view="${view}"] [data-muscle="${muscle}"] lists its 3 exercises`, async () => {
      const { area, list, message } = await startApp(readData());
      area(view, muscle)[0].click();
      assert.deepStrictEqual(ids(list), expectedIds);
      assert.strictEqual(message.textContent, '');
    });
  }
}

test('clicking another area replaces the list', async () => {
  const { area, list } = await startApp(readData());
  area('front', 'chest')[0].click();
  area('back', 'triceps')[0].click();
  assert.deepStrictEqual(ids(list), expected.back.triceps);
  area('back', 'legs')[0].click();
  assert.deepStrictEqual(ids(list), expected.back.legs);
});

test('areas follow the views field in the data, not a hard-coded list', async () => {
  const data = readData();
  data.groups.abs.views = ['back'];
  data.groups.legs.views = ['front'];
  const { muscles, area, list } = await startApp(data);
  assert.deepStrictEqual(muscles('front').sort(), ['biceps', 'chest', 'legs']);
  assert.deepStrictEqual(muscles('back').sort(), ['abs', 'back', 'triceps']);
  area('back', 'abs')[0].click();
  assert.deepStrictEqual(ids(list), expected.front.abs);
});

test('when a group has no views list, the page shows a clear error', async () => {
  const data = readData();
  delete data.groups.chest.views;
  const { message, muscles } = await startApp(data);
  assert.strictEqual(message.textContent,
    'Could not load exercise data (Invalid exercise data: group "chest" needs a "views" list.).');
  assert.ok(message.classList.contains('error'));
  assert.deepStrictEqual(muscles('front'), []);
});
