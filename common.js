/* Kino Ekran — shared data, helpers and the ticket renderer.
   A concept site: nothing here talks to a server. Bookings live in this browser (localStorage). */
(function () {
  'use strict';

  /* ---------- the programme ---------- */
  var FILMS = [
    { id: 'still-there', title: 'Are You Still There?', img: 'poster-still-there.jpg', genre: 'Drama', mins: 112, rating: '12+',
      line: 'A night-shift programmer’s television starts asking questions. Only one of them is about the show.',
      times: ['16:00', '18:30', '21:15'], late: true },
    { id: 'skip-intro', title: 'Skip Intro', img: 'poster-skip-intro.jpg', genre: 'Musical comedy', mins: 98, rating: 'All ages',
      line: 'One small man walks onto the biggest stage in town and the whole house sings him through.',
      times: ['15:30', '17:45', '20:00'], late: false },
    { id: 'next-episode', title: 'Next Episode in 5', img: 'poster-next-episode.jpg', genre: 'Thriller', mins: 125, rating: '15+',
      line: 'Five minutes on the clock. The popcorn never lasts, and neither does anyone’s alibi.',
      times: ['17:00', '19:30', '22:00'], late: true },
    { id: 'best-seat', title: 'Best Seat in the House', img: 'poster-best-seat.jpg', genre: 'Romance', mins: 104, rating: '12+',
      line: 'Row F, seat 7. Two strangers, one armrest, and a film neither of them came to see.',
      times: ['16:30', '19:00', '21:30'], late: false }
  ];
  var LATE = '23:59';

  /* the hall: eight rows, ten seats, a sofa row at the back */
  var ROWS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'W', 'H'];
  var COLS = 10;
  var PRICES = { A: 250, B: 250, C: 350, D: 350, E: 350, F: 350, G: 350, W: 350, H: 700 };
  function rowSize(r) { return r === 'H' ? 5 : r === 'W' ? 2 : COLS; }
  var EXTRAS = [
    { id: 'popcorn', name: 'Popcorn clock combo', note: 'Large popcorn, refilled until the credits', price: 280 },
    { id: 'drink', name: 'Cold drink', note: 'Lemon soda, cola or water', price: 120 }
  ];
  var MAX_SEATS = 8;

  /* ---------- small helpers ---------- */
  function money(n) { return '৳' + Math.round(n).toLocaleString('en-US'); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseISO(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function film(id) { return FILMS.filter(function (f) { return f.id === id; })[0]; }
  function fmtMins(m) { return Math.floor(m / 60) + 'h ' + pad(m % 60); }
  function fmtDay(dateISO, style) {
    var d = parseISO(dateISO);
    return new Intl.DateTimeFormat('en-GB', style === 'long'
      ? { weekday: 'long', day: 'numeric', month: 'long' }
      : { weekday: 'short', day: 'numeric', month: 'short' }).format(d);
  }
  function days(n) {
    var out = [], t = new Date(); t.setHours(0, 0, 0, 0);
    for (var i = 0; i < (n || 7); i++) { var d = new Date(t); d.setDate(t.getDate() + i); out.push(iso(d)); }
    return out;
  }
  function dayLabel(dateISO) {
    var d = days(2);
    if (dateISO === d[0]) return 'Tonight';
    if (dateISO === d[1]) return 'Tomorrow';
    return new Intl.DateTimeFormat('en-GB', { weekday: 'short' }).format(parseISO(dateISO));
  }
  function showtimes(f, dateISO) {
    var dow = parseISO(dateISO).getDay(), t = f.times.slice();
    if (f.late && (dow === 5 || dow === 6)) t.push(LATE);
    return t;
  }
  function isPast(dateISO, time) {
    return new Date(dateISO + 'T' + time + ':00').getTime() < Date.now();
  }
  function upcoming(f, limit) {
    var out = [];
    days(7).forEach(function (d) {
      showtimes(f, d).forEach(function (t) { if (!isPast(d, t)) out.push({ date: d, time: t }); });
    });
    return out.slice(0, limit || 3);
  }

  /* ---------- seeded "other people" so the hall never looks empty ---------- */
  function hashStr(s) { var h = 1779033703 ^ s.length; for (var i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } return h >>> 0; }
  function rng(seed) { return function () { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; var t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------- storage ---------- */
  var KEY = 'ekran.bookings.v1';
  function bookings() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }
  function writeBookings(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* private mode: fine for a concept */ } }
  function saveBooking(b) { var l = bookings(); l.unshift(b); writeBookings(l); }
  function removeBooking(code) { writeBookings(bookings().filter(function (b) { return b.code !== code; })); }

  function takenSeats(filmId, dateISO, time) {
    var r = rng(hashStr(filmId + '|' + dateISO + '|' + time)), taken = {};
    var hour = +time.slice(0, 2), dow = parseISO(dateISO).getDay();
    var fill = 0.18 + (hour >= 18 ? 0.16 : 0) + (dow === 5 || dow === 6 ? 0.1 : 0) + (time === LATE ? -0.08 : 0);
    ROWS.forEach(function (row) {
      var n = rowSize(row);
      for (var i = 1; i <= n; i++) {
        var p = row === 'H' ? fill * 0.6 : row === 'W' ? fill * 0.25 : fill * (row === 'A' ? 0.55 : 1);
        if (r() < p) taken[row + i] = true;
      }
    });
    bookings().forEach(function (b) {
      if (b.filmId === filmId && b.date === dateISO && b.time === time) b.seats.forEach(function (s) { taken[s] = true; });
    });
    return taken;
  }

  function seatPrice(id) { return PRICES[id.charAt(0)]; }
  function seatLabel(id) {
    var r = id.charAt(0);
    if (r === 'H') return 'Sofa ' + id + ' (2 people)';
    if (r === 'W') return 'Wheelchair space ' + id.slice(1);
    return 'Row ' + r + ' · Seat ' + id.slice(1);
  }
  function peopleOf(seats) { return seats.reduce(function (n, s) { return n + (s.charAt(0) === 'H' ? 2 : 1); }, 0); }
  function newCode() {
    var a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', s = 'EKR-';
    for (var i = 0; i < 5; i++) s += a.charAt(Math.floor(Math.random() * a.length));
    return s;
  }

  /* ---------- hand-cut lettering: deterministic, readable ---------- */
  var ROT = [-3, 2.5, -2, 3.5, -2.5, 2, -3.5, 3, -2, 2.5, -3, 2];
  var DY = [0, -5, 3, -3, 5, -4, 2, -6, 4, -2, 3, -3];
  function handLetter(root) {
    (root || document).querySelectorAll('[data-hl]').forEach(function (el) {
      if (el.dataset.hlDone) return; el.dataset.hlDone = '1';
      var text = el.textContent; el.setAttribute('aria-label', text.replace(/\s+/g, ' ').trim());
      var amt = parseFloat(el.dataset.hl) || 1, i = +(el.dataset.hlSeed || 0);
      var frag = document.createDocumentFragment();
      function walk(node, target) {
        node.childNodes.forEach(function (n) {
          if (n.nodeType === 3) {
            n.textContent.split(/(\s+)/).forEach(function (part) {
              if (!part) return;
              if (/^\s+$/.test(part)) { target.appendChild(document.createTextNode(' ')); return; }
              var w = document.createElement('span'); w.className = 'hw'; w.setAttribute('aria-hidden', 'true');
              part.split('').forEach(function (ch) {
                var s = document.createElement('span'); s.textContent = ch;
                s.style.transform = 'translateY(' + (DY[i % DY.length] * amt) + 'px) rotate(' + (ROT[i % ROT.length] * amt) + 'deg)'; i++;
                w.appendChild(s);
              });
              target.appendChild(w);
            });
          } else if (n.nodeName === 'BR') { target.appendChild(document.createElement('br')); }
          else if (n.nodeType === 1) { var c = n.cloneNode(false); c.setAttribute('aria-hidden', 'true'); walk(n, c); target.appendChild(c); }
        });
      }
      walk(el, frag); el.textContent = ''; el.appendChild(frag);
    });
  }

  /* ---------- ticket ---------- */
  function barcode(code) {
    var h = hashStr(code), x = 0, bars = '';
    for (var i = 0; i < 34; i++) {
      h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
      var w = 1 + (h % 3), gap = 1 + ((h >>> 5) % 2);
      bars += '<rect x="' + x + '" y="0" width="' + w + '" height="44"/>'; x += w + gap;
    }
    return '<svg viewBox="0 0 ' + x + ' 44" width="100%" height="44" preserveAspectRatio="none" aria-hidden="true" fill="currentColor">' + bars + '</svg>';
  }
  function ticketHTML(b) {
    var f = film(b.filmId) || { title: b.filmTitle, mins: 100 };
    var seats = b.seats.map(function (s) { return '<li>' + esc(seatLabel(s)) + '</li>'; }).join('');
    var people = b.people || peopleOf(b.seats), ex = b.extras || {}, exl = [];
    if (ex.popcorn) exl.push(ex.popcorn + '× Popcorn clock combo');
    if (ex.drink) exl.push(ex.drink + '× Cold drink');
    var extrasLine = exl.length ? '<p class="t-extras">Includes ' + exl.join(' · ') + '</p>' : '';
    return '' +
      '<article class="ticket" aria-label="Ticket ' + esc(b.code) + '">' +
        '<div class="ticket-main">' +
          '<p class="t-kicker">Kino Ekran · The Living Room</p>' +
          '<h3 class="t-title">' + esc(f.title) + '</h3>' +
          '<p class="t-admit">Admit <b>' + people + '</b></p>' +
          '<dl class="t-grid">' +
            '<div><dt>Date</dt><dd>' + esc(fmtDay(b.date, 'long')) + '</dd></div>' +
            '<div><dt>Film starts</dt><dd>' + esc(b.time) + '</dd></div>' +
            '<div><dt>Name</dt><dd>' + esc(b.name) + '</dd></div>' +
            '<div><dt>Total</dt><dd>' + money(b.total) + '</dd></div>' +
          '</dl>' +
          '<ul class="t-seats">' + seats + '</ul>' +
          extrasLine + '<p class="t-note">Be seated by ' + esc(b.time) + '. The film starts on the dot and we do not do trailers. <em>Concept ticket, not valid for entry anywhere.</em></p>' +
        '</div>' +
        '<div class="ticket-stub">' +
          (f.img ? '<img class="t-art" src="' + f.img + '" alt="">' : '') +
          '<p class="t-keep">Keep the stub</p>' +
          '<div class="t-bar">' + barcode(b.code) + '</div>' +
          '<p class="t-code">' + esc(b.code) + '</p>' +
        '</div>' +
      '</article>';
  }

  function icsDate(dateISO, time, addMin) {
    var d = new Date(dateISO + 'T' + time + ':00'); if (addMin) d = new Date(d.getTime() + addMin * 60000);
    return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + 'T' + pad(d.getHours()) + pad(d.getMinutes()) + '00';
  }
  function downloadICS(b) {
    var f = film(b.filmId) || { title: b.filmTitle, mins: 110 };
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kino Ekran//Concept//EN', 'BEGIN:VEVENT',
      'UID:' + b.code + '@kino-ekran.concept', 'DTSTAMP:' + icsDate(iso(new Date()), '00:00'),
      'DTSTART:' + icsDate(b.date, b.time), 'DTEND:' + icsDate(b.date, b.time, f.mins),
      'SUMMARY:' + f.title + ' at Kino Ekran', 'LOCATION:Kino Ekran (a concept cinema)',
      'DESCRIPTION:Booking ' + b.code + '. Seats: ' + b.seats.join(', ') + '. Be seated by ' + b.time + '.',
      'END:VEVENT', 'END:VCALENDAR'];
    var blob = new Blob([lines.join('\r\n')], { type: 'text/calendar' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = b.code + '.ics';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ---------- page chrome ---------- */
  function chrome() {
    document.documentElement.classList.add('js');
    var btn = document.querySelector('.nav-toggle'), nav = document.getElementById('nav');
    if (btn && nav) btn.addEventListener('click', function () {
      var open = nav.classList.toggle('open'); btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    var n = bookings().length, badge = document.querySelectorAll('[data-ticket-count]');
    badge.forEach(function (el) { el.textContent = n ? n : ''; el.hidden = !n; });
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { threshold: 0.12 });
      document.querySelectorAll('.rv').forEach(function (el) { io.observe(el); });
    } else { document.querySelectorAll('.rv').forEach(function (el) { el.classList.add('in'); }); }
    handLetter();
  }

  window.Ekran = {
    FILMS: FILMS, LATE: LATE, ROWS: ROWS, COLS: COLS, PRICES: PRICES, EXTRAS: EXTRAS, MAX_SEATS: MAX_SEATS,
    money: money, esc: esc, iso: iso, parseISO: parseISO, film: film, fmtMins: fmtMins, fmtDay: fmtDay, days: days, dayLabel: dayLabel,
    showtimes: showtimes, isPast: isPast, upcoming: upcoming, bookings: bookings, saveBooking: saveBooking, removeBooking: removeBooking,
    takenSeats: takenSeats, rowSize: rowSize, peopleOf: peopleOf, seatPrice: seatPrice, seatLabel: seatLabel, newCode: newCode, handLetter: handLetter,
    ticketHTML: ticketHTML, downloadICS: downloadICS, chrome: chrome
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', chrome); else chrome();
})();
