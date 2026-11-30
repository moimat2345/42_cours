(window.Demos = window.Demos || {})['cpp08-span'] = function (root, T) {
  // Subject (CPP08, version 10.1), ex01, printed p. 10-11: a Span holding at most N integers (N: unsigned int, the only constructor
  // parameter), addNumber() that throws when full, shortestSpan() / longestSpan() that throw with fewer than two numbers, and a way
  // to add a range of iterators. The checks (capacity tested BEFORE inserting a range) and the unsigned return type are choices
  // of the course.
  var INT_MIN = -2147483648;
  var INT_MAX = 2147483647;
  var CAP_MAX = 100000;
  var RANGE_MAX = 200;
  var SHOWN = 24;
  var RANDOM_COUNT = 10000;
  var PRESETS = [
    { key: 'p1', cap: 5, nums: [6, 3, 17, 9, 11], range: '' },
    { key: 'p2', cap: 2, nums: [5, 5], range: '' },
    { key: 'p3', cap: 5, nums: [1, 50], range: '7 8 9 10' },
    { key: 'p4', cap: 2, nums: [INT_MIN, INT_MAX], range: '' },
    { key: 'p5', cap: 3, nums: [42], range: '' }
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
  var uid = Math.floor(Math.random() * 1e9);

  // ---- parsing ----
  function parseOne(tok) {
    if (!/^-?\d{1,10}$/.test(tok)) return null;
    var n = Number(tok) + 0;
    return (n < INT_MIN || n > INT_MAX) ? null : n;
  }
  function parseList(text) {
    var t = text.trim();
    if (t === '') return { ok: false, why: 'errRangeEmpty' };
    var toks = t.split(/[\s,;]+/).filter(function (s) { return s !== ''; });
    if (toks.length > RANGE_MAX) return { ok: false, why: 'errRangeCount', max: RANGE_MAX };
    var out = [];
    for (var i = 0; i < toks.length; i++) {
      var n = parseOne(toks[i]);
      if (n === null) return { ok: false, why: 'errRangeItem', tok: toks[i] };
      out.push(n);
    }
    return { ok: true, list: out };
  }

  // ---- model (the Span: capacity + the numbers in insertion order) ----
  var S = { cap: 0, nums: [] };
  var R = null; // { cls, mark, parts: [{ cls, text, code }] }
  var LOG = [];
  function sortedCopy() { return S.nums.slice().sort(function (a, b) { return a - b; }); }
  function addNumber(x) {
    if (S.nums.length >= S.cap) return false;
    S.nums.push(x);
    return true;
  }
  function addRange(list) {
    if (list.length > S.cap - S.nums.length) return false; // checked before anything is inserted
    for (var i = 0; i < list.length; i++) S.nums.push(list[i]);
    return true;
  }
  function shortest() {
    var s = sortedCopy();
    var best = s[1] - s[0];
    var at = 0;
    for (var i = 2; i < s.length; i++) {
      var g = s[i] - s[i - 1];
      if (g < best) { best = g; at = i - 1; }
    }
    return { v: best, a: s[at], b: s[at + 1], sorted: s };
  }
  function longest() {
    var mn = S.nums[0];
    var mx = S.nums[0];
    for (var i = 1; i < S.nums.length; i++) {
      if (S.nums[i] < mn) mn = S.nums[i];
      if (S.nums[i] > mx) mx = S.nums[i];
    }
    return { v: mx - mn, a: mn, b: mx };
  }
  function pushLog(text) {
    LOG.push(text);
    if (LOG.length > 8) LOG.shift();
  }
  function numsText(list) {
    var shown = list.slice(0, SHOWN).join(' ');
    return list.length > SHOWN ? shown + ' … (' + list.length + ')' : shown;
  }
  function sizeInfo() { return { size: S.nums.length, cap: S.cap }; }
  function ok(parts) { R = { cls: 'good', mark: '✓', parts: parts }; }
  function ex(parts) { R = { cls: 'bad', mark: '✗', parts: parts }; }
  function info(text) { R = { cls: '', mark: '', parts: [{ cls: 'sp-text', text: text }] }; }

  // ---- screen ----
  var title = el('p', 'sp-title', tr('title'));

  function field(labelKey, control, cls) {
    var box = el('div', 'sp-field' + (cls ? ' ' + cls : ''));
    var lab = el('label', null, tr(labelKey));
    control.id = 'sp-' + labelKey + '-' + uid;
    lab.setAttribute('for', control.id);
    box.appendChild(lab);
    box.appendChild(control);
    return box;
  }
  function textInput(max, value) {
    var i = el('input');
    i.type = 'text';
    i.autocomplete = 'off';
    i.spellcheck = false;
    i.maxLength = max;
    i.value = value;
    return i;
  }

  var capInput = textInput(6, '5');
  var bCreate = button(tr('create'));
  var rowCap = el('div', 'sp-row');
  rowCap.appendChild(field('capLabel', capInput));
  rowCap.appendChild(bCreate);

  var numInput = textInput(11, '6');
  var bAdd = button(tr('add'));
  var rowAdd = el('div', 'sp-row');
  rowAdd.appendChild(field('numLabel', numInput));
  rowAdd.appendChild(bAdd);

  var rangeInput = el('textarea');
  rangeInput.rows = 2;
  rangeInput.maxLength = 2400;
  rangeInput.spellcheck = false;
  rangeInput.value = '10 20 30';
  var bRange = button(tr('addRange'));
  var bRandom = button(fill(tr('addRandom'), { n: tr('randomCountText') }));
  var rangeBox = el('div', 'sp-rangebox');
  rangeBox.appendChild(field('rangeLabel', rangeInput));
  var rangeBtns = el('div', 'demo-actions');
  rangeBtns.appendChild(bRange);
  rangeBtns.appendChild(bRandom);
  rangeBox.appendChild(rangeBtns);

  var presetBox = el('div', 'sp-presets');
  presetBox.appendChild(el('p', 'sp-sub', tr('presetsTitle')));
  var presetRow = el('div', 'demo-actions');
  presetRow.setAttribute('role', 'group');
  presetRow.setAttribute('aria-label', tr('presetsTitle'));
  PRESETS.forEach(function (p) {
    var b = button(tr(p.key), 'btn sp-preset');
    b.addEventListener('click', function () {
      S = { cap: p.cap, nums: p.nums.slice() };
      capInput.value = String(p.cap);
      if (p.range) rangeInput.value = p.range;
      LOG = [];
      pushLog(fill(tr('lPreset'), { cap: p.cap, n: p.nums.length }));
      info(tr('hintPreset'));
      render();
    });
    presetRow.appendChild(b);
  });
  presetBox.appendChild(presetRow);

  var queries = el('div', 'demo-actions sp-queries');
  var bShort = button('shortestSpan()');
  var bLong = button('longestSpan()');
  queries.appendChild(bShort);
  queries.appendChild(bLong);

  var gaugeTitle = el('p', 'sp-sub', tr('storedTitle'));
  var gauge = el('p', 'sp-gauge');
  var bar = el('div', 'sp-bar');
  bar.setAttribute('aria-hidden', 'true');
  var barFill = el('div', 'sp-bar-fill');
  bar.appendChild(barFill);
  var chips = el('ol', 'sp-chips');
  chips.setAttribute('aria-label', tr('storedTitle'));
  var status = el('div', 'sp-status');
  status.setAttribute('role', 'status');
  var statusMark = el('span', 'sp-status-mark');
  var statusBody = el('div', 'sp-status-body');
  status.appendChild(statusMark);
  status.appendChild(statusBody);
  var logTitle = el('p', 'sp-sub', tr('logTitle'));
  var logBox = el('ol', 'sp-log');

  mount.appendChild(title);
  mount.appendChild(rowCap);
  mount.appendChild(rowAdd);
  mount.appendChild(rangeBox);
  mount.appendChild(presetBox);
  mount.appendChild(queries);
  mount.appendChild(gaugeTitle);
  mount.appendChild(gauge);
  mount.appendChild(bar);
  mount.appendChild(chips);
  mount.appendChild(status);
  mount.appendChild(logTitle);
  mount.appendChild(logBox);

  function render() {
    gauge.textContent = fill(tr('gauge'), { size: S.nums.length, cap: S.cap });
    barFill.style.width = (S.cap === 0 ? 0 : Math.min(100, Math.round(100 * S.nums.length / S.cap))) + '%';
    chips.textContent = '';
    S.nums.slice(0, SHOWN).forEach(function (x) { chips.appendChild(el('li', 'sp-chip', String(x))); });
    if (S.nums.length > SHOWN) chips.appendChild(el('li', 'sp-chip more', fill(tr('more'), { k: S.nums.length - SHOWN })));
    if (S.nums.length === 0) chips.appendChild(el('li', 'sp-chip none', tr('none')));
    status.classList.remove('good', 'bad');
    statusMark.textContent = '';
    statusBody.textContent = '';
    if (R) {
      if (R.cls) status.classList.add(R.cls);
      statusMark.textContent = R.mark;
      R.parts.forEach(function (p) {
        var line = el('p', p.cls);
        if (p.code) line.appendChild(el('code', null, p.text));
        else line.textContent = p.text;
        statusBody.appendChild(line);
      });
    }
    logBox.textContent = '';
    LOG.forEach(function (l) { logBox.appendChild(el('li', null, l)); });
    if (LOG.length === 0) logBox.appendChild(el('li', 'sp-none', tr('logEmpty')));
  }

  // ---- actions ----
  function doCreate() {
    var t = capInput.value.trim();
    if (!/^\d{1,6}$/.test(t) || Number(t) > CAP_MAX) {
      ex([{ cls: 'sp-text', text: fill(tr('errCap'), { max: CAP_MAX }) }]);
      render();
      return;
    }
    S = { cap: Number(t), nums: [] };
    LOG = [];
    pushLog(fill(tr('lCreate'), { cap: S.cap }));
    info(tr('hint'));
    render();
  }
  function doAdd() {
    var x = parseOne(numInput.value.trim());
    if (x === null) {
      ex([{ cls: 'sp-text', text: fill(tr('errNum'), { min: INT_MIN, max: INT_MAX }) }]);
      render();
      return;
    }
    var before = sizeInfo();
    if (addNumber(x)) {
      pushLog(fill(tr('lAdd'), { x: x, size: S.nums.length, cap: S.cap }));
      ok([{ cls: 'sp-text', text: fill(tr('okAdd'), { x: x, size: S.nums.length, cap: S.cap }) }]);
    } else {
      pushLog(fill(tr('lAddEx'), { x: x }));
      ex([{ cls: 'sp-text', text: fill(tr('exFull'), before) }]);
    }
    render();
  }
  function rangeDone(list) {
    var before = sizeInfo();
    var k = list.length;
    if (addRange(list)) {
      pushLog(fill(tr('lRange'), { k: k, size: S.nums.length, cap: S.cap }));
      ok([{ cls: 'sp-text', text: fill(tr('okRange'), { k: k, size: S.nums.length, cap: S.cap }) }]);
    } else {
      pushLog(fill(tr('lRangeEx'), { k: k }));
      ex([{ cls: 'sp-text', text: fill(tr('exRange'), { k: k, room: before.cap - before.size, size: before.size, cap: before.cap }) }]);
    }
    render();
  }
  function doRange() {
    var p = parseList(rangeInput.value);
    if (!p.ok) {
      ex([{ cls: 'sp-text', text: fill(tr(p.why), { tok: p.tok, max: p.max, min: INT_MIN, imax: INT_MAX }) }]);
      render();
      return;
    }
    rangeDone(p.list);
  }
  function doRandom() {
    var list = [];
    for (var i = 0; i < RANDOM_COUNT; i++) list.push(Math.floor(Math.random() * 2000001) - 1000000);
    rangeDone(list);
  }
  function overflowPart(v) {
    return v > INT_MAX ? [{ cls: 'sp-text sp-warn', text: tr('ovNote') }] : [];
  }
  function doShort() {
    if (S.nums.length < 2) {
      pushLog(fill(tr('lFew'), { fn: 'shortestSpan', size: S.nums.length }));
      ex([{ cls: 'sp-text', text: fill(tr('exFew'), { size: S.nums.length }) }]);
      render();
      return;
    }
    var r = shortest();
    pushLog(fill(tr('lResult'), { fn: 'shortestSpan', v: r.v }));
    ok([
      { cls: 'sp-ret', text: 'sp.shortestSpan() = ' + r.v, code: true },
      { cls: 'sp-text', text: fill(tr('pairShort'), { a: r.a, b: r.b, v: r.v }) },
      { cls: 'sp-text', text: tr('sortedLabel') + ' ' + numsText(r.sorted) },
      { cls: 'sp-text', text: tr('noteShort') }
    ].concat(overflowPart(r.v)));
    render();
  }
  function doLong() {
    if (S.nums.length < 2) {
      pushLog(fill(tr('lFew'), { fn: 'longestSpan', size: S.nums.length }));
      ex([{ cls: 'sp-text', text: fill(tr('exFew'), { size: S.nums.length }) }]);
      render();
      return;
    }
    var r = longest();
    pushLog(fill(tr('lResult'), { fn: 'longestSpan', v: r.v }));
    ok([
      { cls: 'sp-ret', text: 'sp.longestSpan() = ' + r.v, code: true },
      { cls: 'sp-text', text: fill(tr('pairLong'), { a: r.a, b: r.b, v: r.v }) },
      { cls: 'sp-text', text: tr('noteLong') }
    ].concat(overflowPart(r.v)));
    render();
  }

  bCreate.addEventListener('click', doCreate);
  bAdd.addEventListener('click', doAdd);
  bRange.addEventListener('click', doRange);
  bRandom.addEventListener('click', doRandom);
  bShort.addEventListener('click', doShort);
  bLong.addEventListener('click', doLong);
  capInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); doCreate(); } });
  numInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); doAdd(); } });

  S = { cap: 5, nums: [] };
  pushLog(fill(tr('lCreate'), { cap: 5 }));
  info(tr('hint'));
  render();
};
