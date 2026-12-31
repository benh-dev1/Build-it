// Exercise lookup logic. Works in the browser (window.Exercises) and in Node (require).
(function (root) {
  'use strict';

  let loadedData = null;

  // The only views the app draws.
  const ALLOWED_VIEWS = ['front', 'back'];

  // Store the parsed contents of data/exercises.json.
  function setData(data) {
    if (!data || typeof data !== 'object' || !data.groups || typeof data.groups !== 'object') {
      throw new Error('Invalid exercise data: expected an object with a "groups" field.');
    }
    loadedData = data;
  }

  // Return the exercises of a muscle group, e.g. getExercises('back').
  function getExercises(group) {
    if (!loadedData) {
      throw new Error('Exercise data is not loaded yet.');
    }
    const groups = loadedData.groups;
    if (typeof group !== 'string' || !Object.prototype.hasOwnProperty.call(groups, group)) {
      throw new Error('Unknown muscle group: "' + String(group) + '".');
    }
    return groups[group].exercises.slice();
  }

  // Return which muscle groups get a click area in each view, from each group's "views" field.
  // Example: { front: ['legs', 'chest', 'biceps', 'abs'], back: ['back', 'legs', 'triceps'] }.
  function getViewAreas() {
    if (!loadedData) {
      throw new Error('Exercise data is not loaded yet.');
    }
    const areas = {};
    for (const [group, info] of Object.entries(loadedData.groups)) {
      const views = info && info.views;
      if (!Array.isArray(views) || views.length === 0 || !views.every((v) => typeof v === 'string')) {
        throw new Error('Invalid exercise data: group "' + group + '" needs a "views" list.');
      }
      for (const view of views) {
        if (!ALLOWED_VIEWS.includes(view)) {
          throw new Error('Invalid exercise data: group "' + group + '" has unknown view "' + view +
            '". Allowed views: ' + ALLOWED_VIEWS.join(', ') + '.');
        }
        if (!areas[view]) areas[view] = [];
        if (!areas[view].includes(group)) areas[view].push(group);
      }
    }
    return areas;
  }

  const api = { setData, getExercises, getViewAreas };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.Exercises = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
