/**
 * Link panel: connect this copy of POS to other copies (LAN, ethernet cable or
 * internet) so stock, sales and customers stay in step. Talks to the local
 * control API in sync/routes.js.
 */
(function () {
  'use strict';
  const $ = window.$;
  if (!$) return;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const base = () => 'http://localhost:' + window.POSBridge.environment().port + '/api/sync';
  const call = (method, path, body) => new Promise((resolve, reject) => {
    $.ajax({ url: base() + path, method, contentType: 'application/json', data: body ? JSON.stringify(body) : undefined, dataType: 'json' })
      .done(resolve).fail((x) => reject(new Error((x.responseJSON && x.responseJSON.error) || (x.status ? 'Link service answered ' + x.status + '.' : 'Could not reach the Link service on port ' + window.POSBridge.environment().port + '.'))));
  });
  const SHARE = [
    ['inventory', 'Stock & products'], ['categories', 'Categories'], ['customers', 'Customers'],
    ['transactions', 'Sales history'], ['users', 'Staff accounts'], ['settings', 'Store settings'],
  ];
  const HELP = {
    wifi: ['Same router or Wi-Fi', 'Plug both computers into the same router (or join the same Wi-Fi). They find each other on their own: use <b>Scan</b> below, or type the address shown on the other computer.'],
    cable: ['Ethernet cable', 'Join the two computers with one ethernet cable. Wait about a minute while Windows gives each one an address (it starts with 169.254). Then press <b>Scan</b>, or type the address shown on the other computer. No router is needed.'],
    internet: ['Over the internet', 'The computer that stays switched on at the other branch must be reachable. Either forward TCP port <b>47321</b> on its router to it and use its public address or a dynamic-DNS name, or install a private network such as Tailscale or ZeroTier on both and use that address. Everything sent is encrypted with a key only the two computers hold.'],
  };
  let S = null, ui = { mode: 'show', how: 'wifi', invite: null, share: { inventory: true, categories: true, customers: true, transactions: true, users: false, settings: false }, joinAddr: '', joinCode: '', busy: false, msg: null, confirm: null };
  let timer = null;

  const ago = (t) => {
    if (!t) return 'never';
    const s = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (s < 8) return 'just now';
    if (s < 90) return s + ' s ago';
    if (s < 5400) return Math.round(s / 60) + ' min ago';
    return Math.round(s / 3600) + ' h ago';
  };
  const copy = (txt) => { try { navigator.clipboard.writeText(txt); } catch (_) { const t = document.createElement('textarea'); t.value = txt; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); } };

  /* ---------- chip + rail dot ---------- */
  function paintChip() {
    const chip = $('#link-chip'), dot = $('#link-dot');
    let cls = 'off', text = 'Link off';
    if (S && S.enabled) {
      const online = S.peers.filter((p) => p.state === 'online').length;
      const bad = S.peers.some((p) => p.state === 'error');
      if (!S.peers.length) { cls = 'idle'; text = 'Link on · no computers'; }
      else if (bad && !online) { cls = 'bad'; text = 'Link problem'; }
      else if (online) { cls = 'on'; text = 'Linked · ' + online + ' online'; }
      else { cls = 'idle'; text = 'Linked · waiting'; }
    }
    chip.attr('class', 'link-chip ' + cls); $('#link-chip-text').text(text);
    dot.attr('class', 'link-dot ' + (cls === 'on' ? 'on' : cls === 'bad' ? 'bad' : cls === 'idle' ? 'idle' : ''));
  }

  /* ---------- regions ---------- */
  function topHTML() {
    const addr = S.addresses.length ? S.addresses.map((a) => '<button type="button" class="addr" data-copy="' + esc(a.ip + ':' + S.port) + '" title="Copy">' + esc(a.ip) + ':' + S.port + (a.linkLocal ? ' <em>cable</em>' : '') + '<i class="fa fa-clone"></i></button>').join('') : '<span class="text-muted">No network found. Connect a cable or Wi-Fi.</span>';
    return '<div class="lk-power ' + (S.enabled ? 'on' : '') + '">' +
      '<div class="lk-power-text"><b>' + (S.enabled ? 'Link is on' : 'Link is off') + '</b><span>' + (S.enabled ? 'This computer can talk to the computers you link below.' : 'Nothing leaves or enters this computer until you turn Link on.') + '</span></div>' +
      '<button type="button" class="lk-switch" id="lk-toggle" role="switch" aria-checked="' + S.enabled + '"><i></i></button></div>' +
      (S.error ? '<div class="lk-alert">' + esc(S.error) + '</div>' : '') +
      '<div class="lk-id"><label>This computer is called<input id="lk-name" class="form-control" value="' + esc(S.deviceName) + '" maxlength="40"></label>' +
      '<div class="lk-addrs"><span class="lk-lbl">It can be reached at</span>' + addr + '</div></div>';
  }
  function devicesHTML() {
    if (!S.peers.length) return '<div class="lk-empty"><b>No linked computers yet.</b><span>Add one below. The first time, the new computer receives your catalogue and stock; after that both stay in step.</span></div>';
    return S.peers.map((p) => {
      const lab = { online: 'Connected', idle: 'Waiting to sync', error: 'Cannot reach', paused: 'Paused', waiting: 'Waiting for it to connect' }[p.state];
      const shared = SHARE.filter(([k]) => p.share[k]).map(([, l]) => '<span class="chip">' + l + '</span>').join('');
      const conf = ui.confirm === p.id;
      return '<div class="lk-dev ' + p.state + '" data-id="' + esc(p.id) + '"><div class="lk-dev-top"><i class="lk-state"></i><div class="lk-dev-name"><b>' + esc(p.name) + '</b><span>' + lab + ' · last sync ' + ago(p.lastSync) + '</span></div>' +
        '<div class="lk-dev-act">' +
        (conf ? '<span class="lk-sure">Unlink this computer?</span><button class="btn btn-danger btn-sm" data-act="unlink-yes">Unlink</button><button class="btn btn-default btn-sm" data-act="unlink-no">Keep</button>'
          : '<button class="btn btn-default btn-sm" data-act="test">Test</button><button class="btn btn-default btn-sm" data-act="pause">' + (p.paused ? 'Resume' : 'Pause') + '</button><button class="btn btn-default btn-sm" data-act="unlink">Unlink</button>') + '</div></div>' +
        (p.lastError ? '<div class="lk-dev-err">' + esc(p.lastError) + '</div>' : '') +
        '<div class="lk-dev-meta"><span class="lk-meta-addr">' + (p.address ? '<i class="fa fa-plug"></i> ' + esc(p.address) + (p.auto ? ' <em>found automatically</em>' : '') : '<i class="fa fa-hourglass-half"></i> It connects to this computer') + '</span>' +
        '<span><i class="fa fa-arrow-up"></i> ' + p.sent + ' sent</span><span><i class="fa fa-arrow-down"></i> ' + p.got + ' received</span></div>' +
        '<div class="lk-dev-share">' + shared + '</div>' +
        (!p.address ? '<div class="lk-dev-addr"><input class="form-control input-sm" placeholder="Optional: its address, e.g. 192.168.1.30:47321"><button class="btn btn-default btn-sm" data-act="addr">Set</button></div>' : '') +
        '</div>';
    }).join('');
  }
  function foundHTML() {
    if (!S.found.length) return '<span class="text-muted lk-found-none">No computers seen nearby yet.</span>';
    return S.found.map((f) => '<button type="button" class="chip chip-btn" data-addr="' + esc(f.address) + '"><i class="fa fa-desktop"></i> ' + esc(f.name) + ' · ' + esc(f.address) + '</button>').join('');
  }
  function shareHTML() {
    return '<div class="lk-share"><span class="lk-lbl">Share between the two computers</span>' + SHARE.map(([k, l]) => '<label class="lk-check"><input type="checkbox" data-share="' + k + '"' + (ui.share[k] ? ' checked' : '') + '><span>' + l + '</span></label>').join('') + '</div>';
  }
  function addHTML() {
    const tabs = '<div class="lk-tabs"><button type="button" data-mode="show" class="' + (ui.mode === 'show' ? 'on' : '') + '">Show a code here</button><button type="button" data-mode="join" class="' + (ui.mode === 'join' ? 'on' : '') + '">Enter a code from another computer</button></div>';
    let pane = '';
    if (ui.mode === 'show') {
      if (ui.invite) {
        pane = '<div class="lk-code-card"><span class="lk-lbl">Type this on the other computer</span><div class="lk-code">' + esc(ui.invite.code) + '</div>' +
          '<div class="lk-code-row"><button class="btn btn-default btn-sm" data-act="copy-code"><i class="fa fa-clone"></i> Copy code</button><button class="btn btn-default btn-sm" data-act="cancel-invite">Cancel</button></div>' +
          '<p class="lk-hint">Its address: ' + (ui.invite.addresses.length ? ui.invite.addresses.map((a) => '<button type="button" class="addr" data-copy="' + esc(a + ':' + ui.invite.port) + '">' + esc(a) + ':' + ui.invite.port + '<i class="fa fa-clone"></i></button>').join(' ') : 'this computer has no network yet') + '</p>' +
          '<p class="lk-hint"><i class="fa fa-spinner fa-spin"></i> Waiting for the other computer. The code works once and expires after a day.</p></div>';
      } else {
        pane = shareHTML() + '<button type="button" class="btn btn-primary btn-lg" data-act="make-invite"' + (S.enabled ? '' : ' disabled') + '>Create a link code</button>' + (S.enabled ? '' : '<p class="lk-hint">Turn Link on first.</p>');
      }
    } else {
      pane = '<div class="lk-join"><label>Address of the other computer<input id="lk-addr" class="form-control" placeholder="192.168.1.20:47321" value="' + esc(ui.joinAddr) + '"></label>' +
        '<div class="lk-found"><span class="lk-lbl">Seen nearby <button type="button" class="btn btn-link btn-xs" data-act="scan"><i class="fa fa-refresh"></i> Scan</button></span><div id="lk-found">' + foundHTML() + '</div></div>' +
        '<label>Link code<input id="lk-code" class="form-control lk-code-in" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" value="' + esc(ui.joinCode) + '" autocomplete="off"></label>' +
        shareHTML() + '<button type="button" class="btn btn-primary btn-lg" data-act="join"' + (ui.busy ? ' disabled' : '') + '>' + (ui.busy ? 'Linking…' : 'Link this computer') + '</button></div>';
    }
    const how = '<div class="lk-how"><div class="lk-how-tabs">' + Object.keys(HELP).map((k) => '<button type="button" data-how="' + k + '" class="' + (ui.how === k ? 'on' : '') + '">' + HELP[k][0] + '</button>').join('') + '</div><p>' + HELP[ui.how][1] + '</p></div>';
    return tabs + '<div class="lk-pane">' + pane + (ui.msg ? '<div class="lk-msg ' + ui.msg.kind + '">' + esc(ui.msg.text) + '</div>' : '') + '</div>' + how;
  }
  function logHTML() {
    if (!S.log.length) return '<span class="text-muted">Nothing yet.</span>';
    return S.log.slice(0, 8).map((l) => '<div class="lk-log ' + l.level + '"><time>' + new Date(l.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + '</time>' + esc(l.msg) + '</div>').join('');
  }
  function shell() {
    $('#link-body').html('<section id="lk-top" class="lk-sec"></section><section class="lk-sec"><h5>Linked computers</h5><div id="lk-devices"></div></section><section class="lk-sec"><h5>Add a computer</h5><div id="lk-add"></div></section><section class="lk-sec lk-sec-log"><h5>Activity</h5><div id="lk-log"></div></section>');
  }

  function paintAll(parts) {
    if (!S) return;
    paintChip();
    if (!$('#lk-top').length) return;
    const typing = document.activeElement && $('#link-body').has(document.activeElement).length && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
    if (parts.top && !(typing && document.activeElement.id === 'lk-name')) $('#lk-top').html(topHTML());
    if (parts.devices && !(typing && $(document.activeElement).closest('.lk-dev-addr').length)) $('#lk-devices').html(devicesHTML());
    if (parts.add) { $('#lk-add').html(addHTML()); }
    else if (ui.mode === 'join' && $('#lk-found').length) $('#lk-found').html(foundHTML());
    if (parts.log) $('#lk-log').html(logHTML());
  }
  async function refresh(parts) {
    try { S = await call('GET', '/status'); } catch (e) {
      S = null;
      $('#link-chip').attr('class', 'link-chip bad'); $('#link-chip-text').text('Link unavailable');
      $('#link-dot').attr('class', 'link-dot bad');
      if ($('#linkModal').hasClass('in')) $('#link-body').html('<div class="lk-sec"><div class="lk-alert">The Link service could not be reached: ' + esc(e.message) + '</div><p class="lk-hint">Retrying automatically. If this persists, sign in again or restart the app.</p></div>');
      return;
    }
    if ($('#linkModal').hasClass('in') && !$('#lk-top').length) { shell(); parts = { top: true, devices: true, log: true, add: true }; }
    paintAll(parts || { top: true, devices: true, log: true, add: !$('#lk-add').children().length });
  }
  const act = async (fn) => { try { S = await fn(); } catch (e) { ui.msg = { kind: 'bad', text: e.message }; } };

  /* ---------- events ---------- */
  $(document).on('show.bs.modal', '#linkModal', () => { shell(); ui.msg = null; refresh({ top: true, devices: true, log: true, add: true }); clearInterval(timer); timer = setInterval(() => refresh({ devices: true, log: true, top: false, add: false }), 1500); });
  $(document).on('shown.bs.modal', '#linkModal', () => paintAll({ top: true, devices: true, add: true, log: true }));
  $(document).on('hidden.bs.modal', '#linkModal', () => { clearInterval(timer); timer = setInterval(() => refresh({}), 6000); });

  $(document).on('click', '#lk-toggle', async function () { await act(() => call('POST', '/enable', { enabled: !S.enabled })); paintAll({ top: true, devices: true, add: true, log: true }); });
  $(document).on('change', '#lk-name', async function () { await act(() => call('POST', '/name', { name: this.value })); paintAll({ top: false, devices: true, log: false, add: false }); });
  $(document).on('click', '#link-body [data-copy]', function () { copy($(this).data('copy')); const b = $(this); b.addClass('copied'); setTimeout(() => b.removeClass('copied'), 900); });
  $(document).on('click', '#link-body [data-mode]', function () { ui.mode = $(this).data('mode'); ui.msg = null; paintAll({ add: true }); });
  $(document).on('click', '#link-body [data-how]', function () { ui.how = $(this).data('how'); paintAll({ add: true }); });
  $(document).on('change', '#link-body [data-share]', function () { ui.share[$(this).data('share')] = this.checked; });
  $(document).on('input', '#lk-addr', function () { ui.joinAddr = this.value; });
  $(document).on('input', '#lk-code', function () { ui.joinCode = this.value.toUpperCase(); });
  $(document).on('click', '#link-body [data-addr]', function () { ui.joinAddr = $(this).data('addr'); $('#lk-addr').val(ui.joinAddr); });

  $(document).on('click', '#link-body [data-act]', async function () {
    const a = $(this).data('act');
    const id = $(this).closest('.lk-dev').data('id');
    if (a === 'make-invite') { ui.msg = null; try { ui.invite = await call('POST', '/invite', { share: ui.share }); } catch (e) { ui.msg = { kind: 'bad', text: e.message }; } paintAll({ add: true }); }
    else if (a === 'cancel-invite') { ui.invite = null; await refresh({ add: true, top: false, devices: false, log: false }); }
    else if (a === 'copy-code') { copy(ui.invite.code); }
    else if (a === 'scan') { await act(() => call('POST', '/scan')); setTimeout(() => refresh({}), 1200); }
    else if (a === 'join') {
      ui.busy = true; ui.msg = null; paintAll({ add: true });
      try { S = await call('POST', '/join', { address: ui.joinAddr, code: ui.joinCode, share: ui.share }); ui.msg = { kind: 'ok', text: 'Linked. The two computers are now syncing.' }; ui.joinCode = ''; }
      catch (e) { ui.msg = { kind: 'bad', text: e.message }; }
      ui.busy = false; paintAll({ top: true, devices: true, add: true, log: true });
    }
    else if (a === 'test') { const b = $(this); b.prop('disabled', true).text('…'); try { const r = await call('POST', '/peer/' + id + '/test'); b.text(r.ms + ' ms'); } catch (e) { b.text('Failed').attr('title', e.message); } setTimeout(() => refresh({ devices: true }), 1500); }
    else if (a === 'pause') { const p = S.peers.find((x) => x.id === id); await act(() => call('POST', '/peer/' + id, { paused: !p.paused })); paintAll({ devices: true }); }
    else if (a === 'unlink') { ui.confirm = id; paintAll({ devices: true }); }
    else if (a === 'unlink-no') { ui.confirm = null; paintAll({ devices: true }); }
    else if (a === 'unlink-yes') { ui.confirm = null; await act(() => call('DELETE', '/peer/' + id)); paintAll({ devices: true, log: true }); }
    else if (a === 'addr') { const v = $(this).siblings('input').val(); await act(() => call('POST', '/peer/' + id, { address: v })); paintAll({ devices: true }); }
  });

  // the invite is consumed when the partner joins: drop the code screen
  document.addEventListener('DOMContentLoaded', function () {
    refresh({});
    timer = setInterval(() => refresh({}), 6000);
    setInterval(() => { if (ui.invite && S && S.peers.length && !S.invites.length) { ui.invite = null; ui.msg = { kind: 'ok', text: 'The other computer linked successfully.' }; paintAll({ add: true, devices: true }); } }, 2000);
  });
})();
