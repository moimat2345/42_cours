(window.Demos = window.Demos || {})['ft_irc-framing'] = function (root, T) {
  // Subject (ft_irc, version 11.0), printed p. 9: "com^Dman^Dd" must be rebuilt as the command "command".
  // The parsing rules (prefix, command, params, trailing) come from RFC 1459/2812 section 2.3.1; the lenient "\n alone" line end is advice.
  var MAX_PACKETS = 30;
  var MAX_LEN = 200;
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

  // Writes a string where \r and \n are drawn as visible pills (protocol data, never translated).
  function vis(parent, str) {
    var parts = str.split(/(\r|\n)/);
    parts.forEach(function (part) {
      if (part === '') return;
      if (part === '\r') parent.appendChild(el('span', 'ft-ctl', '\\r'));
      else if (part === '\n') parent.appendChild(el('span', 'ft-ctl', '\\n'));
      else parent.appendChild(document.createTextNode(part));
    });
    return parent;
  }
  function visCode(str, cls) { return vis(el('code', cls || 'ft-val'), str); }

  var EX_MSG = tr('exMsg');
  var PRESETS = [
    { key: 'pSubject', packets: ['com', 'man', 'd\n'] },
    { key: 'pSplit', packets: ['NIC', 'K bob\r\n'] },
    { key: 'pBurst', packets: ['PING a\r\nPING b\r\nPRIV'] },
    { key: 'pMsg', packets: ['PRIVMSG #42 :' + EX_MSG + '\r\n'] },
    { key: 'pLower', packets: ['privmsg bob :hi\n'] },
    { key: 'pEmpty', packets: ['\r\n'] },
    { key: 'pNc', packets: ['NICK bob\n'] }
  ];

  // ---- model ----
  var packets = PRESETS[0].packets.slice();
  var S; // { next, buf, recvs, last, strict }
  var strict = false;

  function reset() { S = { next: 0, buf: '', recvs: 0, last: null }; }

  // Extracts every complete line from the buffer (a while loop, never an if).
  function extract() {
    var lines = [];
    var term = strict ? '\r\n' : '\n';
    var pos;
    while ((pos = S.buf.indexOf(term)) !== -1) {
      var line = S.buf.slice(0, pos);
      if (!strict && line.length > 0 && line.charAt(line.length - 1) === '\r') line = line.slice(0, -1);
      S.buf = S.buf.slice(pos + term.length);
      lines.push(line);
    }
    return lines;
  }

  // RFC 2812 2.3.1: [":" prefix SPACE] command *(SPACE param) [SPACE ":" trailing]
  function parse(line) {
    var rest = line;
    var out = { empty: false, prefix: null, command: '', params: [], trailing: false };
    function skipSpaces() { while (rest.charAt(0) === ' ') rest = rest.slice(1); }
    skipSpaces();
    if (rest === '') { out.empty = true; return out; }
    if (rest.charAt(0) === ':') {
      var sp = rest.indexOf(' ');
      out.prefix = sp === -1 ? rest.slice(1) : rest.slice(1, sp);
      rest = sp === -1 ? '' : rest.slice(sp);
      skipSpaces();
    }
    var cmdEnd = rest.indexOf(' ');
    var cmd = cmdEnd === -1 ? rest : rest.slice(0, cmdEnd);
    rest = cmdEnd === -1 ? '' : rest.slice(cmdEnd);
    out.command = cmd.toUpperCase();
    while (true) {
      skipSpaces();
      if (rest === '') break;
      if (rest.charAt(0) === ':') { out.params.push(rest.slice(1)); out.trailing = true; break; }
      var e = rest.indexOf(' ');
      out.params.push(e === -1 ? rest : rest.slice(0, e));
      rest = e === -1 ? '' : rest.slice(e);
    }
    return out;
  }

  function recvNext() {
    if (S.next >= packets.length) return;
    var chunk = packets[S.next];
    S.next += 1;
    S.recvs += 1;
    S.buf += chunk;
    var lines = extract();
    var bytes = typeof TextEncoder === 'function' ? new TextEncoder().encode(chunk).length : chunk.length;
    S.last = { n: S.recvs, bytes: bytes, lines: lines.map(function (l) { return { raw: l, parsed: parse(l) }; }) };
  }

  // ---- screen ----
  var title = el('p', 'ft-title', tr('title'));

  var presetBox = el('div', 'ft-presets');
  presetBox.appendChild(el('p', 'ft-sub', tr('presetsTitle')));
  var presetRow = el('div', 'demo-actions');
  presetRow.setAttribute('role', 'group');
  presetRow.setAttribute('aria-label', tr('presetsTitle'));
  PRESETS.forEach(function (p) {
    var b = button(tr(p.key), 'btn ft-preset');
    b.addEventListener('click', function () {
      packets = p.packets.slice();
      reset();
      setMsg('');
      render();
    });
    presetRow.appendChild(b);
  });
  presetBox.appendChild(presetRow);

  var strictRow = el('div', 'ft-strict');
  var strictBox = el('input');
  strictBox.type = 'checkbox';
  strictBox.id = 'ft-strict-' + uid;
  var strictLabel = el('label', null, tr('strict'));
  strictLabel.setAttribute('for', strictBox.id);
  strictRow.appendChild(strictBox);
  strictRow.appendChild(strictLabel);
  strictBox.addEventListener('change', function () { strict = strictBox.checked; reset(); setMsg(''); render(); });

  var addBox = el('div', 'ft-add');
  var addLabel = el('label', null, tr('addLabel'));
  var addInput = el('input');
  addInput.id = 'ft-add-' + uid;
  addInput.type = 'text';
  addInput.autocomplete = 'off';
  addInput.spellcheck = false;
  addInput.maxLength = MAX_LEN;
  addInput.placeholder = 'PING abc\\r\\n';
  addLabel.setAttribute('for', addInput.id);
  var addRow = el('div', 'demo-actions ft-addrow');
  var bCr = button(fill(tr('insert'), { c: '\\r' }));
  var bLf = button(fill(tr('insert'), { c: '\\n' }));
  var bAdd = button(tr('add'));
  addRow.appendChild(bCr);
  addRow.appendChild(bLf);
  addRow.appendChild(bAdd);
  addBox.appendChild(addLabel);
  addBox.appendChild(addInput);
  addBox.appendChild(addRow);

  function insertAtCaret(text) {
    var start = addInput.selectionStart;
    var end = addInput.selectionEnd;
    if (typeof start !== 'number') { start = addInput.value.length; end = start; }
    var v = addInput.value;
    addInput.value = v.slice(0, start) + text + v.slice(end);
    var caret = start + text.length;
    addInput.focus();
    try { addInput.setSelectionRange(caret, caret); } catch (e) { /* not needed */ }
  }
  bCr.addEventListener('click', function () { insertAtCaret('\\r'); });
  bLf.addEventListener('click', function () { insertAtCaret('\\n'); });
  function addPacket() {
    var text = addInput.value.replace(/\\r/g, '\r').replace(/\\n/g, '\n');
    if (text === '') { setMsg(tr('errEmpty'), true); render(); return; }
    if (packets.length >= MAX_PACKETS) { setMsg(fill(tr('errFull'), { max: MAX_PACKETS }), true); render(); return; }
    packets.push(text);
    addInput.value = '';
    setMsg('');
    render();
  }
  bAdd.addEventListener('click', addPacket);
  addInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); addPacket(); } });

  var controls = el('div', 'demo-actions ft-controls');
  var bNext = button(tr('next'));
  var bRestart = button(tr('restart'), 'btn ft-reset');
  var bClear = button(tr('clear'), 'btn ft-reset');
  controls.appendChild(bNext);
  controls.appendChild(bRestart);
  controls.appendChild(bClear);
  bNext.addEventListener('click', function () { recvNext(); setMsg(''); render(); });
  bRestart.addEventListener('click', function () { reset(); setMsg(''); render(); });
  bClear.addEventListener('click', function () { packets = []; reset(); setMsg(''); render(); });

  var queueTitle = el('p', 'ft-sub', tr('queueTitle'));
  var queueBox = el('ol', 'ft-queue');
  var bufTitle = el('p', 'ft-sub', tr('bufTitle'));
  var bufBox = el('div', 'ft-buf');
  bufBox.setAttribute('role', 'group');
  bufBox.setAttribute('aria-label', tr('bufTitle'));
  var linesTitle = el('p', 'ft-sub', tr('linesTitle'));
  var linesBox = el('div', 'ft-lines');
  var status = el('div', 'ft-status');
  status.setAttribute('role', 'status');
  var userMsg = '';
  var userMsgBad = false;
  function setMsg(text, bad) { userMsg = text; userMsgBad = !!bad; }

  mount.appendChild(title);
  mount.appendChild(presetBox);
  mount.appendChild(strictRow);
  mount.appendChild(addBox);
  mount.appendChild(controls);
  mount.appendChild(queueTitle);
  mount.appendChild(queueBox);
  mount.appendChild(bufTitle);
  mount.appendChild(bufBox);
  mount.appendChild(linesTitle);
  mount.appendChild(linesBox);
  mount.appendChild(status);

  function paramsText(list) { return '[' + list.map(function (p) { return p === '' ? '""' : p; }).join(', ') + ']'; }

  function render() {
    // queue
    queueBox.textContent = '';
    if (packets.length === 0) queueBox.appendChild(el('li', 'ft-none', tr('queueEmpty')));
    packets.forEach(function (p, idx) {
      var done = idx < S.next;
      var nextOne = idx === S.next;
      var li = el('li', 'ft-pkt' + (done ? ' done' : '') + (nextOne ? ' next' : ''));
      li.appendChild(el('span', 'ft-pkt-mark', done ? '✓' : (nextOne ? '▶' : '')));
      li.appendChild(visCode(p));
      if (nextOne) li.setAttribute('aria-current', 'step');
      queueBox.appendChild(li);
    });
    // buffer
    bufBox.textContent = '';
    if (S.buf === '') bufBox.appendChild(el('span', 'ft-none', tr('bufEmpty')));
    else bufBox.appendChild(visCode(S.buf, 'ft-val ft-bufval'));
    // lines of the last recv
    linesBox.textContent = '';
    if (S.last === null) {
      linesBox.appendChild(el('p', 'ft-none', tr('linesHint')));
    } else if (S.last.lines.length === 0) {
      linesBox.appendChild(el('p', 'ft-none', tr('linesNone')));
    } else {
      S.last.lines.forEach(function (ln, idx) {
        var card = el('div', 'ft-line');
        var head = el('div', 'ft-line-head');
        head.appendChild(el('span', 'ft-k', fill(tr('lineN'), { n: idx + 1 })));
        head.appendChild(visCode(ln.raw));
        card.appendChild(head);
        var pr = ln.parsed;
        if (pr.empty) {
          card.appendChild(el('p', 'ft-ignored', tr('lineEmpty')));
        } else if (pr.command === '') {
          card.appendChild(el('p', 'ft-ignored', tr('lineNoCmd')));
        } else {
          var row1 = el('div', 'ft-row');
          row1.appendChild(el('span', 'ft-k', tr('kCommand')));
          row1.appendChild(el('code', 'ft-val ft-cmd', pr.command));
          card.appendChild(row1);
          if (pr.prefix !== null) {
            var rowP = el('div', 'ft-row');
            rowP.appendChild(el('span', 'ft-k', tr('kPrefix')));
            rowP.appendChild(el('code', 'ft-val', pr.prefix));
            card.appendChild(rowP);
          }
          var row2 = el('div', 'ft-row');
          row2.appendChild(el('span', 'ft-k', tr('kParams')));
          row2.appendChild(el('code', 'ft-val', paramsText(pr.params)));
          card.appendChild(row2);
          if (pr.trailing) card.appendChild(el('p', 'ft-note', tr('trailingNote')));
        }
        linesBox.appendChild(card);
      });
    }
    // status
    status.classList.remove('good', 'bad');
    status.textContent = '';
    if (userMsg !== '') {
      if (userMsgBad) status.classList.add('bad');
      status.appendChild(el('span', 'ft-st-mark', userMsgBad ? '✗' : ''));
      status.appendChild(el('span', null, userMsg));
    } else if (S.last === null) {
      status.appendChild(el('span', null, packets.length === 0 ? tr('queueEmpty') : tr('hint')));
    } else {
      var head = S.last.lines.length === 0 ? tr('stNoLine') : tr('stLines');
      var txt = fill(head, { n: S.last.n, bytes: S.last.bytes, lines: S.last.lines.length });
      status.classList.add(S.last.lines.length === 0 ? 'wait' : 'good');
      status.appendChild(el('span', 'ft-st-mark', S.last.lines.length === 0 ? '…' : '✓'));
      status.appendChild(el('span', null, txt));
      var restWrap = el('span', 'ft-st-rest');
      restWrap.appendChild(document.createTextNode(tr('stRest') + ' '));
      if (S.buf === '') restWrap.appendChild(document.createTextNode(tr('bufEmpty')));
      else restWrap.appendChild(visCode(S.buf));
      status.appendChild(restWrap);
      if (strict && S.buf.indexOf('\n') !== -1 && S.buf.indexOf('\r\n') === -1) {
        status.appendChild(el('span', 'ft-st-extra', tr('strictHint')));
      }
      if (S.next >= packets.length) status.appendChild(el('span', 'ft-st-extra', tr('stEnd')));
    }
    bNext.disabled = S.next >= packets.length;
    bClear.disabled = packets.length === 0;
  }

  reset();
  render();
};
