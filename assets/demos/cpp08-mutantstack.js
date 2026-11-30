(window.Demos = window.Demos || {})['cpp08-mutantstack'] = function (root, T) {
  // Subject (CPP08, version 10.1), ex02, printed p. 12-13: MutantStack is "implemented in terms of a std::stack", offers all its
  // member functions plus iterators; the subject's main must print the same thing with a std::list (push() becomes push_back()).
  // Left: the stack on its default underlying container (std::deque<int>, the protected member c); right: the std::list.
  // top() / pop() on an empty stack are undefined behavior in C++: the demo refuses the call instead of simulating a crash.
  var INT_MIN = -2147483648;
  var INT_MAX = 2147483647;
  var MAXN = 12;
  var KEEP = 12;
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

  // ---- model: the same operations applied to a stack (its container c) and to a list ----
  var C, L, outC, outL, callsC, callsL, verdict;
  function reset() {
    C = [];
    L = [];
    outC = [];
    outL = [];
    callsC = [];
    callsL = [];
    verdict = { cls: '', mark: '', text: tr('hint') };
  }
  function note(a, b) {
    callsC.push(a);
    callsL.push(b);
    if (callsC.length > KEEP) { callsC.shift(); callsL.shift(); }
  }
  function refuse(key) { verdict = { cls: 'bad', mark: '✗', text: tr(key) }; }
  function settle() {
    verdict = { cls: 'good', mark: '✓', text: fill(tr('same'), { n: outC.length }) };
  }

  function doPush(x) {
    if (C.length >= MAXN) { refuse('errFull'); return false; }
    C.push(x);
    L.push(x);
    note('mstack.push(' + x + ');', 'lst.push_back(' + x + ');');
    settle();
    return true;
  }
  function doPop() {
    if (C.length === 0) { refuse('errEmptyPop'); return false; }
    C.pop();
    L.pop();
    note('mstack.pop();', 'lst.pop_back();');
    settle();
    return true;
  }
  function doTop() {
    if (C.length === 0) { refuse('errEmptyTop'); return false; }
    outC.push(String(C[C.length - 1]));
    outL.push(String(L[L.length - 1]));
    note('std::cout << mstack.top() << std::endl;', 'std::cout << lst.back() << std::endl;');
    settle();
    return true;
  }
  function doSize() {
    outC.push(String(C.length));
    outL.push(String(L.length));
    note('std::cout << mstack.size() << std::endl;', 'std::cout << lst.size() << std::endl;');
    settle();
    return true;
  }
  function doIterate() {
    C.forEach(function (x) { outC.push(String(x)); }); // begin() -> end() on c: bottom -> top
    L.forEach(function (x) { outL.push(String(x)); }); // begin() -> end() on the list: first -> last
    note('for (it = mstack.begin(); it != mstack.end(); ++it) std::cout << *it << std::endl;',
      'for (it = lst.begin(); it != lst.end(); ++it) std::cout << *it << std::endl;');
    settle();
    if (C.length === 0) verdict.text = tr('iterEmpty');
    return true;
  }
  function doReplay() {
    reset();
    doPush(5);
    doPush(17);
    doTop();
    doPop();
    doSize();
    doPush(3);
    doPush(5);
    doPush(737);
    doPush(0);
    doIterate();
    note('std::stack<int> s(mstack);', 'std::list<int> s(lst);');
    settle();
    verdict.text = fill(tr('replayDone'), { n: outC.length });
  }

  // ---- screen ----
  var title = el('p', 'ms-title', tr('title'));
  var inField = el('div', 'ms-field');
  var inLabel = el('label', null, tr('valueLabel'));
  var input = el('input');
  input.id = 'ms-in-' + uid;
  inLabel.setAttribute('for', input.id);
  input.type = 'text';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.maxLength = 11;
  input.value = '5';
  inField.appendChild(inLabel);
  inField.appendChild(input);

  var controls = el('div', 'demo-actions ms-controls');
  var bPush = button('push(x)');
  var bPop = button('pop()');
  var bTop = button('top()');
  var bSize = button('size()');
  var bIter = button(tr('iterate'));
  controls.appendChild(bPush);
  controls.appendChild(bPop);
  controls.appendChild(bTop);
  controls.appendChild(bSize);
  controls.appendChild(bIter);
  var controls2 = el('div', 'demo-actions ms-controls');
  var bReplay = button(tr('replay'));
  var bReset = button(tr('restart'), 'btn ms-reset');
  controls2.appendChild(bReplay);
  controls2.appendChild(bReset);

  function panel(titleText, subKey) {
    var box = el('section', 'ms-panel');
    var h = el('h4', 'ms-ptitle');
    h.appendChild(el('code', null, titleText));
    box.appendChild(h);
    box.appendChild(el('p', 'ms-sub', tr(subKey)));
    var cells = el('ol', 'ms-cells');
    cells.setAttribute('aria-label', titleText);
    box.appendChild(cells);
    var dir = el('p', 'ms-dir');
    box.appendChild(dir);
    box.appendChild(el('p', 'ms-lab', tr('callsTitle')));
    var calls = el('pre', 'ms-pre');
    calls.setAttribute('role', 'group');
    calls.setAttribute('aria-label', titleText + ' · ' + tr('callsTitle'));
    box.appendChild(calls);
    box.appendChild(el('p', 'ms-lab', tr('outTitle')));
    var out = el('pre', 'ms-pre ms-out');
    out.setAttribute('role', 'group');
    out.setAttribute('aria-label', titleText + ' · ' + tr('outTitle'));
    box.appendChild(out);
    return { box: box, cells: cells, dir: dir, calls: calls, out: out };
  }
  var left = panel('MutantStack<int> mstack', 'subLeft');
  var right = panel('std::list<int> lst', 'subRight');
  var grid = el('div', 'ms-grid');
  grid.appendChild(left.box);
  grid.appendChild(right.box);

  var sameNote = el('p', 'ms-note', tr('sameNote'));
  var status = el('div', 'ms-status');
  status.setAttribute('role', 'status');
  var statusMark = el('span', 'ms-status-mark');
  var statusText = el('span', 'ms-status-text');
  status.appendChild(statusMark);
  status.appendChild(statusText);

  mount.appendChild(title);
  mount.appendChild(inField);
  mount.appendChild(controls);
  mount.appendChild(controls2);
  mount.appendChild(grid);
  mount.appendChild(sameNote);
  mount.appendChild(status);

  function drawCells(p, data, firstTag, lastTag) {
    p.cells.textContent = '';
    data.forEach(function (x, idx) {
      var li = el('li', 'ms-cell' + (idx === data.length - 1 ? ' last' : ''));
      li.appendChild(el('code', 'ms-val', String(x)));
      var tags = [];
      if (idx === 0) tags.push(firstTag);
      if (idx === data.length - 1) tags.push(lastTag);
      li.appendChild(el('span', 'ms-tag', tags.join(' · ')));
      p.cells.appendChild(li);
    });
    var end = el('li', 'ms-cell end');
    end.appendChild(el('code', 'ms-val', 'end()'));
    end.appendChild(el('span', 'ms-tag', data.length === 0 ? 'begin()' : ''));
    p.cells.appendChild(end);
  }

  function render() {
    drawCells(left, C, 'begin() · ' + tr('bottomTag'), tr('topTag'));
    drawCells(right, L, 'begin()', 'back()');
    left.dir.textContent = tr('dirLeft');
    right.dir.textContent = tr('dirRight');
    left.calls.textContent = callsC.join('\n');
    right.calls.textContent = callsL.join('\n');
    left.out.textContent = outC.join('\n');
    right.out.textContent = outL.join('\n');
    status.classList.remove('good', 'bad');
    if (verdict.cls) status.classList.add(verdict.cls);
    statusMark.textContent = verdict.mark;
    statusText.textContent = verdict.text;
  }

  function parseValue() {
    var t = input.value.trim();
    if (!/^-?\d{1,10}$/.test(t)) return null;
    var n = Number(t) + 0;
    return (n < INT_MIN || n > INT_MAX) ? null : n;
  }
  bPush.addEventListener('click', function () {
    var x = parseValue();
    if (x === null) { verdict = { cls: 'bad', mark: '✗', text: fill(tr('errValue'), { min: INT_MIN, max: INT_MAX }) }; render(); return; }
    doPush(x);
    render();
  });
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); bPush.click(); } });
  bPop.addEventListener('click', function () { doPop(); render(); });
  bTop.addEventListener('click', function () { doTop(); render(); });
  bSize.addEventListener('click', function () { doSize(); render(); });
  bIter.addEventListener('click', function () { doIterate(); render(); });
  bReplay.addEventListener('click', function () { doReplay(); render(); });
  bReset.addEventListener('click', function () { reset(); render(); });

  reset();
  render();
};
