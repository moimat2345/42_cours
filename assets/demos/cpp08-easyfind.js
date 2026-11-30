(window.Demos = window.Demos || {})['cpp08-easyfind'] = function (root, T) {
  // Subject (CPP08, version 10.1), ex00, printed p. 9: a function template easyfind(T, int) looking for the first occurrence;
  // if there is none, "throw an exception or return an error value of your choice". The two strategies below are choices of the
  // course. std::find is linear: one comparison per element examined, in order, up to the first match.
  var INT_MIN = -2147483648;
  var INT_MAX = 2147483647;
  var MAXN = 12;
  var KINDS = [
    { name: 'std::vector<int>', random: true },
    { name: 'std::list<int>', random: false },
    { name: 'std::deque<int>', random: true }
  ];
  var PRESETS = [
    { kind: 0, list: [1, 2, 3, 4, 5], v: 3 },
    { kind: 0, list: [5, 3, 5], v: 5 },
    { kind: 0, list: [], v: 1 },
    { kind: 0, list: [1, 2, 3], v: 42 },
    { kind: 1, list: [1, 2, 3, 4, 5], v: 4 }
  ];
  var mount = root.querySelector('.demo-mount');
  mount.classList.add('demo-body');
  mount.textContent = '';

  function tr(key) { return typeof T[key] === 'string' ? T[key] : ''; }
  function fill(text, values) {
    return text.replace(/\{(\w+)\}/g, function (m, k) { return Object.prototype.hasOwnProperty.call(values, k) ? String(values[k]) : m; });
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function button(label, cls) {
    var b = el('button', cls || 'btn', label);
    b.type = 'button';
    return b;
  }
  function listText(list) { return '[' + list.join(', ') + ']'; }
  var uid = Math.floor(Math.random() * 1e9);

  // ---- parsing ----
  function parseInts(text) {
    var t = text.trim();
    if (t === '') return { ok: true, list: [] };
    var toks = t.split(/[\s,;]+/).filter(function (s) { return s !== ''; });
    var out = [];
    for (var i = 0; i < toks.length; i++) {
      if (!/^-?\d{1,10}$/.test(toks[i])) return { ok: false, tok: toks[i] };
      var n = Number(toks[i]) + 0;
      if (n < INT_MIN || n > INT_MAX) return { ok: false, tok: toks[i] };
      out.push(n);
    }
    return { ok: true, list: out };
  }

  // ---- model ----
  var S = null;
  var problem = null;
  function reset() {
    problem = null;
    S = null;
    var c = parseInts(content.value);
    if (!c.ok) { problem = fill(tr('errItem'), { tok: c.tok, min: INT_MIN, max: INT_MAX }); return; }
    if (c.list.length > MAXN) { problem = fill(tr('errCount'), { max: MAXN }); return; }
    var v = parseInts(value.value);
    if (!v.ok || v.list.length !== 1) { problem = fill(tr('errValue'), { min: INT_MIN, max: INT_MAX }); return; }
    S = { arr: c.list, v: v.list[0], i: 0, cmp: 0, done: false, found: -1, log: [] };
  }
  function step() {
    if (!S || S.done) return;
    if (S.i >= S.arr.length) {
      S.done = true;
      S.log.push(fill(tr('lEnd'), { v: S.v }));
      return;
    }
    S.cmp += 1;
    var x = S.arr[S.i];
    var same = x === S.v;
    S.log.push(fill(tr('lCmp'), { n: S.cmp, x: x, v: S.v, res: tr(same ? 'resEq' : 'resNe') }));
    if (same) { S.done = true; S.found = S.i; } else { S.i += 1; }
  }

  // ---- screen ----
  var title = el('p', 'ef-title', tr('title'));

  function field(labelKey, control) {
    var box = el('div', 'ef-field');
    var lab = el('label', null, tr(labelKey));
    control.id = 'ef-' + labelKey + '-' + uid;
    lab.setAttribute('for', control.id);
    box.appendChild(lab);
    box.appendChild(control);
    return box;
  }
  var kindSel = el('select');
  KINDS.forEach(function (k, idx) {
    var o = el('option', null, k.name);
    o.value = String(idx);
    kindSel.appendChild(o);
  });
  var stratSel = el('select');
  [0, 1].forEach(function (idx) {
    var o = el('option', null, tr('strat' + idx));
    o.value = String(idx);
    stratSel.appendChild(o);
  });
  var content = el('input');
  content.type = 'text';
  content.autocomplete = 'off';
  content.spellcheck = false;
  content.maxLength = 160;
  content.value = PRESETS[0].list.join(' ');
  var value = el('input');
  value.type = 'text';
  value.autocomplete = 'off';
  value.spellcheck = false;
  value.maxLength = 11;
  value.value = String(PRESETS[0].v);

  var form = el('div', 'ef-form');
  form.appendChild(field('kindLabel', kindSel));
  form.appendChild(field('stratLabel', stratSel));
  form.appendChild(field('contentLabel', content));
  form.appendChild(field('valueLabel', value));

  var presetBox = el('div', 'ef-presets');
  presetBox.appendChild(el('p', 'ef-sub', tr('presetsTitle')));
  var presetRow = el('div', 'demo-actions');
  presetRow.setAttribute('role', 'group');
  presetRow.setAttribute('aria-label', tr('presetsTitle'));
  PRESETS.forEach(function (p) {
    var label = fill(tr('presetLabel'), { type: KINDS[p.kind].name, list: listText(p.list), v: p.v });
    var b = button(label, 'btn ef-preset');
    b.addEventListener('click', function () {
      kindSel.value = String(p.kind);
      content.value = p.list.join(' ');
      value.value = String(p.v);
      reset();
      render();
    });
    presetRow.appendChild(b);
  });
  presetBox.appendChild(presetRow);

  var callLine = el('p', 'ef-call');
  var controls = el('div', 'demo-actions ef-controls');
  var bStep = button(tr('step'));
  var bAll = button(tr('all'));
  var bReset = button(tr('restart'), 'btn ef-reset');
  controls.appendChild(bStep);
  controls.appendChild(bAll);
  controls.appendChild(bReset);

  var cellsTitle = el('p', 'ef-sub', tr('cellsTitle'));
  var cellsBox = el('ol', 'ef-cells');
  cellsBox.setAttribute('aria-label', tr('cellsTitle'));
  var note = el('p', 'ef-note');
  var logTitle = el('p', 'ef-sub', tr('logTitle'));
  var logBox = el('ol', 'ef-log');
  var cmpLine = el('p', 'ef-cmp');
  var status = el('div', 'ef-status');
  status.setAttribute('role', 'status');
  var statusMark = el('span', 'ef-status-mark');
  var statusBody = el('div', 'ef-status-body');
  status.appendChild(statusMark);
  status.appendChild(statusBody);

  mount.appendChild(title);
  mount.appendChild(form);
  mount.appendChild(presetBox);
  mount.appendChild(callLine);
  mount.appendChild(controls);
  mount.appendChild(cellsTitle);
  mount.appendChild(cellsBox);
  mount.appendChild(note);
  mount.appendChild(logTitle);
  mount.appendChild(logBox);
  mount.appendChild(cmpLine);
  mount.appendChild(status);

  function addLine(parent, cls, text, isCode) {
    var p = el('p', cls);
    if (isCode) p.appendChild(el('code', null, text));
    else p.textContent = text;
    parent.appendChild(p);
  }

  function render() {
    var kind = KINDS[Number(kindSel.value)] || KINDS[0];
    var strat = Number(stratSel.value) === 1 ? 1 : 0;
    cellsBox.textContent = '';
    logBox.textContent = '';
    statusBody.textContent = '';
    status.classList.remove('good', 'bad');
    statusMark.textContent = '';
    cmpLine.textContent = '';
    note.textContent = '';
    callLine.textContent = '';
    if (!S) {
      statusMark.textContent = '✗';
      status.classList.add('bad');
      addLine(statusBody, 'ef-status-text', problem || '', false);
      bStep.disabled = true;
      bAll.disabled = true;
      return;
    }
    callLine.appendChild(el('code', null, kind.name + '::iterator it = easyfind(c, ' + S.v + ');'));

    // the container: one cell per element, then the end() cell
    var n = S.arr.length;
    S.arr.forEach(function (x, idx) {
      var cls = 'ef-cell';
      var mark = '';
      if (idx < S.i) { cls += ' passed'; mark = '≠'; }
      if (S.found === idx) { cls += ' hit'; mark = '='; }
      var current = idx === S.i && !S.done || S.found === idx;
      if (current) cls += ' current';
      var li = el('li', cls);
      if (kind.random) li.appendChild(el('span', 'ef-idx', '[' + idx + ']'));
      li.appendChild(el('code', 'ef-val', String(x)));
      li.appendChild(el('span', 'ef-mark', mark));
      var tags = [];
      if (idx === 0) tags.push('begin()');
      if (current) tags.push('it');
      li.appendChild(el('span', 'ef-tag', tags.join(' ')));
      if (current) li.setAttribute('aria-current', 'step');
      cellsBox.appendChild(li);
    });
    var endCell = el('li', 'ef-cell end' + (S.i >= n ? ' current' : ''));
    if (kind.random) endCell.appendChild(el('span', 'ef-idx', '[' + n + ']'));
    endCell.appendChild(el('code', 'ef-val', 'end()'));
    endCell.appendChild(el('span', 'ef-mark', ''));
    var endTags = [];
    if (n === 0) endTags.push('begin()');
    if (S.i >= n) endTags.push('it');
    endCell.appendChild(el('span', 'ef-tag', endTags.join(' ')));
    if (S.i >= n) endCell.setAttribute('aria-current', 'step');
    cellsBox.appendChild(endCell);
    note.textContent = tr(kind.random ? 'noteRandom' : 'noteList');

    S.log.forEach(function (l) { logBox.appendChild(el('li', null, l)); });
    if (S.log.length === 0) logBox.appendChild(el('li', 'ef-none', tr('logEmpty')));
    cmpLine.textContent = fill(tr('cmpLabel'), { n: S.cmp });

    if (!S.done) {
      addLine(statusBody, 'ef-status-text', tr('hint'), false);
      if (S.log.length > 0) addLine(statusBody, 'ef-status-text', S.log[S.log.length - 1], false);
    } else if (S.found >= 0) {
      status.classList.add('good');
      statusMark.textContent = '✓';
      addLine(statusBody, 'ef-status-text', fill(tr('found'), { i: S.found, n: S.found + 1, v: S.v }), false);
      addLine(statusBody, 'ef-status-text', fill(tr(kind.random ? 'posRandom' : 'posList'), { i: S.found }), false);
      addLine(statusBody, 'ef-ret', fill(tr('retFound'), { i: S.found }), true);
      addLine(statusBody, 'ef-status-text', tr('stratFound'), false);
    } else {
      if (strat === 1) {
        status.classList.add('bad');
        statusMark.textContent = '✗';
      } else {
        statusMark.textContent = '∅'; // absent is an ordinary answer for end(): neutral, not an error
      }
      addLine(statusBody, 'ef-status-text', fill(tr('missing'), { v: S.v }), false);
      addLine(statusBody, 'ef-ret', tr(strat === 0 ? 'retEnd' : 'retThrow'), true);
      addLine(statusBody, 'ef-status-text', tr(strat === 0 ? 'stratEnd' : 'stratThrow'), false);
    }
    bStep.disabled = S.done;
    bAll.disabled = S.done;
    if (S.done && (document.activeElement === bStep || document.activeElement === bAll)) bReset.focus();
  }

  bStep.addEventListener('click', function () { step(); render(); });
  bAll.addEventListener('click', function () {
    var guard = 0;
    while (S && !S.done && guard < 100) { step(); guard += 1; }
    render();
  });
  bReset.addEventListener('click', function () { reset(); render(); });
  content.addEventListener('input', function () { reset(); render(); });
  value.addEventListener('input', function () { reset(); render(); });
  kindSel.addEventListener('change', function () { reset(); render(); });
  stratSel.addEventListener('change', function () { render(); });
  [content, value].forEach(function (inp) {
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); step(); render(); }
    });
  });

  reset();
  render();
};
