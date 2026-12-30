// Exercise lookup logic. Works in the browser (window.Exercises) and in Node (require).
(function (root) {
  'use strict';

  let loadedData = null;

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

  const api = { setData, getExercises };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.Exercises = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
