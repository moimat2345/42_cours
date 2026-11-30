(window.Demos = window.Demos || {})['ft_irc-channel'] = function (root, T) {
  // A tiny SIMULATED IRC server (three example clients). Numerics: RFC 2812 section 5 and https://modern.ircdocs.horse
  // (the reply texts are protocol output, identical on the FR and EN pages). The first parameter of a numeric is the target nick
  // ("*" before registration). 341 uses the modern order "<client> <nick> <channel>". Server password: pass42.
  var SERVER = 'ircserv';
  var PASSWORD = 'pass42';
  var HOST = '127.0.0.1';
  var NAMES = ['alice', 'bob', 'carol'];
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
  function low(s) { return s.toLowerCase(); }

  // ---- parsing (same rules as the framing demo) ----
  function parse(line) {
    var rest = line;
    var out = { cmd: '', p: [] };
    function skip() { while (rest.charAt(0) === ' ') rest = rest.slice(1); }
    skip();
    if (rest.charAt(0) === ':') { var sp = rest.indexOf(' '); rest = sp === -1 ? '' : rest.slice(sp); skip(); }
    var e = rest.indexOf(' ');
    out.cmd = (e === -1 ? rest : rest.slice(0, e)).toUpperCase();
    rest = e === -1 ? '' : rest.slice(e);
    while (true) {
      skip();
      if (rest === '') break;
      if (rest.charAt(0) === ':') { out.p.push(rest.slice(1)); break; }
      var j = rest.indexOf(' ');
      out.p.push(j === -1 ? rest : rest.slice(0, j));
      rest = j === -1 ? '' : rest.slice(j);
    }
    return out;
  }

  // ---- model ----
  var S;
  var note = { key: '', v: {} };
  var speaker = 0;

  function newClient(name) {
    return { name: name, nick: '', passOk: false, user: '', real: '', hasUser: false, registered: false, closed: false, inbox: [] };
  }
  function registerNow(c) {
    c.passOk = true; c.nick = c.name; c.user = c.name; c.hasUser = true; c.registered = true;
    c.inbox.push({ dir: 'in', text: ':' + SERVER + ' 001 ' + c.nick + ' :Welcome to the Internet Relay Network ' + c.nick + '!' + c.user + '@' + HOST });
  }
  function reset(everyone) {
    S = { clients: NAMES.map(newClient), chans: Object.create(null) }; // no inherited keys: names come from the user
    if (!everyone) { registerNow(S.clients[1]); registerNow(S.clients[2]); }
    note = { key: '', v: {} };
    speaker = 0;
  }

  function nickOf(c) { return c.nick === '' ? '*' : c.nick; }
  function prefixOf(c) { return c.nick + '!' + c.user + '@' + HOST; }
  function toClient(c, text) { c.inbox.push({ dir: 'in', text: text }); }
  function rpl(c, code, text) { toClient(c, ':' + SERVER + ' ' + code + ' ' + nickOf(c) + ' ' + text); }
  function byNick(nick) {
    for (var i = 0; i < S.clients.length; i++) {
      var c = S.clients[i];
      if (!c.closed && c.nick !== '' && low(c.nick) === low(nick)) return c;
    }
    return null;
  }
  function getChan(name) { return S.chans[low(name)] || null; }
  function isMember(ch, c) { return ch.members.indexOf(c) !== -1; }
  function isOp(ch, c) { return ch.ops.indexOf(c) !== -1; }
  function bc(ch, text, except) { ch.members.forEach(function (m) { if (m !== except) toClient(m, text); }); }
  function dropMember(ch, c) {
    ch.members = ch.members.filter(function (m) { return m !== c; });
    ch.ops = ch.ops.filter(function (m) { return m !== c; });
    ch.invited = ch.invited.filter(function (m) { return m !== c; });
    if (ch.members.length === 0) delete S.chans[low(ch.name)];
  }
  function validNick(n) { return /^[A-Za-z\[\]\\`_^{|}][A-Za-z0-9\[\]\\`_^{|}\-]{0,8}$/.test(n); }
  function setNote(key, v) { note = { key: key, v: v || {} }; }

  function tryRegister(c) {
    if (!c.registered && c.passOk && c.nick !== '' && c.hasUser) {
      c.registered = true;
      rpl(c, '001', ':Welcome to the Internet Relay Network ' + prefixOf(c));
      setNote('x001', { nick: c.nick });
    }
  }

  function modeString(ch) {
    var m = '+';
    var params = [];
    if (ch.i) m += 'i';
    if (ch.t) m += 't';
    if (ch.k !== '') { m += 'k'; params.push(ch.k); }
    if (ch.l > 0) { m += 'l'; params.push(String(ch.l)); }
    return m + (params.length ? ' ' + params.join(' ') : '');
  }

  function cmdJoin(c, p) {
    if (p.length < 1) { rpl(c, '461', 'JOIN :Not enough parameters'); return setNote('x461'); }
    var name = p[0];
    if (name.charAt(0) !== '#') { rpl(c, '476', name + ' :Bad Channel Mask'); return setNote('x476', { chan: name }); }
    var ch = getChan(name);
    if (ch && isMember(ch, c)) return setNote('xAlready', { chan: ch.name });
    var created = false;
    if (!ch) {
      ch = { name: name, members: [], ops: [], invited: [], topic: '', i: false, t: false, k: '', l: 0 };
      S.chans[low(name)] = ch;
      created = true;
    } else {
      if (ch.i && ch.invited.indexOf(c) === -1) { rpl(c, '473', name + ' :Cannot join channel (+i)'); return setNote('x473', { chan: ch.name }); }
      if (ch.k !== '' && p[1] !== ch.k) { rpl(c, '475', name + ' :Cannot join channel (+k)'); return setNote('x475', { chan: ch.name }); }
      if (ch.l > 0 && ch.members.length >= ch.l) { rpl(c, '471', name + ' :Cannot join channel (+l)'); return setNote('x471', { chan: ch.name, n: ch.members.length, l: ch.l }); }
    }
    ch.invited = ch.invited.filter(function (m) { return m !== c; });
    ch.members.push(c);
    if (created) ch.ops.push(c);
    bc(ch, ':' + prefixOf(c) + ' JOIN ' + ch.name);
    if (ch.topic !== '') rpl(c, '332', ch.name + ' :' + ch.topic);
    rpl(c, '353', '= ' + ch.name + ' :' + ch.members.map(function (m) { return (isOp(ch, m) ? '@' : '') + m.nick; }).join(' '));
    rpl(c, '366', ch.name + ' :End of NAMES list');
    setNote(created ? 'xJoinNew' : 'xJoin', { chan: ch.name, nick: c.nick });
  }

  function cmdPart(c, p) {
    if (p.length < 1) { rpl(c, '461', 'PART :Not enough parameters'); return setNote('x461'); }
    var ch = getChan(p[0]);
    if (!ch) { rpl(c, '403', p[0] + ' :No such channel'); return setNote('x403', { chan: p[0] }); }
    if (!isMember(ch, c)) { rpl(c, '442', ch.name + " :You're not on that channel"); return setNote('x442', { chan: ch.name }); }
    bc(ch, ':' + prefixOf(c) + ' PART ' + ch.name + (p.length > 1 ? ' :' + p[1] : ''));
    dropMember(ch, c);
    setNote('xPart', { chan: ch.name, nick: c.nick });
  }

  function cmdPrivmsg(c, p) {
    if (p.length < 1) { rpl(c, '411', ':No recipient given (PRIVMSG)'); return setNote('x411'); }
    if (p.length < 2 || p[1] === '') { rpl(c, '412', ':No text to send'); return setNote('x412'); }
    var target = p[0];
    var line = ':' + prefixOf(c) + ' PRIVMSG ' + target + ' :' + p[1];
    if (target.charAt(0) === '#') {
      var ch = getChan(target);
      if (!ch) { rpl(c, '401', target + ' :No such nick/channel'); return setNote('x401', { target: target }); }
      if (!isMember(ch, c)) { rpl(c, '404', ch.name + ' :Cannot send to channel'); return setNote('x404', { chan: ch.name }); }
      bc(ch, line, c); // everyone EXCEPT the sender
      return setNote('xMsgChan', { chan: ch.name, nick: c.nick });
    }
    var dest = byNick(target);
    if (!dest) { rpl(c, '401', target + ' :No such nick/channel'); return setNote('x401', { target: target }); }
    toClient(dest, line);
    setNote('xMsgNick', { nick: dest.nick });
  }

  function cmdKick(c, p) {
    if (p.length < 2) { rpl(c, '461', 'KICK :Not enough parameters'); return setNote('x461'); }
    var ch = getChan(p[0]);
    if (!ch) { rpl(c, '403', p[0] + ' :No such channel'); return setNote('x403', { chan: p[0] }); }
    if (!isMember(ch, c)) { rpl(c, '442', ch.name + " :You're not on that channel"); return setNote('x442', { chan: ch.name }); }
    if (!isOp(ch, c)) { rpl(c, '482', ch.name + " :You're not channel operator"); return setNote('x482', { chan: ch.name }); }
    var t = byNick(p[1]);
    if (!t || !isMember(ch, t)) { rpl(c, '441', p[1] + ' ' + ch.name + " :They aren't on that channel"); return setNote('x441', { nick: p[1], chan: ch.name }); }
    bc(ch, ':' + prefixOf(c) + ' KICK ' + ch.name + ' ' + t.nick + ' :' + (p.length > 2 ? p[2] : c.nick));
    dropMember(ch, t);
    setNote('xKick', { nick: t.nick, chan: ch.name });
  }

  function cmdInvite(c, p) {
    if (p.length < 2) { rpl(c, '461', 'INVITE :Not enough parameters'); return setNote('x461'); }
    var t = byNick(p[0]);
    if (!t) { rpl(c, '401', p[0] + ' :No such nick/channel'); return setNote('x401', { target: p[0] }); }
    var ch = getChan(p[1]);
    if (!ch) { rpl(c, '403', p[1] + ' :No such channel'); return setNote('x403', { chan: p[1] }); }
    if (!isMember(ch, c)) { rpl(c, '442', ch.name + " :You're not on that channel"); return setNote('x442', { chan: ch.name }); }
    if (!isOp(ch, c)) { rpl(c, '482', ch.name + " :You're not channel operator"); return setNote('x482', { chan: ch.name }); }
    if (isMember(ch, t)) { rpl(c, '443', t.nick + ' ' + ch.name + ' :is already on channel'); return setNote('x443', { nick: t.nick, chan: ch.name }); }
    if (ch.invited.indexOf(t) === -1) ch.invited.push(t);
    rpl(c, '341', t.nick + ' ' + ch.name);
    toClient(t, ':' + prefixOf(c) + ' INVITE ' + t.nick + ' ' + ch.name);
    setNote('xInvite', { nick: t.nick, chan: ch.name });
  }

  function cmdTopic(c, p) {
    if (p.length < 1) { rpl(c, '461', 'TOPIC :Not enough parameters'); return setNote('x461'); }
    var ch = getChan(p[0]);
    if (!ch) { rpl(c, '403', p[0] + ' :No such channel'); return setNote('x403', { chan: p[0] }); }
    if (!isMember(ch, c)) { rpl(c, '442', ch.name + " :You're not on that channel"); return setNote('x442', { chan: ch.name }); }
    if (p.length === 1) {
      if (ch.topic === '') rpl(c, '331', ch.name + ' :No topic is set');
      else rpl(c, '332', ch.name + ' :' + ch.topic);
      return setNote('xTopicView', { chan: ch.name });
    }
    if (ch.t && !isOp(ch, c)) { rpl(c, '482', ch.name + " :You're not channel operator"); return setNote('x482t', { chan: ch.name }); }
    ch.topic = p[1];
    bc(ch, ':' + prefixOf(c) + ' TOPIC ' + ch.name + ' :' + ch.topic);
    setNote('xTopicSet', { chan: ch.name });
  }

  function cmdMode(c, p) {
    if (p.length < 1) { rpl(c, '461', 'MODE :Not enough parameters'); return setNote('x461'); }
    var target = p[0];
    if (target.charAt(0) !== '#') return setNote('xUserMode', { target: target }); // user modes: ignored on purpose
    var ch = getChan(target);
    if (!ch) { rpl(c, '403', target + ' :No such channel'); return setNote('x403', { chan: target }); }
    if (p.length === 1) { rpl(c, '324', ch.name + ' ' + modeString(ch)); return setNote('x324', { chan: ch.name }); }
    if (!isMember(ch, c)) { rpl(c, '442', ch.name + " :You're not on that channel"); return setNote('x442', { chan: ch.name }); }
    if (!isOp(ch, c)) { rpl(c, '482', ch.name + " :You're not channel operator"); return setNote('x482', { chan: ch.name }); }
    var modes = p[1];
    var adding = true;
    var pi = 2;
    var applied = '';
    var args = [];
    var lastSign = '';
    var unknown = false;
    var changed = false;
    function record(letter, arg) {
      var sg = adding ? '+' : '-';
      if (sg !== lastSign) { applied += sg; lastSign = sg; }
      applied += letter;
      if (arg !== undefined) args.push(arg);
      changed = true;
    }
    for (var k = 0; k < modes.length; k++) {
      var m = modes.charAt(k);
      if (m === '+') adding = true;
      else if (m === '-') adding = false;
      else if (m === 'i') { if (ch.i !== adding) { ch.i = adding; record('i'); } }
      else if (m === 't') { if (ch.t !== adding) { ch.t = adding; record('t'); } }
      else if (m === 'k') {
        if (adding) {
          if (pi >= p.length) continue; // a mode that needs a parameter and has none: ignored
          var key = p[pi++];
          if (ch.k !== '') { rpl(c, '467', ch.name + ' :Channel key already set'); setNote('x467', { chan: ch.name }); continue; }
          ch.k = key; record('k', key);
        } else if (ch.k !== '') { ch.k = ''; record('k'); }
      } else if (m === 'l') {
        if (adding) {
          if (pi >= p.length) continue;
          var raw = p[pi++];
          var n = /^[0-9]+$/.test(raw) ? parseInt(raw, 10) : 0;
          if (n < 1) { rpl(c, '696', ch.name + ' l ' + raw + ' :Invalid mode parameter'); setNote('x696', { chan: ch.name, arg: raw }); continue; }
          if (ch.l !== n) { ch.l = n; record('l', String(n)); }
        } else if (ch.l > 0) { ch.l = 0; record('l'); }
      } else if (m === 'o') {
        if (pi >= p.length) continue;
        var who = p[pi++];
        var t = byNick(who);
        if (!t) { rpl(c, '401', who + ' :No such nick/channel'); setNote('x401', { target: who }); continue; }
        if (!isMember(ch, t)) { rpl(c, '441', t.nick + ' ' + ch.name + " :They aren't on that channel"); setNote('x441', { nick: t.nick, chan: ch.name }); continue; }
        if (adding && !isOp(ch, t)) { ch.ops.push(t); record('o', t.nick); }
        else if (!adding && isOp(ch, t)) { ch.ops = ch.ops.filter(function (x) { return x !== t; }); record('o', t.nick); }
      } else {
        rpl(c, '472', m + ' :is unknown mode char to me for ' + ch.name);
        unknown = true;
        setNote('x472', { mode: m });
      }
    }
    if (changed) {
      bc(ch, ':' + prefixOf(c) + ' MODE ' + ch.name + ' ' + applied + (args.length ? ' ' + args.join(' ') : ''));
      setNote('xMode', { chan: ch.name, modes: applied + (args.length ? ' ' + args.join(' ') : '') });
    } else if (!unknown && note.key === '') {
      setNote('xNoChange', { chan: ch.name });
    }
  }

  function cmdNick(c, p) {
    if (p.length < 1) { rpl(c, '431', ':No nickname given'); return setNote('x431'); }
    var n = p[0];
    if (!validNick(n)) { rpl(c, '432', n + ' :Erroneous nickname'); return setNote('x432', { nick: n }); }
    var other = byNick(n);
    if (other && other !== c) { rpl(c, '433', n + ' :Nickname is already in use'); return setNote('x433', { nick: n }); }
    if (c.registered) {
      var old = prefixOf(c);
      c.nick = n;
      var line = ':' + old + ' NICK ' + n;
      toClient(c, line);
      Object.keys(S.chans).forEach(function (k) { var ch = S.chans[k]; if (isMember(ch, c)) bc(ch, line, c); });
      return setNote('xNickChange', { nick: n });
    }
    c.nick = n;
    setNote('xNick', { nick: n });
    tryRegister(c);
  }

  function handle(ci, raw) {
    var c = S.clients[ci];
    if (c.closed) { setNote('xClosed', { who: c.name }); return; }
    c.inbox.push({ dir: 'out', text: raw });
    var m = parse(raw);
    note = { key: '', v: {} };
    if (m.cmd === '') { setNote('xEmpty'); return; }
    var p = m.p;
    if (!c.registered) {
      if (m.cmd === 'PASS') {
        if (p.length < 1) { rpl(c, '461', 'PASS :Not enough parameters'); return setNote('x461'); }
        if (p[0] === PASSWORD) { c.passOk = true; setNote('xPassOk'); tryRegister(c); }
        else { rpl(c, '464', ':Password incorrect'); setNote('x464'); }
      } else if (m.cmd === 'NICK') cmdNick(c, p);
      else if (m.cmd === 'USER') {
        if (p.length < 4) { rpl(c, '461', 'USER :Not enough parameters'); return setNote('x461'); }
        c.user = p[0]; c.real = p[3]; c.hasUser = true;
        setNote('xUser');
        tryRegister(c);
      } else if (m.cmd === 'CAP') setNote('xCap');
      else if (m.cmd === 'QUIT') quit(c, p);
      else { rpl(c, '451', ':You have not registered'); setNote('x451'); }
      return;
    }
    switch (m.cmd) {
      case 'PASS': case 'USER': rpl(c, '462', ':Unauthorized command (already registered)'); setNote('x462'); break;
      case 'NICK': cmdNick(c, p); break;
      case 'JOIN': cmdJoin(c, p); break;
      case 'PART': cmdPart(c, p); break;
      case 'PRIVMSG': cmdPrivmsg(c, p); break;
      case 'KICK': cmdKick(c, p); break;
      case 'INVITE': cmdInvite(c, p); break;
      case 'TOPIC': cmdTopic(c, p); break;
      case 'MODE': cmdMode(c, p); break;
      case 'PING': toClient(c, ':' + SERVER + ' PONG ' + SERVER + (p.length ? ' :' + p[0] : '')); setNote('xPing'); break;
      case 'CAP': setNote('xCap'); break;
      case 'QUIT': quit(c, p); break;
      default: rpl(c, '421', m.cmd + ' :Unknown command'); setNote('x421', { cmd: m.cmd });
    }
  }

  function quit(c, p) {
    var line = ':' + prefixOf(c) + ' QUIT :' + (p.length ? 'Quit: ' + p[0] : 'Client Quit');
    Object.keys(S.chans).forEach(function (k) {
      var ch = S.chans[k];
      if (isMember(ch, c)) { bc(ch, line, c); dropMember(ch, c); }
    });
    c.closed = true;
    setNote('xQuit', { nick: nickOf(c) });
  }

  // ---- screen ----
  var title = el('p', 'ch-title', tr('title'));

  var startRow = el('div', 'demo-actions ch-start');
  startRow.setAttribute('role', 'group');
  startRow.setAttribute('aria-label', tr('startTitle'));
  var bStartA = button(tr('startA'), 'btn');
  var bStartB = button(tr('startB'), 'btn');
  startRow.appendChild(bStartA);
  startRow.appendChild(bStartB);

  var who = el('fieldset', 'ch-who');
  who.appendChild(el('legend', null, tr('whoTitle')));
  var radios = [];
  NAMES.forEach(function (name, idx) {
    var wrap = el('span', 'ch-radio');
    var r = el('input');
    r.type = 'radio';
    r.name = 'ch-who-' + uid;
    r.id = 'ch-who-' + uid + '-' + idx;
    r.value = String(idx);
    var lb = el('label', null, name);
    lb.setAttribute('for', r.id);
    r.addEventListener('change', function () { if (r.checked) { speaker = idx; } });
    wrap.appendChild(r);
    wrap.appendChild(lb);
    who.appendChild(wrap);
    radios.push(r);
  });

  var form = el('div', 'ch-form');
  var cmdLabel = el('label', null, tr('cmdLabel'));
  var cmdInput = el('input');
  cmdInput.id = 'ch-cmd-' + uid;
  cmdInput.type = 'text';
  cmdInput.autocomplete = 'off';
  cmdInput.spellcheck = false;
  cmdInput.maxLength = 200;
  cmdInput.placeholder = 'JOIN #42';
  cmdLabel.setAttribute('for', cmdInput.id);
  var bSend = button(tr('send'));
  form.appendChild(cmdLabel);
  var formRow = el('div', 'ch-formrow');
  formRow.appendChild(cmdInput);
  formRow.appendChild(bSend);
  form.appendChild(formRow);

  var wrongPass = tr('wrongPass');
  var bye = tr('bye');
  var hiText = tr('hi');
  var topicText = 'x';
  var GROUPS = [
    { key: 'gReg', items: [
      { who: 0, lines: ['PASS ' + wrongPass] },
      { who: 0, lines: ['NICK bob'] },
      { who: 0, lines: ['PASS ' + PASSWORD, 'NICK alice', 'USER alice 0 * :Alice'], full: true },
      { who: 0, lines: ['PRIVMSG bob :' + hiText] }
    ] },
    { key: 'gChan', items: [
      { who: 0, lines: ['JOIN #42'] },
      { who: 1, lines: ['JOIN #42'] },
      { who: 2, lines: ['JOIN #42'] },
      { who: 2, lines: ['JOIN #42 secret'] },
      { who: 2, lines: ['PART #42'] },
      { who: 1, lines: ['PRIVMSG #42 :' + hiText] },
      { who: 0, lines: ['INVITE carol #42'] },
      { who: 1, lines: ['INVITE carol #42'] }
    ] },
    { key: 'gOp', items: [
      { who: 1, lines: ['KICK #42 carol'] },
      { who: 0, lines: ['KICK #42 carol :' + bye] },
      { who: 1, lines: ['TOPIC #42 :' + topicText] },
      { who: 0, lines: ['TOPIC #42 :' + topicText] }
    ] },
    { key: 'gMode', items: [
      { who: 1, lines: ['MODE #42 +i'] },
      { who: 0, lines: ['MODE #42 +i'] },
      { who: 0, lines: ['MODE #42 -i'] },
      { who: 0, lines: ['MODE #42 +k secret'] },
      { who: 0, lines: ['MODE #42 -k'] },
      { who: 0, lines: ['MODE #42 +l 2'] },
      { who: 0, lines: ['MODE #42 -l'] },
      { who: 0, lines: ['MODE #42 +t'] },
      { who: 0, lines: ['MODE #42 +o bob'] },
      { who: 0, lines: ['MODE #42 +itk secret'] },
      { who: 0, lines: ['MODE #42 +z'] },
      { who: 0, lines: ['MODE #42'] }
    ] }
  ];
  var presetBox = el('div', 'ch-presets');
  presetBox.appendChild(el('p', 'ch-sub', tr('presetsTitle')));
  GROUPS.forEach(function (g) {
    presetBox.appendChild(el('p', 'ch-gtitle', tr(g.key)));
    var row = el('div', 'demo-actions ch-prow');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', tr(g.key));
    g.items.forEach(function (it) {
      var text = NAMES[it.who] + ' › ' + (it.full ? it.lines.join(' + ') : it.lines[0]);
      var b = button(text, 'btn ch-preset');
      b.addEventListener('click', function () {
        it.lines.forEach(function (line) { handle(it.who, line); });
        speaker = it.who;
        render();
      });
      row.appendChild(b);
    });
    presetBox.appendChild(row);
  });

  var statusBox = el('div', 'ch-status');
  statusBox.setAttribute('role', 'status');

  var panels = el('div', 'ch-panels');
  var panelEls = NAMES.map(function (name) {
    var box = el('section', 'ch-panel');
    var h = el('h4', null, name);
    var info = el('p', 'ch-info');
    var list = el('ol', 'ch-inbox');
    var wrap = el('div', 'ch-inboxwrap');
    wrap.tabIndex = 0;
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', fill(tr('panelLabel'), { name: name }));
    wrap.appendChild(list);
    box.appendChild(h);
    box.appendChild(info);
    box.appendChild(wrap);
    panels.appendChild(box);
    return { box: box, info: info, list: list, wrap: wrap };
  });

  var stateTitle = el('p', 'ch-sub', tr('stateTitle'));
  var stateBox = el('div', 'ch-state');

  mount.appendChild(title);
  mount.appendChild(startRow);
  mount.appendChild(who);
  mount.appendChild(form);
  mount.appendChild(presetBox);
  mount.appendChild(statusBox);
  mount.appendChild(panels);
  mount.appendChild(stateTitle);
  mount.appendChild(stateBox);

  function send() {
    var text = cmdInput.value;
    if (text.trim() === '') { note = { key: 'xEmpty', v: {} }; render(); return; }
    handle(speaker, text);
    cmdInput.value = '';
    render();
  }
  bSend.addEventListener('click', send);
  cmdInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); send(); } });
  bStartA.addEventListener('click', function () { reset(false); render(); });
  bStartB.addEventListener('click', function () { reset(true); render(); });

  function stateRow(label, valueEl) {
    var row = el('div', 'ch-srow');
    row.appendChild(el('span', 'ch-k', label));
    row.appendChild(valueEl);
    return row;
  }

  function render() {
    radios.forEach(function (r, idx) { r.checked = idx === speaker; });
    // status line
    statusBox.classList.remove('good', 'bad');
    statusBox.textContent = '';
    if (note.key === '') {
      statusBox.appendChild(el('span', null, tr('hint')));
    } else {
      var isErr = /^x(4|6|Closed|Empty)/.test(note.key) || note.key === 'x482t' || note.key === 'x696' || note.key === 'x467';
      statusBox.classList.add(isErr ? 'bad' : 'good');
      statusBox.appendChild(el('span', 'ch-st-mark', isErr ? '✗' : '✓'));
      statusBox.appendChild(el('span', null, fill(tr(note.key), note.v)));
    }
    // panels
    S.clients.forEach(function (c, idx) {
      var pe = panelEls[idx];
      var reg = fill(tr('regState'), { p: c.passOk ? '✓' : '✗', n: c.nick !== '' ? '✓' : '✗', u: c.hasUser ? '✓' : '✗' });
      pe.info.textContent = '';
      pe.info.appendChild(el('span', null, fill(tr('nickIs'), { nick: nickOf(c) })));
      pe.info.appendChild(document.createTextNode(' · '));
      pe.info.appendChild(el('span', null, c.closed ? tr('closed') : reg));
      pe.list.textContent = '';
      if (c.inbox.length === 0) pe.list.appendChild(el('li', 'ch-none', tr('inboxEmpty')));
      c.inbox.forEach(function (m) {
        var li = el('li', 'ch-msg ' + m.dir);
        var arrow = el('span', 'ch-arrow', m.dir === 'out' ? '→' : '←');
        arrow.setAttribute('role', 'img');
        arrow.setAttribute('aria-label', m.dir === 'out' ? tr('dirOut') : tr('dirIn'));
        li.appendChild(arrow);
        li.appendChild(el('code', null, m.text));
        pe.list.appendChild(li);
      });
      pe.wrap.scrollTop = pe.wrap.scrollHeight;
    });
    // channels
    stateBox.textContent = '';
    var names = Object.keys(S.chans);
    if (names.length === 0) stateBox.appendChild(el('p', 'ch-none', tr('noChan')));
    names.forEach(function (k) {
      var ch = S.chans[k];
      var card = el('div', 'ch-chan');
      card.appendChild(el('h4', null, ch.name));
      card.appendChild(stateRow(tr('kMembers'), el('code', null, ch.members.map(function (m) { return (isOp(ch, m) ? '@' : '') + m.nick; }).join(' '))));
      card.appendChild(stateRow(tr('kTopic'), el('code', null, ch.topic === '' ? tr('none') : ch.topic)));
      card.appendChild(stateRow(tr('kModes'), el('code', null, modeString(ch))));
      card.appendChild(stateRow(tr('kInvited'), el('code', null, ch.invited.length ? ch.invited.map(function (m) { return m.nick; }).join(' ') : tr('none'))));
      stateBox.appendChild(card);
    });
  }

  reset(false);
  render();
};
