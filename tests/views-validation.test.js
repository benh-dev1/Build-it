// getViewAreas() only accepts the views "front" and "back".
const test = require('node:test');
const assert = require('node:assert');
const Exercises = require('../exercises.js');

function load(groups) {
  Exercises.setData({ groups });
}

function group(views) {
  return { displayName: 'X', views, exercises: [] };
}

test('a valid front-only group is listed in the front view only', () => {
  load({ chest: group(['front']) });
  assert.deepStrictEqual(Exercises.getViewAreas(), { front: ['chest'] });
});

test('a valid group with both views is listed in both views', () => {
  load({ legs: group(['front', 'back']) });
  assert.deepStrictEqual(Exercises.getViewAreas(), { front: ['legs'], back: ['legs'] });
});

test('an unknown view throws an error naming the group and the bad value', () => {
  load({ legs: group(['front', 'back']), chest: group(['frnt']) });
  assert.throws(() => Exercises.getViewAreas(), {
    message: 'Invalid exercise data: group "chest" has unknown view "frnt". Allowed views: front, back.',
  });
});

test('views are case-sensitive: "Front" is rejected', () => {
  load({ chest: group(['Front']) });
  assert.throws(() => Exercises.getViewAreas(), {
    message: 'Invalid exercise data: group "chest" has unknown view "Front". Allowed views: front, back.',
  });
});

test('an empty string view is rejected', () => {
  load({ abs: group(['front', '']) });
  assert.throws(() => Exercises.getViewAreas(), {
    message: 'Invalid exercise data: group "abs" has unknown view "". Allowed views: front, back.',
  });
});
