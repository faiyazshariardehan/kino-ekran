(function () {
  'use strict';
  var E = window.Ekran, esc = E.esc, $ = function (id) { return document.getElementById(id); };

  var S = { step: 1, filmId: null, date: null, time: null, seats: [], qty: { popcorn: 0, drink: 0 }, booking: null };

  /* ---- read ?film=&date=&time=2115 ---- */
  (function () {
    var q = new URLSearchParams(location.search), f = q.get('film');
    if (f && E.film(f)) S.filmId = f;
    var d = q.get('date'), t = q.get('time');
    if (d && E.days(7).indexOf(d) > -1) S.date = d;
    if (t && /^\d{4}$/.test(t)) S.time = t.slice(0, 2) + ':' + t.slice(2);
    if (S.filmId && S.date && S.time && E.showtimes(E.film(S.filmId), S.date).indexOf(S.time) === -1) S.time = null;
    if (S.filmId && S.date && S.time && E.isPast(S.date, S.time)) S.time = null;
  })();

  /* ---------- step 1 ---------- */
  function renderFilms() {
    $('pickFilm').innerHTML = E.FILMS.map(function (f) {
      return '<label><input type="radio" name="film" value="' + f.id + '"' + (S.filmId === f.id ? ' checked' : '') + '>' +
        '<span class="pc"><img src="' + f.img + '" alt="" width="688" height="1024"><b>' + esc(f.title) + '</b></span></label>';
    }).join('');
    $('pickFilm').querySelectorAll('input').forEach(function (i) {
      i.addEventListener('change', function () { S.filmId = i.value; S.time = null; S.seats = []; renderDays(); renderTimes(); update(); });
    });
  }
  function renderDays() {
    $('pickDay').innerHTML = E.days(7).map(function (d) {
      var f = S.filmId && E.film(S.filmId), anyLeft = !f || E.showtimes(f, d).some(function (t) { return !E.isPast(d, t); });
      return '<label class="opt"><input type="radio" name="day" value="' + d + '"' + (S.date === d ? ' checked' : '') + (anyLeft ? '' : ' disabled') + '>' +
        '<span>' + esc(E.dayLabel(d)) + '<small>' + esc(E.fmtDay(d).replace(/^\w+ /, '')) + '</small></span></label>';
    }).join('');
    $('pickDay').querySelectorAll('input').forEach(function (i) {
      i.addEventListener('change', function () { S.date = i.value; S.time = null; S.seats = []; renderTimes(); update(); });
    });
  }
  function renderTimes() {
    var box = $('pickTime');
    if (!S.filmId || !S.date) { box.innerHTML = '<span class="hint" style="color:var(--mute)">Pick a film and a night first.</span>'; return; }
    var f = E.film(S.filmId), ts = E.showtimes(f, S.date);
    box.innerHTML = ts.map(function (t) {
      var past = E.isPast(S.date, t), taken = E.takenSeats(S.filmId, S.date, t), free = 0;
      E.ROWS.forEach(function (r) { var n = r === 'H' ? 5 : E.COLS; for (var i = 1; i <= n; i++) if (!taken[r + i]) free++; });
      return '<label class="opt' + (t === E.LATE ? ' late' : '') + '"><input type="radio" name="time" value="' + t + '"' + (S.time === t ? ' checked' : '') + (past ? ' disabled' : '') + '>' +
        '<span>' + t + '<small>' + (past ? 'Gone' : (t === E.LATE ? 'Late show' : free + ' free')) + '</small></span></label>';
    }).join('');
    box.querySelectorAll('input').forEach(function (i) {
      i.addEventListener('change', function () { S.time = i.value; S.seats = []; update(); });
    });
  }

  /* ---------- step 2: the hall ---------- */
  function renderHall() {
    var taken = E.takenSeats(S.filmId, S.date, S.time), html = '<div class="screen" aria-hidden="true">EKRAN</div>';
    E.ROWS.forEach(function (r) {
      var sofa = r === 'H', wc = r === 'W', n = E.rowSize(r);
      html += '<div class="row' + (wc ? ' wcrow' : '') + '"><span class="rl" aria-hidden="true">' + r + '</span>';
      for (var i = 1; i <= n; i++) {
        var id = r + i, isTaken = !!taken[id], sel = S.seats.indexOf(id) > -1;
        html += '<button type="button" class="seat' + (sofa ? ' sofa' : '') + (wc ? ' wc' : '') + (!sofa && !wc && i === 6 ? ' aisle' : '') + '" data-seat="' + id + '"' +
          ' aria-pressed="' + sel + '"' + (isTaken ? ' disabled' : '') +
          ' aria-label="' + (sofa ? 'Sofa ' + i + ', seats two people' : wc ? 'Wheelchair space ' + i : 'Row ' + r + ', seat ' + i) + ', ' + E.money(E.PRICES[r]) + ', ' + (isTaken ? 'taken' : sel ? 'selected' : 'free') + '"></button>';
      }
      html += '<span class="rl" aria-hidden="true">' + r + '</span></div>';
    });
    $('hall').innerHTML = html;
    $('hall').onkeydown = function (e) {
      var k = e.key; if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(k) < 0) return;
      var cur = document.activeElement; if (!cur || !cur.classList.contains('seat')) return;
      var rows = [].slice.call($('hall').querySelectorAll('.row')), row = cur.closest('.row'), ri = rows.indexOf(row);
      var seatsIn = [].slice.call(row.querySelectorAll('.seat')), ci = seatsIn.indexOf(cur), target = null;
      if (k === 'ArrowLeft') target = seatsIn[ci - 1]; if (k === 'ArrowRight') target = seatsIn[ci + 1];
      if (k === 'ArrowUp' || k === 'ArrowDown') { var other = rows[ri + (k === 'ArrowUp' ? -1 : 1)]; if (other) { var os = other.querySelectorAll('.seat'); target = os[Math.min(ci, os.length - 1)]; } }
      if (target) { e.preventDefault(); target.focus(); }
    };
    $('hall').querySelectorAll('.seat').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.dataset.seat, k = S.seats.indexOf(id);
        if (k > -1) S.seats.splice(k, 1);
        else {
          if (S.seats.length >= E.MAX_SEATS) { $('h2hint').textContent = 'That’s the limit: 8 seats per booking.'; return; }
          S.seats.push(id);
        }
        S.seats.sort();
        b.setAttribute('aria-pressed', S.seats.indexOf(id) > -1);
        b.setAttribute('aria-label', b.getAttribute('aria-label').replace(/(free|selected)$/, S.seats.indexOf(id) > -1 ? 'selected' : 'free'));
        update();
      });
    });
  }

  /* ---------- step 3: extras ---------- */
  function renderExtras() {
    $('extras').innerHTML = E.EXTRAS.map(function (x) {
      return '<div class="extra"><div><b>' + esc(x.name) + ' &middot; ' + E.money(x.price) + '</b><small>' + esc(x.note) + '</small></div>' +
        '<div class="qty" role="group" aria-label="' + esc(x.name) + ' quantity"><button type="button" data-q="' + x.id + '" data-d="-1" aria-label="One fewer">&minus;</button>' +
        '<output id="q-' + x.id + '">' + S.qty[x.id] + '</output><button type="button" data-q="' + x.id + '" data-d="1" aria-label="One more">+</button></div></div>';
    }).join('');
    $('extras').querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.dataset.q, v = Math.max(0, Math.min(10, S.qty[id] + (+b.dataset.d))); S.qty[id] = v; $('q-' + id).textContent = v; update();
      });
    });
  }

  /* ---------- totals + summary ---------- */
  function totals() {
    var seatsTotal = S.seats.reduce(function (a, s) { return a + E.seatPrice(s); }, 0);
    var extrasTotal = E.EXTRAS.reduce(function (a, x) { return a + x.price * S.qty[x.id]; }, 0);
    return { seats: seatsTotal, extras: extrasTotal, all: seatsTotal + extrasTotal };
  }
  function summary() {
    var f = S.filmId && E.film(S.filmId), t = totals(), el = $('summary');
    if (!f) { el.innerHTML = '<div class="s-img empty"><h3>Your order</h3><p>Pick a film and it will show up here.</p></div><div class="body"><p class="fine">Concept site: nothing is charged and nothing leaves your browser.</p></div>'; return; }
    var lines = S.seats.map(function (s) { return '<li><span>' + esc(E.seatLabel(s)) + '</span><span>' + E.money(E.seatPrice(s)) + '</span></li>'; }).join('');
    E.EXTRAS.forEach(function (x) { if (S.qty[x.id]) lines += '<li><span>' + S.qty[x.id] + ' &times; ' + esc(x.name) + '</span><span>' + E.money(x.price * S.qty[x.id]) + '</span></li>'; });
    el.innerHTML = '<div class="s-img"><img src="' + f.img + '" alt=""><div><h3>' + esc(f.title) + '</h3><p>' + esc(f.genre) + ' &middot; ' + E.fmtMins(f.mins) + ' &middot; ' + f.rating + '</p></div></div>' +
      '<div class="body"><dl><div><dt>Night</dt><dd>' + (S.date ? esc(E.fmtDay(S.date)) : '&mdash;') + '</dd></div><div><dt>Film starts</dt><dd>' + (S.time || '&mdash;') + '</dd></div>' +
      '<div><dt>People</dt><dd>' + (S.seats.length ? E.peopleOf(S.seats) : '&mdash;') + '</dd></div></dl>' +
      (lines ? '<ul class="lines">' + lines + '</ul>' : '') +
      '<div class="total"><span>Total</span><b>' + E.money(t.all) + '</b></div><p class="fine">Concept site: nothing is charged and nothing leaves your browser.</p></div>';
  }

  /* ---------- steps ---------- */
  function go(n, focus) {
    S.step = n;
    var hd = document.querySelector('.book-head h1'); hd.innerHTML = (n === 4 ? 'Your ticket' : 'Take a seat') + '<span class="dot">.</span>'; delete hd.dataset.hlDone; E.handLetter(hd.parentNode);
    $('summary').hidden = n === 4; document.getElementById('main').classList.toggle('solo', n === 4);
    ['s1', 's2', 's3', 's4'].forEach(function (id, i) { $(id).hidden = (i + 1) !== n; });
    document.querySelectorAll('#stepper li').forEach(function (li) {
      var k = +li.dataset.step; li.className = k === n ? 'on' : (k < n ? 'done' : '');
      if (k === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    if (n === 2) renderHall();
    if (n === 3) renderExtras();
    update();
    if (focus !== false) { var h = $('s' + n).querySelector('h2'); h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); window.scrollTo({ top: document.querySelector('.book-head').offsetHeight + 40, behavior: 'smooth' }); }
  }
  function update() {
    $('to2').disabled = !(S.filmId && S.date && S.time);
    $('h1hint').textContent = $('to2').disabled ? 'Choose a film, a night and a time.' : '';
    $('to3').disabled = !S.seats.length;
    var ppl = E.peopleOf(S.seats);
    $('h2hint').textContent = S.seats.length ? S.seats.length + (S.seats.length === 1 ? ' seat' : ' seats') + (ppl !== S.seats.length ? ' · ' + ppl + ' people' : '') + ' · ' + E.money(totals().seats) : 'Pick at least one seat.';
    $('confirm').textContent = 'Confirm booking · ' + E.money(totals().all);
    summary();
  }
  $('to2').addEventListener('click', function () { go(2); });
  $('to3').addEventListener('click', function () { go(3); });
  document.querySelectorAll('[data-back]').forEach(function (b) { b.addEventListener('click', function () { go(+b.dataset.back); }); });

  /* ---------- confirm ---------- */
  var form = $('form');
  function bad(id, on) { $(id).closest('.field').classList.toggle('bad', on); $(id).setAttribute('aria-invalid', on ? 'true' : 'false'); }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('fn').value.trim(), phone = $('fp').value.trim(), mail = $('fe').value.trim();
    var okN = name.length > 1, okP = phone.replace(/\D/g, '').length >= 8, okE = !mail || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail);
    bad('fn', !okN); bad('fp', !okP); bad('fe', !okE);
    if (!(okN && okP && okE)) { (form.querySelector('.bad input') || {}).focus && form.querySelector('.bad input').focus(); return; }
    if (E.takenSeats(S.filmId, S.date, S.time) && S.seats.some(function (s) { return E.takenSeats(S.filmId, S.date, S.time)[s]; })) { alert('Someone just took one of those seats. Please pick again.'); go(2); return; }
    var t = totals(), f = E.film(S.filmId), pay = form.querySelector('input[name=pay]:checked').value;
    var b = { code: E.newCode(), filmId: f.id, filmTitle: f.title, date: S.date, time: S.time, seats: S.seats.slice(), name: name, phone: phone, email: mail,
      people: E.peopleOf(S.seats), extras: { popcorn: S.qty.popcorn, drink: S.qty.drink }, pay: pay, total: t.all, created: Date.now() };
    E.saveBooking(b); S.booking = b;
    $('ticketHere').innerHTML = E.ticketHTML(b);
    $('doneKick').textContent = 'Booking ' + b.code;
    $('doneSub').textContent = pay === 'door'
      ? 'Your ' + (b.seats.length === 1 ? 'seat is' : b.seats.length + ' seats are') + ' held. Pay ' + E.money(b.total) + ' at the box office up to 15 minutes before the film starts, and show this ticket or just say your name. You can cancel any time before then from My tickets.'
      : 'All paid (it’s a concept, so no money moved). Show this ticket or just say your name at the door. You can cancel any time before the film starts from My tickets.';
    document.querySelectorAll('[data-ticket-count]').forEach(function (el) { var n = E.bookings().length; el.textContent = n; el.hidden = !n; });
    history.replaceState(null, '', 'book.html'); go(4);
  });
  $('print').addEventListener('click', function () { window.print(); });
  $('ical').addEventListener('click', function () { if (S.booking) E.downloadICS(S.booking); });

  /* ---------- go ---------- */
  renderFilms(); renderDays(); renderTimes(); update();
  go(1, false);
  if (S.filmId && S.date && S.time) { /* deep link from a listing: skip straight to the seats */ go(2, false); }
})();
