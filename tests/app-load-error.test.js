// Runs app.js in Node with a tiny fake DOM, to check what the user sees.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const appSource = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data', 'exercises.json'), 'utf8'));

function fakeElement(dataset = {}) {
  const listeners = {};
  const classes = new Set();
  const attributes = {};
  return {
    dataset,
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
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    click() { (listeners.click || []).forEach((fn) => fn({ type: 'click' })); },
    key(key) { (listeners.keydown || []).forEach((fn) => fn({ type: 'keydown', key, preventDefault() {} })); },
  };
}

// Start the app with the given fetch. Returns the elements to inspect.
function startApp(fetchImpl) {
  const message = fakeElement();
  const list = fakeElement();
  // One muscle shape of the back group, inside the back view of the drawing.
  const backButton = fakeElement({ muscle: 'back' });
  const backView = fakeElement({ view: 'back' });
  backView.querySelectorAll = (selector) => {
    if (selector === '[data-muscle]') return [backButton];
    throw new Error('unexpected selector ' + selector);
  };
  const document = {
    getElementById(id) { return { message, 'exercise-list': list }[id]; },
    querySelectorAll(selector) {
      if (selector === '[data-view]') return [backView];
      throw new Error('unexpected selector ' + selector);
    },
    createElement() { return fakeElement(); },
  };
  const window = { Exercises: require('../exercises.js') };
  vm.runInNewContext(appSource, { window, document, fetch: fetchImpl });
  return { message, list, backButton };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

test('when the data fails to load, clicking a muscle shows the real load error', async () => {
  const { message, list, backButton } = startApp(() => Promise.resolve({ ok: false, status: 404 }));
  await flush();
  assert.strictEqual(message.textContent, 'Could not load exercise data (HTTP 404).');

  backButton.click();
  assert.strictEqual(message.textContent, 'Could not load exercise data (HTTP 404).');
  assert.ok(message.classList.contains('error'));
  assert.strictEqual(list.children.length, 0);
  assert.ok(!/not loaded yet/.test(message.textContent));
});

test('when the network fails, clicking a muscle keeps showing the network error', async () => {
  const { message, backButton } = startApp(() => Promise.reject(new Error('Failed to fetch')));
  await flush();
  backButton.click();
  backButton.click();
  assert.strictEqual(message.textContent, 'Could not load exercise data (Failed to fetch).');
  assert.ok(message.classList.contains('error'));
});

test('when the data is invalid, clicking a muscle shows the invalid-data error', async () => {
  const { message, backButton } = startApp(() =>
    Promise.resolve({ ok: true, json: () => Promise.resolve({}) }));
  await flush();
  backButton.click();
  assert.match(message.textContent, /^Could not load exercise data \(Invalid exercise data/);
  assert.ok(message.classList.contains('error'));
});

test('while the data is still loading, clicking shows the not-loaded-yet message', () => {
  const { message, backButton } = startApp(() => new Promise(() => {}));
  backButton.click();
  assert.strictEqual(message.textContent, 'Exercise data is not loaded yet. Please try again in a moment.');
});

test('when the data loads, clicking back lists its 3 exercises', async () => {
  const { message, list, backButton } = startApp(() =>
    Promise.resolve({ ok: true, json: () => Promise.resolve(data) }));
  await flush();
  backButton.click();
  assert.strictEqual(message.textContent, '');
  assert.deepStrictEqual(list.children.map((li) => li.dataset.exercise),
    ['lat-pulldown', 'barbell-row', 'back-extension']);
});

test('when the data fails to load, pressing Enter on a muscle shows the load error too', async () => {
  const { message, list, backButton } = startApp(() => Promise.resolve({ ok: false, status: 500 }));
  await flush();
  backButton.key('Enter');
  assert.strictEqual(message.textContent, 'Could not load exercise data (HTTP 500).');
  assert.ok(message.classList.contains('error'));
  assert.strictEqual(list.children.length, 0);
  assert.ok(!backButton.classList.contains('selected'), 'a failed click does not highlight the muscle');
});
