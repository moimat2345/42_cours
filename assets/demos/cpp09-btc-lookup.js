(window.Demos = window.Demos || {})['cpp09-btc-lookup'] = function (root, T) {
  // Subject (CPP09, version 3.3), ex00, printed p. 9-10: lines "date | value", a valid date is Year-Month-Day, a valid value is a float or a
  // positive integer between 0 and 1000, the rate of the closest LOWER date is used, and the four error messages below.
  // The database is an illustrative extract (the real data.csv is not reproduced here).
  var MSG_NEG = 'Error: not a positive number.';
  var MSG_BIG = 'Error: too large a number.';
  var MSG_BAD = 'Error: bad input => ';
  var DEFAULT_DB = '2009-01-02,0\n2011-01-03,0.3\n2011-01-06,0.32\n2012-01-11,7.1';
  var SUBJECT_LINES = ['2011-01-03 | 3', '2011-01-03 | 2', '2011-01-03 | 1', '2011-01-03 | 1.2', '2011-01-09 | 1', '2012-01-11 | -1', '2001-42-42', '2012-01-11 | 1', '2012-01-11 | 2147483648'];
  var EXTRA_LINES = ['2012-02-29 | 1', '2011-02-29 | 1', '2008-12-31 | 1', '2011-01-03 | abc', '2011-01-03 | 1000', '2011-01-03 | 1000.5'];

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

  // std::cout << double : %g with 6 significant digits, trailing zeros removed
  function fmtG(x) {
    if (x !== x) return 'nan';
    if (x === Infinity) return 'inf';
    if (x === -Infinity) return '-inf';
    if (x === 0) return (1 / x < 0) ? '-0' : '0';
    var neg = x < 0;
    var parts = Math.abs(x).toExponential(30).split('e');
    var digits = parts[0].replace('.', '');
    var p = parseInt(parts[1], 10);
    var d6 = digits.slice(0, 6);
    var rest = digits.slice(6);
    var up;
    if (rest.charAt(0) > '5') up = true;
    else if (rest.charAt(0) < '5') up = false;
    else if (/[1-9]/.test(rest.slice(1))) up = true;
    else up = (parseInt(d6.charAt(5), 10) % 2) === 1;
    if (up) {
      var n = parseInt(d6, 10) + 1;
      if (n === 1000000) { d6 = '100000'; p += 1; } else d6 = String(n);
    }
    var out;
    if (p < -4 || p >= 6) {
      var frac = d6.slice(1).replace(/0+$/, '');
      var ae = Math.abs(p);
      out = d6.charAt(0) + (frac ? '.' + frac : '') + 'e' + (p < 0 ? '-' : '+') + (ae < 10 ? '0' : '') + ae;
    } else if (p >= 0) {
      var f2 = d6.slice(p + 1).replace(/0+$/, '');
      out = d6.slice(0, p + 1) + (f2 ? '.' + f2 : '');
    } else {
      out = '0.' + new Array(-p).join('0') + d6.replace(/0+$/, '');
    }
    return (neg ? '-' : '') + out;
  }

  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
  function daysIn(y, m) {
    var d = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
    return m === 2 && isLeap(y) ? 29 : d;
  }

  // The database textarea: "date,rate" lines. Keys are compared as strings, like a std::map<std::string, double>.
  function parseDb(text) {
    var rows = {};
    var ignored = 0;
    text.split('\n').forEach(function (raw) {
      var line = raw.trim();
      if (line === '') return;
      var m = /^(\d{4}-\d{2}-\d{2}),\s*([0-9]*\.?[0-9]+)$/.exec(line);
      if (!m) { ignored += 1; return; }
      rows[m[1]] = parseFloat(m[2]);
    });
    var keys = Object.keys(rows).sort();
    return { keys: keys, rows: rows, ignored: ignored };
  }

  // One input line -> { steps: [{ok, text}], out, db: {lower, kept} }
  function evaluate(line, db) {
    var res = { steps: [], out: '', lower: null, kept: null, bad: true };
    function step(kind, text) { res.steps.push({ kind: kind, text: text }); }
    var sep = line.indexOf(' | ');
    if (sep < 0) {
      step('bad', tr('sSplitNo'));
      res.out = MSG_BAD + line;
      return res;
    }
    var date = line.slice(0, sep);
    var valueText = line.slice(sep + 3);
    step('ok', fill(tr('sSplitOk'), { date: date, value: valueText }));
    var dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    if (!dm) {
      step('bad', fill(tr('sDateFormat'), { date: date }));
      res.out = MSG_BAD + line;
      return res;
    }
    var y = parseInt(dm[1], 10);
    var mo = parseInt(dm[2], 10);
    var d = parseInt(dm[3], 10);
    if (mo < 1 || mo > 12 || d < 1 || d > daysIn(y, mo)) {
      step('bad', fill(tr('sDateCal'), { date: date }));
      res.out = MSG_BAD + line;
      return res;
    }
    step('ok', fill(tr('sDateOk'), { date: date }) + (mo === 2 && d === 29 ? ' ' + tr('sLeap') : ''));
    if (!/^[+-]?([0-9]+\.?[0-9]*|\.[0-9]+)$/.test(valueText)) {
      step('bad', fill(tr('sValueFormat'), { value: valueText }));
      res.out = MSG_BAD + line;
      return res;
    }
    var v = parseFloat(valueText);
    if (v < 0) {
      step('bad', fill(tr('sValueNeg'), { v: fmtG(v) }));
      res.out = MSG_NEG;
      return res;
    }
    if (v > 1000) {
      step('bad', fill(tr('sValueBig'), { v: fmtG(v) }));
      res.out = MSG_BIG;
      return res;
    }
    step('ok', fill(tr('sValueOk'), { v: fmtG(v) }));
    // lower_bound: first key >= date
    var keys = db.keys;
    var i = 0;
    while (i < keys.length && keys[i] < date) i += 1;
    res.lower = i < keys.length ? i : keys.length;
    var foundText = i < keys.length ? keys[i] : tr('sEnd');
    step('info', fill(tr('sLower'), { date: date, found: foundText }));
    var kept;
    if (i < keys.length && keys[i] === date) {
      kept = i;
      step('ok', tr('sExact'));
    } else if (i === 0) {
      step('bad', tr('sNoBefore'));
      res.out = fill(tr('outEarly'), { date: date });
      return res;
    } else {
      kept = i - 1;
      step('ok', fill(tr('sBack'), { key: keys[kept] }));
    }
    res.kept = kept;
    var rate = db.rows[keys[kept]];
    var prod = v * rate;
    step('ok', fill(tr('sCompute'), { v: fmtG(v), rate: fmtG(rate), raw: String(prod), shown: fmtG(prod) }));
    res.out = date + ' => ' + fmtG(v) + ' = ' + fmtG(prod);
    res.bad = false;
    return res;
  }

  // ---- UI ----
  var uid = Math.floor(Math.random() * 1e9);
  function labelled(tag, id, labelText) {
    var wrap = el('div', 'bt-field');
    var label = el('label', null, labelText);
    label.setAttribute('for', id);
    var ctl = el(tag);
    ctl.id = id;
    wrap.appendChild(label);
    wrap.appendChild(ctl);
    return { wrap: wrap, ctl: ctl };
  }

  var title = el('p', 'bt-title', tr('title'));
  var note = el('p', 'bt-note', tr('dbNote'));

  var dbField = labelled('textarea', 'bt-db-' + uid, tr('dbLabel'));
  var dbBox = dbField.ctl;
  dbBox.rows = 5;
  dbBox.spellcheck = false;
  dbBox.value = DEFAULT_DB;

  var lineField = labelled('input', 'bt-line-' + uid, tr('lineLabel'));
  var lineInput = lineField.ctl;
  lineInput.type = 'text';
  lineInput.autocomplete = 'off';
  lineInput.spellcheck = false;
  lineInput.maxLength = 60;
  lineInput.value = SUBJECT_LINES[4];
  var runBtn = button(tr('run'), 'btn bt-run');
  var lineRow = el('div', 'bt-line-row');
  lineRow.appendChild(lineField.wrap);
  lineRow.appendChild(runBtn);

  function presetGroup(titleKey, lines) {
    var box = el('div', 'bt-presets');
    box.appendChild(el('p', 'bt-sub', tr(titleKey)));
    var row = el('div', 'demo-actions');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', tr(titleKey));
    lines.forEach(function (l) {
      var b = button(l, 'btn bt-preset');
      b.addEventListener('click', function () {
        lineInput.value = l;
        render();
      });
      row.appendChild(b);
    });
    box.appendChild(row);
    return box;
  }

  var tableBox = el('div', 'bt-table');
  var stepsTitle = el('p', 'bt-sub', tr('stepsTitle'));
  var stepsList = el('ol', 'bt-steps');
  var outTitle = el('p', 'bt-sub', tr('outLabel'));
  var outBox = el('div', 'bt-out');
  outBox.setAttribute('role', 'status');
  var outMark = el('span', 'bt-out-mark');
  var outText = el('code', 'bt-out-text');
  outBox.appendChild(outMark);
  outBox.appendChild(outText);

  mount.appendChild(title);
  mount.appendChild(note);
  mount.appendChild(dbField.wrap);
  mount.appendChild(tableBox);
  mount.appendChild(lineRow);
  mount.appendChild(presetGroup('presetSubject', SUBJECT_LINES));
  mount.appendChild(presetGroup('presetExtra', EXTRA_LINES));
  mount.appendChild(stepsTitle);
  mount.appendChild(stepsList);
  mount.appendChild(outTitle);
  mount.appendChild(outBox);

  function drawTable(db, res) {
    tableBox.textContent = '';
    var cap = el('p', 'bt-sub', tr('tableTitle'));
    tableBox.appendChild(cap);
    if (db.keys.length === 0) {
      tableBox.appendChild(el('p', 'bt-warn', tr('errDbEmpty')));
      return;
    }
    var list = el('ul', 'bt-keys');
    db.keys.forEach(function (k, idx) {
      var li = el('li', 'bt-key');
      li.appendChild(el('code', 'bt-k', k));
      li.appendChild(el('span', 'bt-r', fmtG(db.rows[k])));
      var tags = [];
      if (res && res.lower === idx) tags.push(tr('tagLower'));
      if (res && res.kept === idx) tags.push(tr('tagKept'));
      if (res && res.lower === idx && res.kept !== idx) li.classList.add('lower');
      if (res && res.kept === idx) li.classList.add('kept');
      if (tags.length) li.appendChild(el('span', 'bt-tag', tags.join(' ')));
      list.appendChild(li);
    });
    if (res && res.lower === db.keys.length) {
      var endLi = el('li', 'bt-key bt-end lower');
      endLi.appendChild(el('code', 'bt-k', 'end()'));
      endLi.appendChild(el('span', 'bt-tag', tr('tagLower')));
      list.appendChild(endLi);
    }
    tableBox.appendChild(list);
    if (db.ignored > 0) tableBox.appendChild(el('p', 'bt-warn', fill(tr('dbIgnored'), { n: db.ignored })));
  }

  function render() {
    var db = parseDb(dbBox.value);
    var line = lineInput.value;
    stepsList.textContent = '';
    if (line.trim() === '') {
      drawTable(db, null);
      stepsList.appendChild(el('li', 'bt-step info', tr('errLineEmpty')));
      outBox.className = 'bt-out';
      outMark.textContent = '';
      outText.textContent = '';
      return;
    }
    if (db.keys.length === 0) {
      drawTable(db, null);
      stepsList.appendChild(el('li', 'bt-step bad', tr('errDbEmpty')));
      outBox.className = 'bt-out bad';
      outMark.textContent = '✗';
      outText.textContent = tr('errDbEmpty');
      return;
    }
    var res = evaluate(line, db);
    drawTable(db, res);
    res.steps.forEach(function (s) {
      var li = el('li', 'bt-step ' + s.kind);
      li.appendChild(el('span', 'bt-step-mark', s.kind === 'ok' ? '✓' : (s.kind === 'bad' ? '✗' : '•')));
      li.appendChild(el('span', 'bt-step-text', s.text));
      stepsList.appendChild(li);
    });
    outBox.className = 'bt-out ' + (res.bad ? 'bad' : 'good');
    outMark.textContent = res.bad ? '✗' : '✓';
    outText.textContent = res.out;
  }

  dbBox.addEventListener('input', render);
  lineInput.addEventListener('input', render);
  runBtn.addEventListener('click', render);
  lineInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); render(); }
  });
  render();
};
