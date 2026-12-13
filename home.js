(function () {
  'use strict';
  var E = window.Ekran, esc = E.esc;

  /* tonight line */
  (function () {
    var today = E.days(1)[0], left = 0;
    E.FILMS.forEach(function (f) { E.showtimes(f, today).forEach(function (t) { if (!E.isPast(today, t)) left++; }); });
    var el = document.getElementById('tonight');
    el.textContent = left ? 'Tonight: ' + left + ' screening' + (left === 1 ? '' : 's') + ' still to come' : 'Tonight’s screenings are over. Tomorrow starts at 15:30';
  })();

  /* posters */
  var films = document.getElementById('films');
  films.innerHTML = E.FILMS.map(function (f) {
    var chips = E.upcoming(f, 3).map(function (u) {
      return '<a class="chip" href="book.html?film=' + f.id + '&date=' + u.date + '&time=' + u.time.replace(':', '') + '"><small>' + esc(E.dayLabel(u.date)) + '</small>' + u.time + '</a>';
    }).join('');
    return '<article class="film rv">' +
      '<a class="poster" href="book.html?film=' + f.id + '" aria-label="Book ' + esc(f.title) + '"><img src="' + f.img + '" width="688" height="1024" loading="lazy" alt="Painted poster for ' + esc(f.title) + '"></a>' +
      '<h3>' + esc(f.title) + '</h3>' +
      '<p class="meta">' + esc(f.genre) + ' &middot; ' + E.fmtMins(f.mins) + ' &middot; ' + esc(f.rating) + '<br>From \u09F3250</p>' +
      '<p class="line">' + esc(f.line) + '</p>' +
      '<div class="chips" aria-label="Next screenings">' + chips + '</div></article>';
  }).join('');

  /* listings board */
  var ds = E.days(7);
  var head = '<tr><th scope="col">Film</th>' + ds.map(function (d) { return '<th scope="col">' + esc(E.dayLabel(d)) + '<small>' + esc(E.fmtDay(d)) + '</small></th>'; }).join('') + '</tr>';
  var body = E.FILMS.map(function (f) {
    return '<tr><th scope="row">' + esc(f.title) + '</th>' + ds.map(function (d) {
      return '<td>' + E.showtimes(f, d).map(function (t) {
        var cls = 'slot' + (t === E.LATE ? ' late' : '') + (E.isPast(d, t) ? ' past' : '');
        return '<a class="' + cls + '" href="book.html?film=' + f.id + '&date=' + d + '&time=' + t.replace(':', '') + '">' + t + '</a>';
      }).join('') + '</td>';
    }).join('') + '</tr>';
  }).join('');
  document.getElementById('board').innerHTML = '<table><thead>' + head + '</thead><tbody>' + body + '</tbody></table>';

  /* phone-friendly listings: pick a night, see every film's times */
  var bm = document.getElementById('boardM');
  bm.innerHTML = '<div class="mpills" role="tablist" aria-label="Pick a night">' + ds.map(function (d, i) {
    return '<button type="button" role="tab" aria-selected="' + (i === 0) + '" data-i="' + i + '">' + esc(E.dayLabel(d)) + '<small>' + esc(E.fmtDay(d).replace(/^\w+ /, '')) + '</small></button>';
  }).join('') + '</div><div class="mlist"></div>';
  function drawDay(i) {
    var d = ds[i];
    bm.querySelectorAll('.mpills button').forEach(function (b) { b.setAttribute('aria-selected', String(+b.dataset.i === i)); });
    bm.querySelector('.mlist').innerHTML = E.FILMS.map(function (f) {
      return '<div class="mf"><h3>' + esc(f.title) + '</h3>' + E.showtimes(f, d).map(function (t) {
        var cls = 'slot' + (t === E.LATE ? ' late' : '') + (E.isPast(d, t) ? ' past' : '');
        return '<a class="' + cls + '" href="book.html?film=' + f.id + '&date=' + d + '&time=' + t.replace(':', '') + '">' + t + (t === E.LATE ? ' late show' : '') + '</a>';
      }).join('') + '</div>';
    }).join('');
  }
  bm.querySelectorAll('.mpills button').forEach(function (b) { b.addEventListener('click', function () { drawDay(+b.dataset.i); }); });
  drawDay(0);

  E.handLetter();
  document.querySelectorAll('.rv').forEach(function (el) { if (el.getBoundingClientRect().top < innerHeight) el.classList.add('in'); });
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { threshold: 0.12 });
    document.querySelectorAll('.rv:not(.in)').forEach(function (el) { io.observe(el); });
  } else document.querySelectorAll('.rv').forEach(function (el) { el.classList.add('in'); });
})();
