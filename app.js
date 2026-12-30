// UI wiring: load the data, handle muscle clicks, render the exercise list.
(function () {
  'use strict';

  const DATA_URL = 'data/exercises.json'; // relative: the site is served under /Build-it/
  const message = document.getElementById('message');
  const list = document.getElementById('exercise-list');
  let ready = false;
  let loadError = null; // message shown when the data failed to load

  function showMessage(text, isError) {
    list.replaceChildren();
    message.textContent = text;
    message.classList.toggle('error', Boolean(isError));
  }

  function showExercises(group) {
    if (loadError) {
      showMessage(loadError, true);
      return;
    }
    if (!ready) {
      showMessage('Exercise data is not loaded yet. Please try again in a moment.', true);
      return;
    }
    let exercises;
    try {
      exercises = window.Exercises.getExercises(group);
    } catch (err) {
      showMessage('Could not show exercises: ' + err.message, true);
      return;
    }
    if (exercises.length === 0) {
      showMessage('No exercises found for "' + group + '".', true);
      return;
    }
    message.textContent = '';
    message.classList.remove('error');
    list.replaceChildren(...exercises.map(function (ex) {
      const li = document.createElement('li');
      li.dataset.exercise = ex.id;
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = ex.name;
      const level = document.createElement('span');
      level.className = 'level';
      level.textContent = ' (' + ex.level + ')';
      li.append(name, level);
      return li;
    }));
  }

  document.querySelectorAll('[data-muscle]').forEach(function (el) {
    el.addEventListener('click', function () {
      showExercises(el.dataset.muscle);
    });
  });

  fetch(DATA_URL)
    .then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(function (data) {
      window.Exercises.setData(data);
      ready = true;
    })
    .catch(function (err) {
      loadError = 'Could not load exercise data (' + err.message + ').';
      showMessage(loadError, true);
    });
})();
