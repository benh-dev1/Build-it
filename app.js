// UI wiring: load the data, handle muscle clicks, render the exercise list.
(function () {
  'use strict';

  const DATA_URL = '/data/exercises.json'; // relative: the site is served under /Build-it/
  const message = document.getElementById('message');
  const list = document.getElementById('exercise-list');
  let ready = false;
  let loadError = null; // message shown when the data failed to load
  let groupNames = {}; // group -> display name, once the data has loaded

  // Every muscle shape in the drawing: { el, view, group }.
  const shapes = [];

  function showMessage(text, isError) {
    list.replaceChildren();
    message.textContent = text;
    message.classList.toggle('error', Boolean(isError));
  }

  // Show the exercises of a group. Returns true when the list was filled.
  function showExercises(group) {
    if (loadError) {
      showMessage(loadError, true);
      return false;
    }
    if (!ready) {
      showMessage('Exercise data is not loaded yet. Please try again in a moment.', true);
      return false;
    }
    let exercises;
    try {
      exercises = window.Exercises.getExercises(group);
    } catch (err) {
      showMessage('Could not show exercises: ' + err.message, true);
      return false;
    }
    if (exercises.length === 0) {
      showMessage('No exercises found for "' + group + '".', true);
      return false;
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
    return true;
  }

  // Keep the clicked group highlighted on all its shapes in that view; clear every other shape.
  function highlight(view, group) {
    shapes.forEach(function (s) {
      const on = s.view === view && s.group === group && s.el.dataset.muscle === group;
      s.el.classList.toggle('selected', on);
      if (s.el.dataset.muscle) s.el.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function activate(shape) {
    const group = shape.el.dataset.muscle;
    if (!group) return; // not clickable in this view
    if (showExercises(group)) highlight(shape.view, group);
    else highlight(null, null);
  }

  function label(group) {
    return groupNames[group] || group.charAt(0).toUpperCase() + group.slice(1);
  }

  // Make one muscle shape a keyboard-focusable button.
  function wireShape(el, view) {
    const shape = { el: el, view: view, group: el.dataset.muscle };
    shapes.push(shape);
    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');
    el.setAttribute('aria-label', label(shape.group));
    el.setAttribute('aria-pressed', 'false');
    el.addEventListener('click', function () {
      activate(shape);
    });
    el.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
        if (event.preventDefault) event.preventDefault(); // Space must not scroll the page
        activate(shape);
      }
    });
  }

  // A shape whose group is not allowed in its view stops being a click area.
  function disableShape(el) {
    delete el.dataset.muscle;
    ['role', 'tabindex', 'aria-label', 'aria-pressed'].forEach(function (name) {
      el.removeAttribute(name);
    });
    el.classList.remove('selected');
    el.classList.add('inactive');
  }

  // Which groups are clickable in which view comes from the "views" field in data/exercises.json.
  function applyViews(data) {
    const areas = window.Exercises.getViewAreas(); // throws on invalid data, before anything changes
    groupNames = {};
    Object.keys(data.groups).forEach(function (group) {
      groupNames[group] = data.groups[group].displayName || group;
    });
    shapes.forEach(function (s) {
      if ((areas[s.view] || []).includes(s.group)) {
        s.el.setAttribute('aria-label', label(s.group));
      } else {
        disableShape(s.el);
      }
    });
  }

  // The muscle shapes are drawn in index.html, inside the [data-view] sections.
  document.querySelectorAll('[data-view]').forEach(function (view) {
    view.querySelectorAll('[data-muscle]').forEach(function (el) {
      wireShape(el, view.dataset.view);
    });
  });

  fetch(DATA_URL)
    .then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(function (data) {
      window.Exercises.setData(data);
      applyViews(data);
      ready = true;
    })
    .catch(function (err) {
      loadError = 'Could not load exercise data (' + err.message + ').';
      showMessage(loadError, true);
    });
})();
