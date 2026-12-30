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

  function wireArea(el) {
    el.addEventListener('click', function () {
      showExercises(el.dataset.muscle);
    });
  }

  // Add one placeholder click area per muscle group to each view box (data-view="front" / "back").
  // Which groups go in which box comes from the "views" field in data/exercises.json.
  function renderAreas(data) {
    const areas = window.Exercises.getViewAreas();
    document.querySelectorAll('[data-view]').forEach(function (box) {
      (areas[box.dataset.view] || []).forEach(function (group) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'muscle';
        button.dataset.muscle = group;
        button.textContent = data.groups[group].displayName || group;
        wireArea(button);
        box.appendChild(button);
      });
    });
  }

  // Click areas already in the page (if any) also work.
  document.querySelectorAll('[data-muscle]').forEach(wireArea);

  fetch(DATA_URL)
    .then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(function (data) {
      window.Exercises.setData(data);
      renderAreas(data);
      ready = true;
    })
    .catch(function (err) {
      loadError = 'Could not load exercise data (' + err.message + ').';
      showMessage(loadError, true);
    });
})();
