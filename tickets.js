(function () {
  'use strict';
  var E = window.Ekran, list = document.getElementById('list');

  function render() {
    var bs = E.bookings();
    document.querySelectorAll('[data-ticket-count]').forEach(function (el) { el.textContent = bs.length; el.hidden = !bs.length; });
    if (!bs.length) {
      list.innerHTML = '<div class="empty-state"><img src="poster-still-there.jpg" alt="" width="688" height="1024"><div>' +
        '<h2 data-hl="0.8">Nothing booked yet.</h2><p class="lead" style="margin-bottom:26px">Your tickets will wait here, in this browser, until you need them. Pick a film and take a seat.</p>' +
        '<a class="btn" href="book.html">Book seats</a></div></div>';
      E.handLetter(list); return;
    }
    list.innerHTML = '<div class="list">' + bs.map(function (b) {
      var past = E.isPast(b.date, b.time);
      return '<div class="one" data-code="' + E.esc(b.code) + '">' + E.ticketHTML(b) +
        '<p style="text-align:center;margin-top:18px;color:var(--mute)">' + (past ? 'This one has already screened. We hope it was worth the popcorn.' : 'Pay ' + (b.pay === 'door' ? E.money(b.total) + ' at the box office up to 15 minutes before the film starts.' : 'nothing more: this one is marked paid (concept).')) + '</p>' +
        '<div class="acts"><button class="btn sm" data-act="print">Print</button><button class="btn ghost sm" data-act="ical">Add to calendar</button>' + (past ? '' : '<button class="btn ghost sm" data-act="cancel">Cancel booking</button>') + '</div></div>';
    }).join('') + '</div>';
    list.querySelectorAll('.one').forEach(function (box) {
      var code = box.dataset.code, b = bs.filter(function (x) { return x.code === code; })[0];
      box.querySelector('[data-act=print]').addEventListener('click', function () {
        document.querySelectorAll('.one').forEach(function (o) { o.classList.add('no-print'); }); box.classList.remove('no-print'); window.print();
        setTimeout(function () { document.querySelectorAll('.one').forEach(function (o) { o.classList.remove('no-print'); }); }, 500);
      });
      box.querySelector('[data-act=ical]').addEventListener('click', function () { E.downloadICS(b); });
      var cb = box.querySelector('[data-act=cancel]'); if (cb) cb.addEventListener('click', function () {
        if (confirm('Cancel booking ' + code + '? The seats go back on sale.')) { E.removeBooking(code); render(); }
      });
    });
  }
  render();
})();
