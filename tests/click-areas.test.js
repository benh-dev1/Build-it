// Muscle shapes: the SVG body drawing in index.html, made clickable from data/exercises.json.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const appSource = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const readData = () => JSON.parse(fs.readFileSync(path.join(root, 'data', 'exercises.json'), 'utf8'));
// Correct answers (read only): view -> muscle -> exercise ids.
const expected = JSON.parse(fs.readFileSync(path.join(root, 'checks', 'expected_mapping.json'), 'utf8'));
const Exercises = require('../exercises.js');

// The inner HTML of the <section data-view="..."> of a view.
function viewSource(view) {
  const match = html.match(new RegExp(`<section[^>]*\\sdata-view="${view}"[^>]*>([\\s\\S]*?)</section>`));
  assert.ok(match, `index.html has a section with data-view="${view}"`);
  return match[1];
}

// The muscle shapes drawn in a view: [{ tag, id, muscle }].
function drawnShapes(view) {
  return [...viewSource(view).matchAll(/<(\w+)\s([^>]*\sdata-muscle="([^"]*)"[^>]*)>/g)].map((m) => ({
    tag: m[1],
    id: (m[2].match(/(?:^|\s)id="([^"]*)"/) || [])[1],
    muscle: m[3],
  }));
}

// Minimal fake DOM element: enough for app.js.
function fakeElement(tag, dataset = {}) {
  const listeners = {};
  const classes = new Set();
  const attributes = {};
  return {
    tagName: tag,
    dataset,
    attributes,
    textContent: '',
    children: [],
    classList: {
      add(name) { classes.add(name); },
      toggle(name, on) { if (on) classes.add(name); else classes.delete(name); },
      remove(name) { classes.delete(name); },
      contains(name) { return classes.has(name); },
    },
    setAttribute(name, value) { attributes[name] = String(value); },
    getAttribute(name) { return name in attributes ? attributes[name] : null; },
    removeAttribute(name) { delete attributes[name]; },
    replaceChildren(...kids) { this.children = kids; },
    append(...kids) { this.children.push(...kids); },
    appendChild(kid) { this.children.push(kid); return kid; },
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    click() { (listeners.click || []).forEach((fn) => fn({ type: 'click' })); },
    // Fire a keydown; returns true when the handler called preventDefault.
    key(key) {
      let prevented = false;
      const event = { type: 'keydown', key, preventDefault() { prevented = true; } };
      (listeners.keydown || []).forEach((fn) => fn(event));
      return prevented;
    },
  };
}

// Start app.js with the view sections and muscle shapes drawn in index.html. Data loads from `data`.
async function startApp(data) {
  const message = fakeElement('p');
  const list = fakeElement('ul');
  const views = {};
  for (const view of ['front', 'back']) {
    const section = fakeElement('section', { view });
    section.children = drawnShapes(view).map((s) => {
      const el = fakeElement(s.tag, { muscle: s.muscle });
      el.id = s.id;
      el.group = s.muscle; // what the drawing shows, even after data-muscle is removed
      return el;
    });
    section.querySelectorAll = (selector) => {
      if (selector === '[data-muscle]') return section.children.filter((el) => el.dataset.muscle);
      throw new Error('unexpected selector ' + selector);
    };
    views[view] = section;
  }
  const document = {
    getElementById(id) { return { message, 'exercise-list': list }[id]; },
    querySelectorAll(selector) {
      if (selector === '[data-view]') return Object.values(views);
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
  // Like document.querySelectorAll('[data-view="<view>"] [data-muscle="<muscle>"]').
  const area = (view, muscle) => views[view].children.filter((el) => el.dataset.muscle === muscle);
  // Clickable groups in a view, one entry per group.
  const muscles = (view) => [...new Set(views[view].children.map((el) => el.dataset.muscle).filter(Boolean))];
  const drawn = (view, group) => views[view].children.filter((el) => el.group === group);
  const selected = (view) => views[view].children.filter((el) => el.classList.contains('selected'));
  return { message, list, views, area, muscles, drawn, selected };
}

const ids = (list) => list.children.map((li) => li.dataset.exercise);

test('index.html draws a front and a back body as inline SVG, with no external images', () => {
  for (const view of ['front', 'back']) {
    const source = viewSource(view);
    assert.match(source, /<svg[^>]*\sviewBox="/, `${view} view has an inline SVG`);
    assert.match(source, /class="silhouette"/, `${view} view has a grey body silhouette`);
  }
  assert.ok(!/<img\b|<image\b|\shref="http|\ssrc="http/i.test(html), 'no external images');
  const scripts = [...html.matchAll(/<script[^>]*\ssrc="([^"]*)"/g)].map((m) => m[1]);
  assert.deepStrictEqual(scripts, ['exercises.js', 'app.js'], 'no external libraries');
});

test('the drawing has the requested muscle shapes in each view', () => {
  const groups = (view) => [...new Set(drawnShapes(view).map((s) => s.muscle))].sort();
  assert.deepStrictEqual(groups('front'), ['abs', 'biceps', 'chest', 'legs']);
  assert.deepStrictEqual(groups('back'), ['back', 'legs', 'triceps']);
  const count = (view, muscle) => drawnShapes(view).filter((s) => s.muscle === muscle).length;
  assert.strictEqual(count('front', 'biceps'), 2, 'both arms');
  assert.strictEqual(count('front', 'legs'), 2, 'front of both thighs');
  assert.strictEqual(count('back', 'triceps'), 2, 'both arms');
  assert.strictEqual(count('back', 'legs'), 2, 'back of both thighs');
  assert.ok(count('back', 'back') >= 2, 'upper and lower back');
});

test('every muscle shape has a unique id', () => {
  const all = [...drawnShapes('front'), ...drawnShapes('back')].map((s) => s.id);
  assert.ok(all.every(Boolean), 'every shape has an id');
  assert.strictEqual(new Set(all).size, all.length, 'ids are unique');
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

test('front view has chest, biceps, abs, legs; back view has back, triceps, legs', async () => {
  const { muscles } = await startApp(readData());
  assert.deepStrictEqual(muscles('front').sort(), ['abs', 'biceps', 'chest', 'legs']);
  assert.deepStrictEqual(muscles('back').sort(), ['back', 'legs', 'triceps']);
  assert.deepStrictEqual(muscles('front').sort(), Object.keys(expected.front).sort());
  assert.deepStrictEqual(muscles('back').sort(), Object.keys(expected.back).sort());
});

test('every group gets at least one shape in each of its views and none elsewhere', async () => {
  const data = readData();
  const { area } = await startApp(data);
  for (const [group, info] of Object.entries(data.groups)) {
    for (const view of ['front', 'back']) {
      if (info.views.includes(view)) assert.ok(area(view, group).length >= 1, `${group} in ${view}`);
      else assert.strictEqual(area(view, group).length, 0, `${group} not in ${view}`);
    }
  }
});

test('every shape is a focusable button labelled with its group name', async () => {
  const data = readData();
  const { views } = await startApp(data);
  for (const view of Object.values(views)) {
    for (const el of view.children) {
      assert.strictEqual(el.getAttribute('role'), 'button', el.id);
      assert.strictEqual(el.getAttribute('tabindex'), '0', el.id);
      assert.strictEqual(el.getAttribute('aria-label'), data.groups[el.dataset.muscle].displayName, el.id);
    }
  }
});

for (const [view, muscles] of Object.entries(expected)) {
  for (const [muscle, expectedIds] of Object.entries(muscles)) {
    test(`clicking any [data-view="${view}"] [data-muscle="${muscle}"] shape lists its 3 exercises`, async () => {
      const { area, list, message } = await startApp(readData());
      const shapes = area(view, muscle);
      assert.ok(shapes.length >= 1);
      for (const shape of shapes) {
        showSomethingElse(list);
        shape.click();
        assert.deepStrictEqual(ids(list), expectedIds, shape.id);
        assert.strictEqual(message.textContent, '');
      }
    });
  }
}

// Put a different list on screen, so a shape that does nothing cannot pass with the previous list.
function showSomethingElse(list) {
  list.replaceChildren({ dataset: { exercise: 'stale' } });
}

test('Enter and Space on a shape work like a click', async () => {
  const { area, list } = await startApp(readData());
  const [left, right] = area('front', 'biceps');
  assert.strictEqual(left.key('Enter'), true, 'Enter is handled');
  assert.deepStrictEqual(ids(list), expected.front.biceps);
  assert.ok(left.classList.contains('selected'));

  const [lowerBack] = area('back', 'back').slice(-1);
  assert.strictEqual(lowerBack.key(' '), true, 'Space is handled and does not scroll the page');
  assert.deepStrictEqual(ids(list), expected.back.back);
  assert.ok(lowerBack.classList.contains('selected'));
  assert.ok(!right.classList.contains('selected'));
});

test('other keys do nothing', async () => {
  const { area, list } = await startApp(readData());
  const [chest] = area('front', 'chest');
  assert.strictEqual(chest.key('a'), false);
  assert.strictEqual(chest.key('Tab'), false);
  assert.deepStrictEqual(ids(list), []);
  assert.ok(!chest.classList.contains('selected'));
});

test('the clicked group is highlighted on all its shapes in that view, and moves on the next click', async () => {
  const { area, selected, list } = await startApp(readData());
  assert.deepStrictEqual(selected('front'), []);

  area('front', 'abs')[2].click();
  assert.deepStrictEqual(selected('front'), area('front', 'abs'));
  assert.deepStrictEqual(selected('back'), []);
  assert.ok(area('front', 'abs').every((el) => el.getAttribute('aria-pressed') === 'true'));
  assert.ok(area('front', 'chest').every((el) => el.getAttribute('aria-pressed') === 'false'));

  area('front', 'chest')[1].click();
  assert.deepStrictEqual(selected('front'), area('front', 'chest'));
  assert.ok(area('front', 'abs').every((el) => !el.classList.contains('selected')));

  // The same group in the other view moves the highlight to that view only.
  area('front', 'legs')[0].click();
  assert.deepStrictEqual(selected('front'), area('front', 'legs'));
  area('back', 'legs')[1].click();
  assert.deepStrictEqual(selected('back'), area('back', 'legs'));
  assert.deepStrictEqual(selected('front'), []);
  assert.deepStrictEqual(ids(list), expected.back.legs);
});

test('styles highlight a shape on hover and keep the selected group highlighted', () => {
  assert.match(css, /\[data-muscle\]:hover\s*\{[^}]*fill:/);
  assert.match(css, /\.muscle\.selected[^{]*\{[^}]*fill:/);
  assert.match(css, /\[data-muscle\]:focus-visible\s*\{/);
});

test('clicking another shape replaces the list', async () => {
  const { area, list } = await startApp(readData());
  area('front', 'chest')[0].click();
  area('back', 'triceps')[0].click();
  assert.deepStrictEqual(ids(list), expected.back.triceps);
  area('back', 'legs')[0].click();
  assert.deepStrictEqual(ids(list), expected.back.legs);
});

test('shapes follow the views field in the data, not a hard-coded list', async () => {
  const data = readData();
  data.groups.legs.views = ['front'];
  data.groups.biceps.views = ['back']; // the back drawing has no biceps shape
  const { muscles, area, drawn, list, selected } = await startApp(data);
  assert.deepStrictEqual(muscles('front').sort(), ['abs', 'chest', 'legs']);
  assert.deepStrictEqual(muscles('back').sort(), ['back', 'triceps']);

  // Shapes of a group not allowed in a view lose data-muscle and every button attribute.
  for (const el of [...drawn('back', 'legs'), ...drawn('front', 'biceps')]) {
    assert.strictEqual(el.dataset.muscle, undefined, el.id);
    for (const name of ['role', 'tabindex', 'aria-label', 'aria-pressed']) {
      assert.strictEqual(el.getAttribute(name), null, `${el.id} ${name}`);
    }
    assert.ok(el.classList.contains('inactive'), el.id);
    el.click();
    el.key('Enter');
  }
  assert.deepStrictEqual(ids(list), [], 'a removed shape cannot be clicked');
  assert.deepStrictEqual(selected('back'), []);

  area('front', 'legs')[0].click();
  assert.deepStrictEqual(ids(list), expected.front.legs);
});

test('when a group has no views list, the page shows a clear error and clicks keep showing it', async () => {
  const data = readData();
  delete data.groups.chest.views;
  const { message, area, list, selected } = await startApp(data);
  const error = 'Could not load exercise data (Invalid exercise data: group "chest" needs a "views" list.).';
  assert.strictEqual(message.textContent, error);
  assert.ok(message.classList.contains('error'));

  area('front', 'chest')[0].click();
  area('back', 'back')[0].key('Enter');
  assert.strictEqual(message.textContent, error);
  assert.ok(message.classList.contains('error'));
  assert.deepStrictEqual(ids(list), []);
  assert.deepStrictEqual(selected('front'), []);
});
