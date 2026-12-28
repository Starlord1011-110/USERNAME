(() => {
  'use strict';

  const STORAGE_KEY = 'camp-checklist-v1';
  const keys = Object.keys(LISTS);
  const $ = (selector) => document.querySelector(selector);
  const dialog = $('#dialog');

  const icons = {
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18m-13 5 3 3 5-5"/>',
    backpack: '<path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><rect x="5" y="6" width="14" height="16" rx="4"/><path d="M9 22v-6h6v6M9 11h6"/>',
    tent: '<path d="m12 3 10 18H2L12 3Z"/><path d="m12 11 4 10H8l4-10ZM10 2l2 2 2-2"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5L16 8Z"/>',
    settings: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3" fill="currentColor" stroke="none"/><circle cx="15" cy="17" r="3" fill="currentColor" stroke="none"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M5 16v4h14v-4"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    up: '<path d="m6 15 6-6 6 6"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    reset: '<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>',
    note: '<path d="M5 3h14v18H5zM9 8h6M9 12h6M9 16h4"/>',
    edit: '<path d="m15 4 5 5M4 20l5-1L21 7a2 2 0 0 0-5-5L4 14v6Z"/>',
    trash: '<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>'
  };

  function icon(name) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || ''}</svg>`;
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function validate(data) {
    if (!data || typeof data !== 'object' || data.version !== 1) throw new Error('Invalid backup');
    const string = (value, max, required = false) => {
      if (typeof value !== 'string' || value.length > max || (required && !value.trim())) throw new Error('Invalid backup');
      return value;
    };
    if (!Object.hasOwn(CAMPING_TYPES, data.campingType) || !keys.includes(data.activeList)) throw new Error('Invalid backup');
    const result = {
      version: 1,
      tripName: string(data.tripName, 100, true),
      campsite: string(data.campsite, 150),
      notes: string(data.notes, 3000),
      campingType: data.campingType,
      activeList: data.activeList,
      ordered: {},
      lists: {}
    };
    for (const key of ['arrival', 'departure']) {
      if (typeof data.ordered?.[key] !== 'boolean') throw new Error('Invalid backup');
      result.ordered[key] = data.ordered[key];
    }
    const ids = new Set();
    for (const key of keys) {
      if (!Array.isArray(data.lists?.[key]) || data.lists[key].length > 300) throw new Error('Invalid backup');
      result.lists[key] = data.lists[key].map((item) => {
        if (!item || typeof item !== 'object') throw new Error('Invalid backup');
        const id = string(item.id, 100, true);
        if (ids.has(id) || typeof item.done !== 'boolean') throw new Error('Invalid backup');
        ids.add(id);
        if (!Array.isArray(item.types) || item.types.some((type) => !Object.hasOwn(CAMPING_TYPES, type))) throw new Error('Invalid backup');
        return {
          id,
          text: string(item.text, 160, true),
          detail: string(item.detail, 500),
          category: string(item.category, 60),
          types: [...item.types],
          done: item.done
        };
      });
    }
    return result;
  }

  let state;
  let loadWarning = '';
  let saveFailed = false;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    state = saved ? validate(JSON.parse(saved)) : createDefaultState();
  } catch (error) {
    state = createDefaultState();
    loadWarning = 'Your saved checklist could not be loaded. The default lists are shown.';
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) localStorage.setItem(`${STORAGE_KEY}-recovery`, saved);
    } catch (_) {
      loadWarning = 'This browser cannot save your checklist. Changes may be lost when you close the app.';
    }
  }

  let filter = 'all';
  let editing = false;
  let toastTimer;
  let undoState = null;
  let deferredInstall = null;
  let offlineReady = false;

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      saveFailed = false;
      loadWarning = '';
    } catch (_) {
      saveFailed = true;
    }
  }

  function commit(message, undoable = false) {
    save();
    render();
    if (message) toast(message, undoable);
  }

  function visibleItems(key = state.activeList) {
    return state.lists[key].filter((item) => !item.types.length || item.types.includes(state.campingType));
  }

  function counts(key) {
    const items = visibleItems(key);
    const done = items.filter((item) => item.done).length;
    return { done, total: items.length, percent: items.length ? Math.round(done / items.length * 100) : 0 };
  }

  function render() {
    const key = state.activeList;
    const meta = LISTS[key];
    const items = visibleItems();
    const count = counts(key);
    const sequential = Boolean(meta.sequential && state.ordered[key]);
    const next = items.find((item) => !item.done);

    $('#trip-name').textContent = state.tripName;
    $('#campsite').innerHTML = `${icon('pin')}<span>${escapeHTML(state.campsite || 'Add campground and site')}</span>`;
    $('#camping-type').value = state.campingType;

    $('#navigation').innerHTML = keys.map((k) => {
      const c = counts(k);
      return `<button class="nav-item ${k === key ? 'active' : ''}" data-nav="${k}" ${k === key ? 'aria-current="page"' : ''}>
        <span class="nav-icon">${icon(LISTS[k].icon)}</span>
        <span class="nav-label">${LISTS[k].nav}</span>
        <span class="nav-count">${c.done}/${c.total}</span>
      </button>`;
    }).join('');

    $('#overview').innerHTML = keys.map((k, index) => {
      const c = counts(k);
      const complete = c.total > 0 && c.done === c.total;
      return `<button class="overview-card ${k === key ? 'selected' : ''} ${complete ? 'complete' : ''}" data-nav="${k}" aria-label="${LISTS[k].nav}: ${c.done} of ${c.total} complete">
        <span class="overview-top"><span class="overview-number">${complete ? icon('check') : `0${index + 1}`}</span><span class="overview-count">${c.done}/${c.total}</span></span>
        <span class="overview-name">${LISTS[k].nav}</span>
        <span class="mini-progress"><span style="width:${c.percent}%"></span></span>
      </button>`;
    }).join('');

    $('#list-stage').textContent = `STAGE ${keys.indexOf(key) + 1} OF 4`;
    $('#list-title').textContent = meta.title;
    $('#list-description').textContent = meta.description;
    $('#edit-toggle').textContent = editing ? 'Done editing' : 'Edit list';
    $('#edit-toggle').setAttribute('aria-pressed', String(editing));
    $('#edit-help').hidden = !editing;
    $('#progress-text').textContent = `${count.done} of ${count.total} ${key === 'packing' ? 'items packed' : 'tasks completed'}`;
    $('#progress-percent').textContent = `${count.percent}%`;
    $('#progress').setAttribute('aria-valuenow', String(count.percent));
    $('#progress-fill').style.width = `${count.percent}%`;

    $('#sequence-control').hidden = !meta.sequential;
    $('#ordered-toggle').checked = sequential;
    $('#sequence-description').textContent = sequential
      ? 'Finish each step to unlock the next one.'
      : 'You can complete these steps in any order.';

    document.querySelectorAll('[data-filter]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
    });

    const shown = editing || filter === 'all' ? items : items.filter((item) => !item.done);
    const renderItem = (item) => {
        const index = items.indexOf(item);
        const neighbors = key === 'packing'
          ? items.filter((entry) => (entry.category || 'Other essentials') === (item.category || 'Other essentials'))
          : items;
        const moveIndex = neighbors.indexOf(item);
        const locked = sequential && !item.done && next && item.id !== next.id;
      const current = meta.sequential && next && item.id === next.id;
      const id = escapeHTML(item.id);
      const text = escapeHTML(item.text);
      const tag = item.types.length ? `<span class="type-tag">${escapeHTML(item.types.map((t) => CAMPING_TYPES[t]).join(', '))}</span>` : '';
      const content = `<span class="item-content">
        ${current && !editing ? '<span class="next-label">NEXT STEP</span>' : ''}
        <span class="item-title">${text}</span>
        ${item.detail ? `<span class="item-detail">${escapeHTML(item.detail)}</span>` : ''}
        ${tag}
      </span>`;

      if (editing) {
        return `<li class="item editing">
          <div class="edit-row">
            ${meta.sequential ? `<span class="step-number">${index + 1}</span>` : ''}
            ${content}
          </div>
          <div class="edit-actions">
            <button class="icon-button" data-action="up" data-id="${id}" aria-label="Move ${text} up" ${moveIndex === 0 ? 'disabled' : ''}>${icon('up')}</button>
            <button class="icon-button" data-action="down" data-id="${id}" aria-label="Move ${text} down" ${moveIndex === neighbors.length - 1 ? 'disabled' : ''}>${icon('chevron')}</button>
            <button class="button small secondary" data-action="edit-item" data-id="${id}" aria-label="Edit ${text}">${icon('edit')}Edit</button>
            <button class="icon-button danger" data-action="delete" data-id="${id}" aria-label="Delete ${text}">${icon('trash')}</button>
          </div>
        </li>`;
      }

      return `<li class="item ${item.done ? 'done' : ''} ${current ? 'current' : ''} ${locked ? 'locked' : ''}">
        <button class="item-toggle" role="checkbox" aria-checked="${item.done}" data-action="toggle" data-id="${id}" ${locked ? 'aria-disabled="true"' : ''}>
          ${meta.sequential ? `<span class="step-number">${String(index + 1).padStart(2, '0')}</span>` : ''}
          ${content}
          <span class="checkbox">${item.done ? icon('check') : locked ? icon('lock') : ''}</span>
        </button>
      </li>`;
    };

    if (!shown.length) {
      $('#items').innerHTML = `<div class="empty"><span>${icon(items.length ? 'check' : 'tent')}</span><h3>${items.length ? 'Nothing left on this list' : 'This list is empty'}</h3><p>${items.length ? 'You’ve checked off every item.' : 'Add an item to get started.'}</p></div>`;
    } else if (key === 'packing') {
      const categories = [...new Set(items.map((item) => item.category || 'Other essentials'))];
      $('#items').innerHTML = categories.map((category) => {
        const group = shown.filter((item) => (item.category || 'Other essentials') === category);
        if (!group.length) return '';
        const all = items.filter((item) => (item.category || 'Other essentials') === category);
        return `<section class="category"><div class="category-heading"><h3>${escapeHTML(category)}</h3><span>${all.filter((i) => i.done).length}/${all.length}</span></div><ul class="item-list">${group.map(renderItem).join('')}</ul></section>`;
      }).join('');
    } else {
      const tag = meta.sequential ? 'ol' : 'ul';
      $('#items').innerHTML = `<${tag} class="item-list">${shown.map(renderItem).join('')}</${tag}>`;
    }

    $('#add-label').textContent = meta.sequential ? 'Add a step' : 'Add an item';
    const completion = $('#completion');
    if (items.length && count.done === count.total && !editing) {
      const nextKey = keys[keys.indexOf(key) + 1];
      completion.innerHTML = `<div class="completion"><span class="completion-icon">${icon('check')}</span><h3>${meta.doneTitle}</h3><p>${meta.doneText}</p>
        ${nextKey ? `<button class="button primary" data-nav="${nextKey}">Continue to ${LISTS[nextKey].nav.toLowerCase()} ${icon('arrow')}</button>` : `<button class="button primary" data-action="new-trip">Start a new trip ${icon('arrow')}</button>`}
      </div>`;
    } else {
      completion.innerHTML = '';
    }

    $('#notes-content').textContent = state.notes || 'Keep your gate code, reservation details, or anything else you want to remember here.';
    $('#notes-content').classList.toggle('placeholder', !state.notes);
    const warning = $('#storage-warning');
    warning.textContent = saveFailed ? 'Changes could not be saved on this device. Export a backup from settings before closing the app.' : loadWarning;
    warning.hidden = !warning.textContent;
    updateStatus();
  }

  function toast(message, undoable = false) {
    clearTimeout(toastTimer);
    if (!undoable) undoState = null;
    const element = $('#toast');
    element.innerHTML = `<span>${escapeHTML(message)}</span>${undoable ? '<button data-action="undo">Undo</button>' : ''}`;
    element.hidden = false;
    toastTimer = setTimeout(() => {
      element.hidden = true;
      undoState = null;
    }, undoable ? 8000 : 3500);
  }

  function remember() {
    undoState = JSON.parse(JSON.stringify(state));
  }

  function clearUndo() {
    // Any later change invalidates the previous undo snapshot.
    undoState = null;
    $('#toast').hidden = true;
    clearTimeout(toastTimer);
  }

  function focusAction(action, id) {
    const candidates = [...document.querySelectorAll('[data-action]')];
    const target = candidates.find((el) => el.dataset.action === action && el.dataset.id === id);
    if (target && !target.disabled) target.focus({ preventScroll: true });
  }

  function navigate(key) {
    state.activeList = key;
    filter = 'all';
    editing = false;
    save();
    render();
    const heading = $('.checklist');
    if (window.innerWidth < 850) {
      const top = heading.getBoundingClientRect().top + window.scrollY;
      if (window.scrollY > top) window.scrollTo({ top: top - 12, behavior: 'instant' });
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }

  function openDialog(title, html) {
    $('#dialog-title').textContent = title;
    $('#dialog-body').innerHTML = html;
    if (!dialog.open) dialog.showModal();
  }

  function confirmAction(title, message, label, callback) {
    openDialog(title, `<p class="dialog-copy">${escapeHTML(message)}</p>
      <div class="dialog-actions">
        <button class="button secondary" data-action="close-dialog">Cancel</button>
        <button class="button primary" id="confirm-action">${escapeHTML(label)}</button>
      </div>`);
    $('#confirm-action').addEventListener('click', () => {
      dialog.close();
      clearUndo();
      remember();
      callback();
    });
  }

  function itemDialog(id = null) {
    const key = state.activeList;
    const existing = id ? state.lists[key].find((item) => item.id === id) : null;
    const item = existing || { text: '', detail: '', category: '', types: [] };
    const categories = [...new Set(state.lists.packing.map((i) => i.category).filter(Boolean))];
    openDialog(existing ? 'Edit item' : LISTS[key].sequential ? 'Add a step' : 'Add an item', `
      <form id="item-form">
        <label class="field">Name
          <input name="text" required maxlength="160" value="${escapeHTML(item.text)}" placeholder="${key === 'packing' ? 'e.g. Binoculars' : 'e.g. Check the weather'}" autocomplete="off">
        </label>
        <label class="field">Details <span class="optional">(optional)</span>
          <textarea name="detail" maxlength="500" rows="3" placeholder="Add a helpful reminder">${escapeHTML(item.detail)}</textarea>
        </label>
        ${key === 'packing' ? `<label class="field">Category
          <input name="category" maxlength="60" list="categories" value="${escapeHTML(item.category || 'Other essentials')}" autocomplete="off">
          <datalist id="categories">${categories.map((c) => `<option value="${escapeHTML(c)}"></option>`).join('')}</datalist>
        </label>` : ''}
        <fieldset class="field">
          <legend>Show for</legend>
          <label class="check-option"><input type="radio" name="scope" value="all" ${!item.types.length ? 'checked' : ''}>All camping styles</label>
          ${Object.entries(CAMPING_TYPES).map(([type, label]) => `<label class="check-option"><input type="radio" name="scope" value="${type}" ${item.types.length === 1 && item.types[0] === type ? 'checked' : ''}>${label}</label>`).join('')}
          ${item.types.length > 1 ? `<label class="check-option"><input type="radio" name="scope" value="existing" checked>${escapeHTML(item.types.map((t) => CAMPING_TYPES[t]).join(' and '))}</label>` : ''}
        </fieldset>
        <p id="form-error" class="form-error" role="alert"></p>
        <div class="dialog-actions">
          <button type="button" class="button secondary" data-action="close-dialog">Cancel</button>
          <button type="submit" class="button primary">${existing ? 'Save changes' : 'Add to list'}</button>
        </div>
      </form>`);
    $('#item-form').addEventListener('submit', (event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const text = String(form.get('text')).trim();
      if (!text) {
        $('#form-error').textContent = 'Enter a name for this item.';
        return;
      }
      if (!existing && state.lists[key].length >= 300) {
        $('#form-error').textContent = 'This list has reached its limit of 300 items.';
        return;
      }
      const scope = form.get('scope');
      const values = {
        text,
        detail: String(form.get('detail')).trim(),
        category: key === 'packing' ? String(form.get('category')).trim() || 'Other essentials' : '',
        types: scope === 'all' ? [] : scope === 'existing' ? [...item.types] : [scope]
      };
      clearUndo();
      if (existing) {
        Object.assign(existing, values);
      } else {
        const newId = globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        state.lists[key].push({ id: newId, ...values, done: false });
      }
      dialog.close();
      commit(existing ? 'Item updated' : 'Item added');
    });
  }

  function settingsDialog() {
    openDialog('Trip details & settings', `
      <form id="settings-form">
        <label class="field">Trip name<input name="tripName" required maxlength="100" value="${escapeHTML(state.tripName)}"></label>
        <label class="field">Campground and site<input name="campsite" maxlength="150" value="${escapeHTML(state.campsite)}" placeholder="e.g. Pine Lake, site 24"></label>
        <label class="field">Trip notes<textarea name="notes" maxlength="3000" rows="4" placeholder="Gate code, reservation details, reminders…">${escapeHTML(state.notes)}</textarea></label>
        <p id="form-error" class="form-error" role="alert"></p>
        <button class="button primary full" type="submit">Save trip details</button>
      </form>
      <div class="settings-section">
        <h3>Your trips</h3>
        <p>Start a new trip to clear all checkmarks. Your customized lists will stay the same.</p>
        <button class="button secondary full" data-action="new-trip">Start a new trip</button>
      </div>
      <div class="settings-section">
        <h3>Backup</h3>
        <p>Your checklist is saved only on this device. Export a backup to keep a copy or move it to another phone.</p>
        <div class="button-pair">
          <button class="button secondary" data-action="export">Export backup</button>
          <label class="button secondary file-button">Import backup<input id="import-file" type="file" accept=".json,application/json"></label>
        </div>
      </div>
      <div class="settings-section">
        <button class="button secondary full" data-action="install">${icon('download')}Install on your phone</button>
        <button class="text-button danger restore" data-action="restore">Restore default checklists</button>
      </div>`);

    $('#settings-form').addEventListener('submit', (event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const name = String(form.get('tripName')).trim();
      if (!name) {
        $('#form-error').textContent = 'Enter a trip name.';
        return;
      }
      clearUndo();
      state.tripName = name;
      state.campsite = String(form.get('campsite')).trim();
      state.notes = String(form.get('notes')).trim();
      dialog.close();
      commit('Trip details saved');
    });

    $('#import-file').addEventListener('change', async (event) => {
      const file = event.target.files[0];
      if (!file) return;
      try {
        if (file.size > 2 * 1024 * 1024) throw new Error('Too large');
        const imported = validate(JSON.parse(await file.text()));
        confirmAction('Import this backup?', 'This will replace the checklists, progress, and trip details currently saved on this device.', 'Import backup', () => {
          state = imported;
          editing = false;
          filter = 'all';
          commit('Backup imported', true);
        });
      } catch (_) {
        $('#form-error').textContent = 'This file is not a valid Camp Checklist backup.';
        event.target.value = '';
      }
    });
  }

  function isInstalled() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  }

  async function install() {
    if (deferredInstall) {
      const prompt = deferredInstall;
      deferredInstall = null;
      try {
        await prompt.prompt();
        await prompt.userChoice;
        return;
      } catch (_) {
        // Show manual instructions if the browser cannot open its prompt.
      }
    }
    openDialog('Install on your phone', `
      ${isInstalled() ? '<p class="dialog-copy">Camp Checklist is already installed on this device.</p>' : ''}
      <p class="dialog-copy">Add Camp Checklist to your home screen to open it like an app.</p>
      <div class="install-option"><h3>iPhone or iPad</h3><ol><li>Open this page in Safari.</li><li>Tap the <strong>Share</strong> button.</li><li>Choose <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</li></ol></div>
      <div class="install-option"><h3>Android</h3><ol><li>Open this page in Chrome.</li><li>Tap the <strong>three-dot menu</strong>.</li><li>Choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li></ol></div>
      <p class="dialog-copy muted">Open the installed app once while connected to the internet before your trip so it can save everything for offline use.</p>
      <div class="dialog-actions"><button class="button primary" data-action="close-dialog">Got it</button></div>`);
  }

  function exportBackup() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'camp-checklist-backup.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  document.addEventListener('click', (event) => {
    const nav = event.target.closest('[data-nav]');
    if (nav) {
      navigate(nav.dataset.nav);
      return;
    }
    const filterButton = event.target.closest('[data-filter]');
    if (filterButton) {
      filter = filterButton.dataset.filter;
      if (editing && filter === 'remaining') editing = false;
      render();
      return;
    }
    const button = event.target.closest('[data-action]');
    if (!button || button.disabled) return;
    const action = button.dataset.action;
    const id = button.dataset.id;
    const key = state.activeList;
    const item = id ? state.lists[key].find((entry) => entry.id === id) : null;

    switch (action) {
      case 'toggle': {
        if (!item) break;
        const next = visibleItems().find((entry) => !entry.done);
        if (!item.done && LISTS[key].sequential && state.ordered[key] && next && next.id !== item.id) {
          toast(`Complete step ${visibleItems().indexOf(next) + 1} first: ${next.text}`);
          break;
        }
        clearUndo();
        item.done = !item.done;
        commit();
        focusAction('toggle', id);
        break;
      }
      case 'edit':
        editing = !editing;
        render();
        break;
      case 'add':
        itemDialog();
        break;
      case 'edit-item':
        if (item) itemDialog(id);
        break;
      case 'delete':
        if (!item) break;
        clearUndo();
        remember();
        state.lists[key] = state.lists[key].filter((entry) => entry.id !== id);
        commit('Item deleted', true);
        break;
      case 'up':
      case 'down': {
        if (!item) break;
        const list = state.lists[key];
        const visible = visibleItems();
        let neighbors = visible;
        if (key === 'packing') {
          neighbors = visible.filter((entry) => (entry.category || 'Other essentials') === (item.category || 'Other essentials'));
        }
        const index = neighbors.indexOf(item);
        const other = neighbors[index + (action === 'up' ? -1 : 1)];
        if (!other) break;
        clearUndo();
        const a = list.indexOf(item);
        const b = list.indexOf(other);
        [list[a], list[b]] = [list[b], list[a]];
        commit();
        focusAction(action, id);
        break;
      }
      case 'settings':
        settingsDialog();
        break;
      case 'install':
        install();
        break;
      case 'close-dialog':
        dialog.close();
        break;
      case 'reset-list':
        if (!state.lists[key].some((entry) => entry.done)) {
          toast('This list has no checked items.');
          break;
        }
        confirmAction(`Reset ${LISTS[key].nav.toLowerCase()} list?`, 'All items in this list will be unchecked. Your items and customizations will remain.', 'Reset list', () => {
          state.lists[key].forEach((entry) => { entry.done = false; });
          commit('List reset', true);
        });
        break;
      case 'new-trip':
        confirmAction('Start a new trip?', 'This clears the checkmarks in all four lists and clears your trip name, campground, and notes. Your customized checklist items will be kept.', 'Start new trip', () => {
          keys.forEach((k) => state.lists[k].forEach((entry) => { entry.done = false; }));
          state.tripName = 'My camping trip';
          state.campsite = '';
          state.notes = '';
          state.activeList = 'pretrip';
          editing = false;
          filter = 'all';
          commit('New trip started', true);
          window.scrollTo({ top: 0, behavior: 'instant' });
        });
        break;
      case 'restore':
        confirmAction('Restore default checklists?', 'This replaces all four checklists with the original items and clears their checkmarks. Your trip details will remain.', 'Restore defaults', () => {
          const defaults = createDefaultState();
          state.lists = defaults.lists;
          state.ordered = defaults.ordered;
          editing = false;
          filter = 'all';
          commit('Default checklists restored', true);
        });
        break;
      case 'export':
        exportBackup();
        break;
      case 'undo':
        if (undoState) {
          state = undoState;
          clearUndo();
          commit('Change undone');
        }
        break;
    }
  });

  $('#camping-type').addEventListener('change', (event) => {
    clearUndo();
    state.campingType = event.target.value;
    commit(`Showing lists for ${CAMPING_TYPES[state.campingType].toLowerCase()}`);
  });

  $('#ordered-toggle').addEventListener('change', (event) => {
    clearUndo();
    state.ordered[state.activeList] = event.target.checked;
    commit();
  });

  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });

  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY) return;
    try {
      state = event.newValue ? validate(JSON.parse(event.newValue)) : createDefaultState();
      clearUndo();
      render();
    } catch (_) {
      // Keep the current state if another tab writes invalid data.
    }
  });

  function updateStatus() {
    const status = $('#offline-status');
    if (!navigator.onLine) {
      status.innerHTML = '<span class="status-dot offline"></span>Offline';
    } else if (offlineReady) {
      status.innerHTML = '<span class="status-dot"></span>Available offline';
    } else {
      status.innerHTML = '<span class="status-dot pending"></span>Saved on device';
    }
    $('#mobile-offline-status').textContent = !navigator.onLine
      ? 'You are offline. Your checklist is still available.'
      : offlineReady ? 'This app is available offline.' : '';
  }

  window.addEventListener('online', updateStatus);
  window.addEventListener('offline', updateStatus);
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstall = event;
  });
  window.addEventListener('appinstalled', () => {
    deferredInstall = null;
    toast('Camp Checklist installed');
  });

  const mobileQuery = window.matchMedia('(max-width: 850px)');
  function updateLandscape() {
    const landscape = $('.landscape');
    landscape.setAttribute('viewBox', mobileQuery.matches ? '270 25 330 255' : '0 0 600 280');
    landscape.setAttribute('preserveAspectRatio', mobileQuery.matches ? 'xMaxYMax meet' : 'xMaxYMax slice');
  }
  mobileQuery.addEventListener('change', updateLandscape);
  updateLandscape();

  document.querySelectorAll('[data-icon]').forEach((element) => {
    element.innerHTML = icon(element.dataset.icon);
  });
  render();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      if (navigator.serviceWorker.controller) {
        offlineReady = true;
        updateStatus();
      }
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(() => navigator.serviceWorker.ready).then(() => {
        offlineReady = true;
        updateStatus();
      }).catch(() => {
        offlineReady = Boolean(navigator.serviceWorker.controller);
        updateStatus();
      });
    });
  }
  if (navigator.storage?.persist) {
    navigator.storage.persist().catch(() => {});
  }
})();
