(window.Demos = window.Demos || {})['cpp09-rpn-stack'] = function (root, T) {
  // Subject (CPP09, version 3.3), ex01, printed p. 11-12: one argument, numbers below 10, tokens + - / *, no brackets, no decimals,
  // the result on the standard output, "Error" on the standard error. The reasons for the errors are choices of the course.
  var EXAMPLES = ['8 9 * 9 - 9 - 9 - 4 - 1 +', '7 7 * 7 -', '1 2 * 2 / 2 * 2 4 - +', '(1 + 1)'];
  var EXTRAS = ['5 1 2 + 4 * + 3 -', '1 0 /', '1 +', '1 2', '9 9 * 9 * 9 * 9 * 9 * 9 * 9 * 9 * 9 * 9 * 9 * 9 * 9 * 9 * 9 * 9 * 9 * 9 * 9 * 9 *'];
  var mount = root.querySelector('.demo-mount');
  mount.classList.add('demo-body');
  mount.textContent = '';

  function tr(key) { return typeof T[key] === 'string' ? T[key] : ''; }
  // BigInt is needed to emulate a 64-bit long; no BigInt literal (nnn) here, so the file still parses on older browsers
  if (typeof BigInt !== 'function') {
    var p = document.createElement('p');
    p.textContent = tr('noBigInt');
    mount.appendChild(p);
    return;
  }
  var ZERO = BigInt(0);
  var LONG_MAX = BigInt('9223372036854775807');
  var LONG_MIN = BigInt('-9223372036854775808');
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

  // ---- model ----
  var S;
  function tokenize(text) {
    var t = text.trim();
    return t === '' ? [] : t.split(/\s+/);
  }
  function reset() {
    S = { tokens: tokenize(input.value), i: 0, stack: [], log: [], done: false, error: null, result: null, last: null };
  }
  function fail(reasonKey, values) {
    S.done = true;
    S.error = fill(tr(reasonKey), values || {});
  }
  function inRange(v) { return v >= LONG_MIN && v <= LONG_MAX; }

  function step() {
    if (S.done) return;
    if (S.tokens.length === 0) { fail('rEmpty'); return; }
    if (S.i >= S.tokens.length) {
      if (S.stack.length === 1) {
        S.done = true;
        S.result = S.stack[0].toString();
        S.log.push(fill(tr('lEnd'), { v: S.result }));
      } else {
        fail('rLeft', { n: S.stack.length });
      }
      return;
    }
    var tok = S.tokens[S.i];
    S.last = S.i;
    if (/^[0-9]$/.test(tok)) {
      S.stack.push(BigInt(tok));
      S.log.push(fill(tr('lPush'), { v: tok }));
      S.i += 1;
      return;
    }
    if (/^[+\-*\/]$/.test(tok)) {
      if (S.stack.length < 2) { fail('rMissing', { op: tok, n: S.stack.length }); return; }
      var b = S.stack.pop();
      var a = S.stack.pop();
      if (tok === '/' && b === ZERO) {
        fail('rDivZero', { a: a.toString() });
        return;
      }
      var r;
      if (tok === '+') r = a + b;
      else if (tok === '-') r = a - b;
      else if (tok === '*') r = a * b;
      else r = a / b; // BigInt division truncates toward zero, like clang's long division
      if (!inRange(r)) { fail('rOverflow', { a: a.toString(), op: tok, b: b.toString() }); return; }
      S.stack.push(r);
      S.log.push(fill(tr('lOp'), { b: b.toString(), a: a.toString(), op: tok, r: r.toString() }));
      S.i += 1;
      return;
    }
    if (/^[0-9]+$/.test(tok)) { fail('rBig', { tok: tok }); return; }
    fail('rToken', { tok: tok });
  }

  // ---- screen ----
  var title = el('p', 'rp-title', tr('title'));
  var inField = el('div', 'rp-field');
  var inLabel = el('label', null, tr('inputLabel'));
  var input = el('input');
  input.id = 'rp-in-' + uid;
  inLabel.setAttribute('for', input.id);
  input.type = 'text';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.maxLength = 90;
  input.value = EXAMPLES[0];
  inField.appendChild(inLabel);
  inField.appendChild(input);

  function presets(titleKey, list) {
    var box = el('div', 'rp-presets');
    box.appendChild(el('p', 'rp-sub', tr(titleKey)));
    var row = el('div', 'demo-actions');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', tr(titleKey));
    list.forEach(function (ex) {
      var b = button(ex, 'btn rp-preset');
      b.addEventListener('click', function () { input.value = ex; reset(); render(); });
      row.appendChild(b);
    });
    box.appendChild(row);
    return box;
  }

  var controls = el('div', 'demo-actions rp-controls');
  var bStep = button(tr('step'));
  var bAll = button(tr('all'));
  var bReset = button(tr('restart'), 'btn rp-reset');
  controls.appendChild(bStep);
  controls.appendChild(bAll);
  controls.appendChild(bReset);

  var tokensTitle = el('p', 'rp-sub', tr('tokensTitle'));
  var tokensBox = el('ol', 'rp-tokens');
  var stackTitle = el('p', 'rp-sub', tr('stackTitle'));
  var stackBox = el('div', 'rp-stack');
  stackBox.setAttribute('role', 'group');
  stackBox.setAttribute('aria-label', tr('stackTitle'));
  var logTitle = el('p', 'rp-sub', tr('logTitle'));
  var logBox = el('ol', 'rp-log');
  var status = el('div', 'rp-status');
  status.setAttribute('role', 'status');
  var statusMark = el('span', 'rp-status-mark');
  var statusStream = el('code', 'rp-stream');
  var statusText = el('span', 'rp-status-text');
  status.appendChild(statusMark);
  status.appendChild(statusStream);
  status.appendChild(statusText);

  mount.appendChild(title);
  mount.appendChild(inField);
  mount.appendChild(presets('presetSubject', EXAMPLES));
  mount.appendChild(presets('presetExtra', EXTRAS));
  mount.appendChild(controls);
  mount.appendChild(tokensTitle);
  mount.appendChild(tokensBox);
  mount.appendChild(stackTitle);
  mount.appendChild(stackBox);
  mount.appendChild(logTitle);
  mount.appendChild(logBox);
  mount.appendChild(status);

  function render() {
    tokensBox.textContent = '';
    if (S.tokens.length === 0) tokensBox.appendChild(el('li', 'rp-tok none', tr('noTokens')));
    S.tokens.forEach(function (t, idx) {
      var cls = 'rp-tok';
      var done = idx < S.i;
      var current = !S.done && idx === S.i;
      var culprit = S.done && S.error && idx === S.last && S.i < S.tokens.length;
      if (done) cls += ' done';
      if (current) cls += ' current';
      if (culprit) cls += ' culprit';
      var li = el('li', cls);
      li.appendChild(el('span', 'rp-tok-mark', done ? '✓' : (culprit ? '✗' : (current ? '▶' : ''))));
      li.appendChild(el('code', null, t));
      if (current) li.setAttribute('aria-current', 'step');
      tokensBox.appendChild(li);
    });
    stackBox.textContent = '';
    if (S.stack.length === 0) stackBox.appendChild(el('p', 'rp-empty', tr('stackEmpty')));
    for (var k = S.stack.length - 1; k >= 0; k--) {
      var cell = el('div', 'rp-cell' + (k === S.stack.length - 1 ? ' top' : ''));
      cell.appendChild(el('code', null, S.stack[k].toString()));
      if (k === S.stack.length - 1) cell.appendChild(el('span', 'rp-top', tr('topTag')));
      stackBox.appendChild(cell);
    }
    logBox.textContent = '';
    S.log.forEach(function (l) { logBox.appendChild(el('li', null, l)); });
    if (S.log.length === 0) logBox.appendChild(el('li', 'rp-none', tr('logEmpty')));
    status.classList.remove('good', 'bad');
    statusMark.textContent = '';
    statusStream.textContent = '';
    statusText.textContent = S.done ? '' : tr('hint');
    if (S.done && S.error) {
      status.classList.add('bad');
      statusMark.textContent = '✗';
      statusStream.textContent = 'stderr: Error';
      statusText.textContent = S.error;
    } else if (S.done) {
      status.classList.add('good');
      statusMark.textContent = '✓';
      statusStream.textContent = 'stdout: ' + S.result;
      statusText.textContent = '';
    }
    bStep.disabled = S.done;
    bAll.disabled = S.done;
  }

  bStep.addEventListener('click', function () { step(); render(); });
  bAll.addEventListener('click', function () {
    var guard = 0;
    while (!S.done && guard < 1000) { step(); guard += 1; }
    render();
  });
  bReset.addEventListener('click', function () { reset(); render(); });
  input.addEventListener('input', function () { reset(); render(); });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); step(); render(); }
  });

  reset();
  render();
};
