// Ford-Johnson (merge-insertion), Knuth TAOCP vol. 3, section 5.3.1 (the subject cites p. 184).
// The core below is pure (no DOM): it was also checked offline, in Node, on every permutation up to n = 10.
(function () {
  // ---- Ford-Johnson core: pure functions, no DOM. Every comparison goes through less() and is counted. ----
  var core = (function () {
    // F(n) = sum for k = 1..n of ceil(log2(3k/4)) ; the smallest j with 2^(j+2) >= 3k gives that ceiling
    function F(n) {
      var s = 0;
      for (var k = 1; k <= n; k++) {
        var j = 0;
        while (Math.pow(2, j + 2) < 3 * k) j++;
        s += j;
      }
      return s;
    }
    // information bound: ceil(log2(n!))
    function infoBound(n) {
      var s = 0;
      for (var k = 2; k <= n; k++) s += Math.log(k) / Math.LN2;
      return Math.ceil(s - 1e-9);
    }
    // insertion order of b2..b_last : groups ending at the Jacobsthal-derived bounds 3, 5, 11, 21, 43...
    // each group goes from its largest index down to the first index after the previous bound
    function order(last) {
      var out = [];
      var prev = 1, j0 = 1, j1 = 1;
      while (prev < last) {
        var next = j1 + 2 * j0;
        j0 = j1;
        j1 = next;
        for (var k = Math.min(j1, last); k > prev; k--) out.push(k);
        prev = j1;
      }
      return out;
    }
    function groupBounds(last) { // 3, 5, 11, ... up to the first one >= last
      var out = [], j0 = 1, j1 = 1;
      while (j1 < last) {
        var next = j1 + 2 * j0;
        j0 = j1;
        j1 = next;
        out.push(j1);
      }
      return out;
    }
    // items: array of {v, id}. top: object filled with the trace of the first level (or null).
    function sortItems(list, st, top) {
      var n = list.length;
      if (n <= 1) return list.slice();
      function less(x, y) { st.count += 1; return x.v < y.v; }
      var m = Math.floor(n / 2);
      var partner = {};
      var larger = [];
      var pairs = [];
      for (var i = 0; i < m; i++) {
        var x = list[2 * i];
        var y = list[2 * i + 1];
        var big, small;
        if (less(x, y)) { big = y; small = x; } else { big = x; small = y; }
        partner[big.id] = small;
        larger.push(big);
        pairs.push({ x: x, y: y, big: big, small: small });
      }
      var straggler = n % 2 === 1 ? list[n - 1] : null;
      var afterPairs = st.count;
      var sortedA = sortItems(larger, st, null);
      var afterRec = st.count;
      var chain = [partner[sortedA[0].id]].concat(sortedA);
      var chain0 = top ? chain.map(function (it) { return it.v; }) : null;
      var pend = [];
      for (var k = 2; k <= m; k++) pend[k] = partner[sortedA[k - 1].id]; // b_k
      var last = m;
      if (straggler) { last = m + 1; pend[m + 1] = straggler; }
      var ord = order(last);
      var steps = [];
      for (var t = 0; t < ord.length; t++) {
        var kk = ord[t];
        var item = pend[kk];
        var hi = kk <= m ? chain.indexOf(sortedA[kk - 1]) : chain.length; // the search stops before a_k
        var lo = 0;
        var before = st.count;
        var size = hi;
        var h = hi;
        while (lo < h) {
          var mid = lo + Math.floor((h - lo) / 2);
          if (less(item, chain[mid])) h = mid; else lo = mid + 1;
        }
        var snap = top ? { range: chain.slice(0, hi).map(function (it) { return it.v; }), aVal: kk <= m ? sortedA[kk - 1].v : null } : {};
        chain.splice(lo, 0, item);
        steps.push({ k: kk, item: item, size: size, pos: lo, comps: st.count - before, isStraggler: kk > m, range: snap.range, aVal: snap.aVal, after: top ? chain.map(function (it) { return it.v; }) : null });
      }
      if (top) {
        top.pairs = pairs;
        top.straggler = straggler;
        top.larger = larger;
        top.sortedA = sortedA;
        top.partner = partner;
        top.order = ord;
        top.steps = steps;
        top.chain0 = chain0;
        top.pend = pend;
        top.pairComps = m;
        top.recComps = afterRec - afterPairs;
        top.m = m;
        top.last = last;
      }
      return chain;
    }
    // values: array of numbers. Returns {sorted, count, top}
    function sort(values, wantTrace) {
      var items = values.map(function (v, i) { return { v: v, id: i }; });
      var st = { count: 0 };
      var top = wantTrace ? {} : null;
      var out = sortItems(items, st, top);
      return { sorted: out.map(function (it) { return it.v; }), items: out, count: st.count, top: top };
    }
    function groups(last) { // the insertion order cut into its groups
      var out = [];
      var prev = 1, j0 = 1, j1 = 1;
      while (prev < last) {
        var next = j1 + 2 * j0;
        j0 = j1;
        j1 = next;
        var g = [];
        for (var k = Math.min(j1, last); k > prev; k--) g.push(k);
        out.push(g);
        prev = j1;
      }
      return out;
    }
    return { F: F, infoBound: infoBound, order: order, groups: groups, groupBounds: groupBounds, sort: sort };
  })();

  var MAX_N = 21;
  var VAL_MIN = -9999;
  var VAL_MAX = 9999;
  var PRESETS = ['3 5 9 7 4', '5 3 5 1 3', '9 4 7 1 8 3 10 2 6 5 11'];

  function demo(root, T) {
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
    function field(id, labelText, width, maxLen) {
      var wrap = el('div', 'fj-field');
      var label = el('label', null, labelText);
      label.setAttribute('for', id);
      var input = el('input');
      input.id = id;
      input.type = 'text';
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.maxLength = maxLen;
      if (width) wrap.style.width = width;
      wrap.appendChild(label);
      wrap.appendChild(input);
      return { wrap: wrap, input: input };
    }
    function list(values) { return '[' + values.join(' ') + ']'; }

    var title = el('p', 'fj-title', tr('title'));
    var seqF = field('fj-seq-' + uid, tr('seqLabel'), null, 130);
    seqF.wrap.classList.add('grow');
    seqF.input.value = PRESETS[2];
    var runBtn = button(tr('run'), 'btn fj-run');
    var topRow = el('div', 'fj-row');
    topRow.appendChild(seqF.wrap);
    topRow.appendChild(runBtn);

    var nF = field('fj-n-' + uid, tr('nLabel'), '7em', 2);
    nF.input.value = '11';
    var rndBtn = button(tr('random'));
    var worstBtn = button(tr('worst'));
    var genRow = el('div', 'fj-row');
    genRow.appendChild(nF.wrap);
    genRow.appendChild(rndBtn);
    genRow.appendChild(worstBtn);

    var presetBox = el('div', 'fj-presets');
    presetBox.appendChild(el('p', 'fj-sub', tr('presetsTitle')));
    var presetRow = el('div', 'demo-actions');
    presetRow.setAttribute('role', 'group');
    presetRow.setAttribute('aria-label', tr('presetsTitle'));
    PRESETS.forEach(function (p) {
      var b = button(p, 'btn fj-preset');
      b.addEventListener('click', function () { seqF.input.value = p; run(''); });
      presetRow.appendChild(b);
    });
    presetBox.appendChild(presetRow);

    var noteBox = el('p', 'fj-note');
    var out = el('div', 'fj-out');
    var status = el('div', 'fj-status');
    status.setAttribute('role', 'status');
    var statusMark = el('span', 'fj-status-mark');
    var statusText = el('span', 'fj-status-text');
    status.appendChild(statusMark);
    status.appendChild(statusText);

    mount.appendChild(title);
    mount.appendChild(topRow);
    mount.appendChild(genRow);
    mount.appendChild(presetBox);
    mount.appendChild(noteBox);
    mount.appendChild(out);
    mount.appendChild(status);

    function setStatus(kind, text) {
      status.classList.remove('good', 'bad');
      if (kind) status.classList.add(kind);
      statusMark.textContent = kind === 'good' ? '✓' : (kind === 'bad' ? '✗' : '');
      statusText.textContent = text;
    }
    function section(titleText) {
      var box = el('div', 'fj-sec');
      box.appendChild(el('h4', 'fj-h', titleText));
      out.appendChild(box);
      return box;
    }
    function row(box, text, cls) {
      var p = el('p', 'fj-line' + (cls ? ' ' + cls : ''));
      p.textContent = text;
      box.appendChild(p);
      return p;
    }

    function parseSeq(text) {
      var toks = text.split(/[\s,]+/).filter(function (t) { return t !== ''; });
      if (toks.length === 0) return { error: tr('errEmpty') };
      if (toks.length > MAX_N) return { error: fill(tr('errTooMany'), { max: MAX_N }) };
      var vals = [];
      for (var i = 0; i < toks.length; i++) {
        if (!/^-?\d{1,4}$/.test(toks[i])) return { error: fill(tr('errBad'), { tok: toks[i], min: VAL_MIN, max: VAL_MAX }) };
        vals.push(parseInt(toks[i], 10));
      }
      return { values: vals };
    }

    function render(values) {
      out.textContent = '';
      var n = values.length;
      var res = core.sort(values, true);
      var F = core.F(n);
      var info = core.infoBound(n);
      if (n === 1) {
        var s0 = section(tr('hTrivial'));
        row(s0, fill(tr('trivial'), { v: values[0] }));
        setStatus('good', fill(tr('verdictOk'), { total: 0, n: n, F: F, info: info }));
        return;
      }
      var t = res.top;
      var m = t.m;

      var s1 = section(tr('h1'));
      t.pairs.forEach(function (p) {
        row(s1, fill(tr('pairLine'), { x: p.x.v, y: p.y.v, big: p.big.v, small: p.small.v }));
      });
      row(s1, t.straggler ? fill(tr('stragglerLine'), { v: t.straggler.v }) : tr('noStraggler'));
      row(s1, fill(tr('pairComps'), { c: t.pairComps }), 'strong');

      var s2 = section(tr('h2'));
      row(s2, fill(tr('recLine'), { larger: list(t.larger.map(function (x) { return x.v; })), sorted: list(t.sortedA.map(function (x) { return x.v; })) }));
      row(s2, tr('recNote'), 'muted');
      row(s2, fill(tr('recComps'), { c: t.recComps }), 'strong');

      var s3 = section(tr('h3'));
      var names = [];
      for (var k = 1; k <= m; k++) {
        names.push(fill(tr('nameLine'), { k: k, a: t.sortedA[k - 1].v, b: t.partner[t.sortedA[k - 1].id].v }));
      }
      row(s3, names.join(' · '));
      row(s3, fill(tr('chainLine'), { chain: list(t.chain0) }));
      if (t.last >= 2) {
        var pend = [];
        for (var q = 2; q <= t.last; q++) pend.push('b' + q + '=' + t.pend[q].v);
        row(s3, fill(tr('pendLine'), { pend: pend.join(' ') }));
      } else {
        row(s3, tr('noPend'));
      }

      var s4 = section(tr('h4'));
      if (t.order.length === 0) {
        row(s4, tr('noInsert'));
      } else {
        var groups = core.groups(t.last).map(function (g) { return g.map(function (k2) { return 'b' + k2; }).join(' '); });
        row(s4, fill(tr('orderLine'), { order: groups.join('  |  ') }));
        row(s4, fill(tr('orderNote'), { bounds: core.groupBounds(t.last).join(', ') }), 'muted');
      }

      var s5 = section(tr('h5'));
      var insTotal = 0;
      t.steps.forEach(function (st) {
        insTotal += st.comps;
        var bound = st.isStraggler ? tr('boundAll') : fill(tr('boundA'), { k: st.k, a: st.aVal });
        var maxC = 0;
        while (Math.pow(2, maxC) < st.size + 1) maxC += 1;
        var line = fill(tr('insLine'), { name: 'b' + st.k, v: st.item.v, range: st.size === 0 ? tr('emptyRange') : list(st.range), size: st.size, bound: bound, pos: st.pos, c: st.comps, max: maxC });
        row(s5, line);
        row(s5, fill(tr('afterLine'), { chain: list(st.after) }), 'muted indent');
      });
      if (t.steps.length === 0) row(s5, tr('noInsert'));

      var s6 = section(tr('h6'));
      row(s6, fill(tr('totLine'), { pairs: t.pairComps, rec: t.recComps, ins: insTotal, total: res.count }), 'strong');
      row(s6, fill(tr('refLine'), { n: n, F: F, info: info }));
      row(s6, fill(tr('sortedLine'), { sorted: list(res.sorted) }));
      if (res.count > F) setStatus('bad', fill(tr('verdictBad'), { total: res.count, n: n, F: F }));
      else setStatus('good', fill(tr('verdictOk'), { total: res.count, n: n, F: F }) + (res.count === F ? ' ' + tr('verdictWorst') : ''));
    }

    function run(note) {
      noteBox.textContent = note || '';
      var p = parseSeq(seqF.input.value);
      if (p.error) {
        out.textContent = '';
        setStatus('bad', p.error);
        return;
      }
      render(p.values);
    }

    function readN() {
      var raw = nF.input.value.trim();
      if (!/^\d{1,2}$/.test(raw)) return NaN;
      var n = parseInt(raw, 10);
      return n >= 1 && n <= MAX_N ? n : NaN;
    }
    function shuffled(n) {
      var p = [];
      for (var i = 1; i <= n; i++) p.push(i);
      for (var j = n - 1; j > 0; j--) {
        var r = Math.floor(Math.random() * (j + 1));
        var x = p[j]; p[j] = p[r]; p[r] = x;
      }
      return p;
    }

    rndBtn.addEventListener('click', function () {
      var n = readN();
      if (isNaN(n)) { out.textContent = ''; noteBox.textContent = ''; setStatus('bad', fill(tr('errN'), { max: MAX_N })); return; }
      var vals = [];
      for (var i = 0; i < n; i++) vals.push(1 + Math.floor(Math.random() * 99));
      seqF.input.value = vals.join(' ');
      run('');
    });
    worstBtn.addEventListener('click', function () {
      var n = readN();
      if (isNaN(n)) { out.textContent = ''; noteBox.textContent = ''; setStatus('bad', fill(tr('errN'), { max: MAX_N })); return; }
      var target = core.F(n);
      var tries = 0;
      var found = null;
      while (tries < 100000 && !found) {
        var cand = shuffled(n);
        tries += 1;
        if (core.sort(cand, false).count === target) found = cand;
      }
      if (!found) { out.textContent = ''; noteBox.textContent = ''; setStatus('bad', fill(tr('worstFail'), { tries: tries })); return; }
      seqF.input.value = found.join(' ');
      run(fill(tr('worstNote'), { c: target, n: n, tries: tries }));
    });
    runBtn.addEventListener('click', function () { run(''); });
    seqF.input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); run(''); } });
    seqF.input.addEventListener('input', function () { run(''); });

    run('');
  }

  (window.Demos = window.Demos || {})['cpp09-ford-johnson'] = demo;
  demo.core = core;
})();
