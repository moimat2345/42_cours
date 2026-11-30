(window.Demos = window.Demos || {})['ft_irc-poll-loop'] = function (root, T) {
  // Subject (ft_irc, version 11.0), printed p. 8: ONE poll() for reading, writing and listening; recv/send only when poll says so;
  // no errno after recv/send. The shape of the loop (listen fd at index 0, POLLOUT only with pending output, removal after the loop)
  // is the course's advice. fd numbers: the lowest free number is reused (checked on macOS).
  var LISTEN_FD = 3;
  var MAX_LOG = 150;
  var MAX_PENDING = 6;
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

  // ---- model ----
  var S;
  var bug = false;
  var msg = { text: '', bad: false };

  function reset() {
    S = {
      turn: 0,
      pendingConn: 0,
      entries: [{ fd: LISTEN_FD, events: { inn: true, out: false }, rev: { inn: false, out: false } }],
      clients: {},
      used: {},
      log: []
    };
    S.used[LISTEN_FD] = true;
  }
  function say(kind, key, values) {
    S.log.push({ kind: kind, text: fill(tr(key), values || {}) });
    if (S.log.length > MAX_LOG) S.log.shift();
  }
  function isListen(e) { return e.fd === LISTEN_FD; }
  function computeRev(e) {
    if (isListen(e)) return { inn: S.pendingConn > 0, out: false };
    var c = S.clients[e.fd];
    return { inn: !!c && (c.pendingIn > 0 || c.hup), out: !!c && e.events.out };
  }
  function evText(flags) {
    var list = [];
    if (flags.inn) list.push('POLLIN');
    if (flags.out) list.push('POLLOUT');
    return list.length ? list.join(' | ') : '0';
  }
  function nextFd() {
    var fd = LISTEN_FD + 1;
    while (S.entries.some(function (e) { return e.fd === fd; })) fd += 1;
    return fd;
  }
  function entryOf(fd) {
    for (var i = 0; i < S.entries.length; i++) if (S.entries[i].fd === fd) return S.entries[i];
    return null;
  }
  function lineFor(fd, n) {
    var L = String.fromCharCode(97 + ((fd - LISTEN_FD - 1) % 26));
    var list = ['NICK ' + L, 'USER ' + L + ' 0 * :' + L, 'JOIN #42', 'PING ' + L];
    return list[n % list.length] + '\\r\\n';
  }

  function doTurn() {
    var ready = S.entries.filter(function (e) { var r = computeRev(e); return r.inn || r.out; }).length;
    if (ready === 0) { msg = { text: tr('stNothing'), bad: true }; return; }
    S.turn += 1;
    say('head', 'turnHead', { n: S.turn });
    S.entries.forEach(function (e) { e.rev = computeRev(e); }); // what poll() writes in revents
    say('info', 'pollRet', { n: ready, size: S.entries.length });
    var toRemove = [];
    var i;
    for (i = 0; i < S.entries.length; i++) {
      var e = S.entries[i];
      if (!e.rev.inn && !e.rev.out) continue;
      if (isListen(e)) {
        if (e.rev.inn) {
          S.pendingConn -= 1;
          var fd = nextFd();
          var fresh = !S.used[fd];
          S.used[fd] = true;
          S.entries.push({ fd: fd, events: { inn: true, out: false }, rev: { inn: false, out: false } });
          S.clients[fd] = { lines: 0, out: 0, hup: false, pendingIn: 0, marked: false };
          say('ok', 'accept', { i: i, fd: fd });
          say('info', 'fcntl', { fd: fd });
          if (!fresh) say('info', 'reused', { fd: fd });
          if (S.pendingConn > 0) say('info', 'moreConn', { n: S.pendingConn });
        }
        continue;
      }
      var c = S.clients[e.fd];
      var gone = false;
      if (e.rev.inn) {
        if (c.pendingIn > 0) {
          c.pendingIn -= 1;
          say('ok', 'recv', { i: i, fd: e.fd, line: lineFor(e.fd, c.lines) });
          c.lines += 1;
          c.out += 1;
          if (!e.events.out) { e.events.out = true; say('info', 'queued', { fd: e.fd }); }
          else say('info', 'queuedAgain', { fd: e.fd });
        } else if (c.hup) {
          say('warn', 'recv0', { i: i, fd: e.fd });
          if (bug) {
            S.entries.splice(i, 1);
            delete S.clients[e.fd];
            gone = true;
            say('warn', 'bugErase', { i: i, fd: e.fd });
            var shifted = S.entries[i];
            if (shifted && (shifted.rev.inn || shifted.rev.out)) say('warn', 'bugSkip', { fd: shifted.fd });
            // no i-- : the for loop's ++i jumps over the entry that moved into slot i
          } else {
            c.marked = true;
            toRemove.push(e.fd);
            say('info', 'mark', { fd: e.fd });
          }
        }
      }
      if (!gone && !c.marked && e.rev.out) {
        say('ok', 'send', { i: i, fd: e.fd, n: c.out });
        c.out = 0;
        e.events.out = false;
        say('info', 'sendEmpty', { fd: e.fd });
      }
    }
    toRemove.forEach(function (fd) {
      for (var k = 0; k < S.entries.length; k++) {
        if (S.entries[k].fd === fd) { S.entries.splice(k, 1); break; }
      }
      delete S.clients[fd];
      say('ok', 'after', { fd: fd });
    });
    msg = { text: fill(tr('stTurn'), { n: S.turn }), bad: false };
  }

  // ---- screen ----
  var title = el('p', 'pl-title', tr('title'));

  var bugRow = el('div', 'pl-bug');
  var bugBox = el('input');
  bugBox.type = 'checkbox';
  bugBox.id = 'pl-bug-' + uid;
  var bugLabel = el('label', null, tr('bugLabel'));
  bugLabel.setAttribute('for', bugBox.id);
  bugRow.appendChild(bugBox);
  bugRow.appendChild(bugLabel);
  bugBox.addEventListener('change', function () { bug = bugBox.checked; msg = { text: bug ? tr('stBugOn') : tr('stBugOff'), bad: false }; render(); });

  var evTitle = el('p', 'pl-sub', tr('eventsTitle'));
  var pick = el('div', 'pl-pick');
  var pickLabel = el('label', null, tr('clientLabel'));
  var sel = el('select');
  sel.id = 'pl-sel-' + uid;
  pickLabel.setAttribute('for', sel.id);
  pick.appendChild(pickLabel);
  pick.appendChild(sel);

  var evRow = el('div', 'demo-actions pl-events');
  evRow.setAttribute('role', 'group');
  evRow.setAttribute('aria-label', tr('eventsTitle'));
  var bConn = button(tr('evConnect'));
  var bLine = button(tr('evLine'));
  var bQueue = button(tr('evQueue'));
  var bHup = button(tr('evHup'));
  [bConn, bLine, bQueue, bHup].forEach(function (b) { evRow.appendChild(b); });

  var runRow = el('div', 'demo-actions pl-run');
  var bTurn = button(tr('turn'));
  var bReset = button(tr('restart'), 'btn pl-reset');
  runRow.appendChild(bTurn);
  runRow.appendChild(bReset);

  var vecTitle = el('p', 'pl-sub', tr('vecTitle'));
  var vecWrap = el('div', 'pl-tablewrap');
  vecWrap.tabIndex = 0;
  vecWrap.setAttribute('role', 'group');
  vecWrap.setAttribute('aria-label', tr('vecTitle'));
  var table = el('table', 'pl-table');
  var caption = el('caption', null, tr('vecCaption'));
  table.appendChild(caption);
  var thead = el('thead');
  var hr = el('tr');
  ['hIdx', 'hFd', 'hEvents', 'hRevents', 'hOut', 'hLines', 'hState'].forEach(function (k) { var th = el('th', null, tr(k)); th.scope = 'col'; hr.appendChild(th); });
  thead.appendChild(hr);
  table.appendChild(thead);
  var tbody = el('tbody');
  table.appendChild(tbody);
  vecWrap.appendChild(table);
  var pending = el('p', 'pl-pending');

  var logTitle = el('p', 'pl-sub', tr('logTitle'));
  var logWrap = el('div', 'pl-logwrap');
  logWrap.tabIndex = 0;
  logWrap.setAttribute('role', 'group');
  logWrap.setAttribute('aria-label', tr('logTitle'));
  var logBox = el('ol', 'pl-log');
  logWrap.appendChild(logBox);
  var status = el('div', 'pl-status');
  status.setAttribute('role', 'status');

  mount.appendChild(title);
  mount.appendChild(bugRow);
  mount.appendChild(evTitle);
  mount.appendChild(pick);
  mount.appendChild(evRow);
  mount.appendChild(runRow);
  mount.appendChild(vecTitle);
  mount.appendChild(vecWrap);
  mount.appendChild(pending);
  mount.appendChild(logTitle);
  mount.appendChild(logWrap);
  mount.appendChild(status);

  function selectedFd() {
    var v = parseInt(sel.value, 10);
    return isNaN(v) ? null : v;
  }

  bConn.addEventListener('click', function () {
    if (S.pendingConn >= MAX_PENDING) { msg = { text: tr('stFull'), bad: true }; render(); return; }
    S.pendingConn += 1;
    msg = { text: fill(tr('stConnect'), { n: S.pendingConn }), bad: false };
    render();
  });
  bLine.addEventListener('click', function () {
    var fd = selectedFd();
    var c = fd === null ? null : S.clients[fd];
    if (!c) { msg = { text: tr('stNoClient'), bad: true }; render(); return; }
    if (c.pendingIn >= MAX_PENDING) { msg = { text: tr('stFull'), bad: true }; render(); return; }
    c.pendingIn += 1;
    msg = { text: fill(tr('stLine'), { fd: fd }), bad: false };
    render();
  });
  bQueue.addEventListener('click', function () {
    var fd = selectedFd();
    var c = fd === null ? null : S.clients[fd];
    var e = fd === null ? null : entryOf(fd);
    if (!c || !e) { msg = { text: tr('stNoClient'), bad: true }; render(); return; }
    c.out += 1;
    if (!e.events.out) { e.events.out = true; say('info', 'queued', { fd: fd }); }
    else say('info', 'queuedAgain', { fd: fd });
    msg = { text: fill(tr('stQueue'), { fd: fd }), bad: false };
    render();
  });
  bHup.addEventListener('click', function () {
    var fd = selectedFd();
    var c = fd === null ? null : S.clients[fd];
    if (!c) { msg = { text: tr('stNoClient'), bad: true }; render(); return; }
    c.hup = true;
    msg = { text: fill(tr('stHup'), { fd: fd }), bad: false };
    render();
  });
  sel.addEventListener('change', function () { render(); });
  bTurn.addEventListener('click', function () { doTurn(); render(); });
  bReset.addEventListener('click', function () { reset(); msg = { text: '', bad: false }; render(); });

  function render() {
    // client selector
    var keep = sel.value;
    sel.textContent = '';
    var fds = Object.keys(S.clients).map(function (k) { return parseInt(k, 10); }).sort(function (a, b) { return a - b; });
    if (fds.length === 0) {
      var none = el('option', null, tr('noClient'));
      none.value = '';
      sel.appendChild(none);
    }
    fds.forEach(function (fd) {
      var o = el('option', null, fill(tr('clientOpt'), { fd: fd }));
      o.value = String(fd);
      sel.appendChild(o);
    });
    if (keep !== '' && fds.indexOf(parseInt(keep, 10)) !== -1) sel.value = keep;
    var noClients = fds.length === 0;
    sel.disabled = noClients;
    var cur = selectedFd();
    var cc = cur === null ? null : S.clients[cur];
    bLine.disabled = !cc || cc.hup;
    bQueue.disabled = !cc || cc.hup;
    bHup.disabled = !cc || cc.hup;
    // vector table
    tbody.textContent = '';
    S.entries.forEach(function (e, idx) {
      var tr1 = el('tr');
      var c = S.clients[e.fd];
      var listen = isListen(e);
      tr1.appendChild(el('td', null, String(idx)));
      tr1.appendChild(el('td', 'pl-fd', String(e.fd)));
      tr1.appendChild(el('td', null, evText({ inn: e.events.inn, out: e.events.out })));
      tr1.appendChild(el('td', null, evText(computeRev(e))));
      tr1.appendChild(el('td', null, listen ? '-' : String(c.out)));
      tr1.appendChild(el('td', null, listen ? '-' : String(c.lines)));
      tr1.appendChild(el('td', 'pl-state', listen ? tr('sListen') : (c.hup ? tr('sHup') : tr('sOpen'))));
      tbody.appendChild(tr1);
    });
    pending.textContent = fill(tr('pending'), { n: S.pendingConn });
    // log
    logBox.textContent = '';
    if (S.log.length === 0) logBox.appendChild(el('li', 'pl-none', tr('logEmpty')));
    S.log.forEach(function (l) {
      var li = el('li', 'pl-l ' + l.kind);
      var mark = l.kind === 'ok' ? '✓' : (l.kind === 'warn' ? '⚠' : (l.kind === 'head' ? '▶' : '·'));
      li.appendChild(el('span', 'pl-mark', mark));
      li.appendChild(el('span', 'pl-text', l.text));
      logBox.appendChild(li);
    });
    logWrap.scrollTop = logWrap.scrollHeight;
    // status
    status.classList.remove('good', 'bad');
    status.textContent = '';
    if (msg.text === '') {
      status.appendChild(el('span', null, tr('hint')));
    } else {
      if (msg.bad) status.classList.add('bad');
      else status.classList.add('good');
      status.appendChild(el('span', 'pl-st-mark', msg.bad ? '✗' : '✓'));
      status.appendChild(el('span', null, msg.text));
    }
  }

  reset();
  render();
};
