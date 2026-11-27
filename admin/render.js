/* Valtek sitesi: content.json -> index.html
   Hem kontrol panelinde (tarayıcı) hem testlerde (Node) aynı dosya kullanılır. */
(function (root) {
  'use strict';

  var CARD_SECTIONS = ['about', 'pioneering', 'services', 'rdn', 'tavi'];

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  // Kutucuk metni: satır sonu -> <br>
  function multi(s) {
    return esc(String(s == null ? '' : s).replace(/\r\n?/g, '\n').trim()).replace(/\n+/g, '<br>');
  }
  function line(s) { return esc(String(s == null ? '' : s).replace(/\s+/g, ' ').trim()); }
  function clean(s) { return String(s == null ? '' : s).replace(/\r\n?/g, '\n').trim(); }

  function list(cards, cls) {
    var items = (cards || []).map(clean).filter(Boolean);
    if (!items.length) return '';
    return '<ul class="' + cls + '">' + items.map(function (c) { return '<li>' + multi(c) + '</li>'; }).join('') + '</ul>';
  }

  // Kaydetmeden önce kontrol: boş zorunlu alan veya boş kutucuk varsa hata listesi döner
  function validate(c) {
    var errs = [];
    function need(path, label) {
      var v = path.split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, c);
      if (typeof v !== 'string' || !v.trim()) errs.push(label + ' boş olamaz.');
    }
    if (!c || typeof c !== 'object') return ['İçerik okunamadı.'];
    need('site.company', 'Firma adı'); need('site.email', 'E-posta'); need('site.web', 'Web adresi');
    need('hero.title', 'Açılış başlığı');
    need('vision.title', 'Vizyon başlığı'); need('vision.text', 'Vizyon metni');
    need('mission.title', 'Misyon başlığı'); need('mission.text', 'Misyon metni');
    need('about.menu', 'Hakkımızda menü adı'); need('about.title', 'Hakkımızda başlığı');
    need('pioneering.menu', 'Öncülüklerimiz menü adı'); need('pioneering.title', 'Öncülüklerimiz başlığı');
    need('services.menu', 'Hizmetlerimiz menü adı'); need('services.title', 'Hizmetlerimiz başlığı');
    need('activities.menu', 'RDN & TAVI menü adı');
    need('rdn.title', 'RDN kutu başlığı'); need('tavi.title', 'TAVI kutu başlığı');
    need('contact.menu', 'İletişim menü adı'); need('contact.title', 'İletişim başlığı');
    need('contact.address', 'Adres');
    CARD_SECTIONS.forEach(function (k) {
      var s = c[k];
      if (!s || !Array.isArray(s.cards)) { errs.push('Kutucuk listesi bozuk: ' + k); return; }
      s.cards.forEach(function (t, i) {
        if (typeof t !== 'string' || !t.trim()) errs.push(sectionName(k) + ': ' + (i + 1) + '. kutucuk boş. Doldurun ya da silin.');
      });
    });
    return errs;
  }
  function sectionName(k) {
    return { about: 'Hakkımızda', pioneering: 'Öncülüklerimiz', services: 'Hizmetlerimiz', rdn: 'RDN', tavi: 'TAVI' }[k] || k;
  }

  function render(c) {
    var s = c.site, a = c.about, p = c.pioneering, h = c.services, r = c.rdn, t = c.tavi, k = c.contact;
    var mapUrl = 'https://www.google.com/maps/search/?api=1&query=' +
      encodeURIComponent(clean(k.mapQuery || k.address)).replace(/%20/g, '+');
    var addr = esc(clean(k.address));

    return '<!doctype html>\n<html lang="tr">\n<head>\n' +
'<meta charset="utf-8">\n' +
'<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
'<meta name="description" content="' + line(s.company) + ' · ' + line(s.web) + '">\n' +
'<title>Valtek Sağlık Teknolojileri</title>\n' +
'<link rel="preconnect" href="https://fonts.googleapis.com">\n' +
'<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lexend:wght@400;500;600;700&family=Source+Sans+3:wght@400;600;700&display=swap">\n' +
'<link rel="stylesheet" href="site.css">\n' +
'</head>\n<body>\n\n' +
'<div class="topbar"><div class="wrap">\n' +
'  <span>' + line(s.email) + '</span>\n' +
'  <span><b>' + line(s.company) + '</b>' + (clean(s.city) ? ' · ' + line(s.city) : '') + '</span>\n' +
'</div></div>\n\n' +
'<header class="site"><div class="wrap">\n' +
'  <a class="logo" href="#anasayfa" aria-label="valtek anasayfa"><img src="img/logo.jpg" alt="valtek"></a>\n' +
'  <button class="menu-btn" id="menuBtn" aria-expanded="false" aria-controls="mainNav">Menü</button>\n' +
'  <nav id="mainNav"><ul>\n' +
'    <li><a href="#hakkimizda">' + line(a.menu) + '</a></li>\n' +
'    <li><a href="#onculuklerimiz">' + line(p.menu) + '</a></li>\n' +
'    <li><a href="#hizmetlerimiz">' + line(h.menu) + '</a></li>\n' +
'    <li><a href="#faaliyetler">' + line(c.activities.menu) + '</a></li>\n' +
'    <li><a href="#iletisim">' + line(k.menu) + '</a></li>\n' +
'  </ul></nav>\n' +
'</div></header>\n\n' +
'<section class="hero" id="anasayfa"><div class="wrap">\n' +
'  <h1>' + line(c.hero.title) + '</h1>\n' +
'</div></section>\n\n' +
'<div class="wrap">\n  <div class="vm">\n' +
'    <article><h3>' + line(c.vision.title) + '</h3><p>' + multi(c.vision.text) + '</p></article>\n' +
'    <article><h3>' + line(c.mission.title) + '</h3><p>' + multi(c.mission.text) + '</p></article>\n' +
'  </div>\n</div>\n\n' +
'<section class="block" id="hakkimizda"><div class="wrap split">\n  <div>\n' +
'    <div class="sec-head"><h2>' + line(a.title) + '</h2></div>\n' +
'    <div class="prose">\n' +
(clean(a.lead) ? '<p class="first">' + multi(a.lead) + '</p>\n' : '') +
list(a.cards, 'pts') + '\n</div>\n  </div>\n' +
'  <figure class="photo"><img src="img/ameliyathane.jpg" alt="VALTEK ameliyathane sistemleri"></figure>\n' +
'</div></section>\n\n' +
'<section class="block alt" id="onculuklerimiz"><div class="wrap">\n' +
'  <div class="sec-head"><h2>' + line(p.title) + '</h2></div>\n' +
'  <div class="lead-card cards-wrap">\n' +
(clean(p.subtitle) ? '    <h3>' + line(p.subtitle) + '</h3>\n' : '') +
'    ' + list(p.cards, 'cards') + '\n  </div>\n</div></section>\n\n' +
'<section class="block" id="hizmetlerimiz"><div class="wrap">\n<div class="split">\n' +
'  <figure class="photo"><img src="img/klinik-kolaj.jpg" alt="VALTEK klinik destek ekibi"></figure>\n' +
'  <div>\n    <div class="sec-head"><h2>' + line(h.title) + '</h2></div>\n' +
'    <div class="prose">\n' +
(clean(h.lead) ? '<p class="first">' + multi(h.lead) + '</p>\n' : '') +
'\n</div>\n  </div>\n</div>\n' +
list(h.cards, 'pts pts-row') + '\n</div></section>\n\n' +
'<section class="block alt" id="faaliyetler"><div class="wrap">\n    <div class="areas">\n' +
area('rdn', r) + area('medtronic', t) +
'  </div>\n</div></section>\n\n' +
'<section class="block" id="iletisim"><div class="wrap">\n' +
'  <div class="sec-head addr-head"><h2>' + line(k.title) + '</h2></div>\n' +
'  <div class="contact">\n' +
'    <div class="addr"><span class="co">' + line(s.company) + '</span><span class="row">' + addr + '</span>\n' +
'<span class="row">' + line(s.email) + '</span><span class="row">' + line(s.web) + '</span></div>\n' +
'    <a class="map" href="' + esc(mapUrl) + '" target="_blank" rel="noopener">\n' +
'      <svg class="map-art" viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">\n' +
'        <rect width="400" height="260" class="m-bg"/>\n' +
'        <path d="M-10 70 L410 40 M-10 190 L410 150 M60 -10 L120 270 M250 -10 L300 270 M-10 120 Q200 100 410 110" class="m-road"/>\n' +
'        <path d="M-10 230 L410 205 M170 -10 L190 270" class="m-road-major"/>\n' +
'        <g transform="translate(200 120)"><path d="M0 22 C-14 4 -16 -4 -16 -8 a16 16 0 0 1 32 0 c0 4 -2 12 -16 30z" class="m-pin"/><circle r="6" cy="-8" class="m-pin-dot"/></g>\n' +
'      </svg>\n' +
'      <span class="map-cap">' + line(k.mapCaption) + '<b>Google Haritalar\'da aç ↗</b></span>\n' +
'    </a>\n  </div>\n</div></section>\n\n' +
'<footer class="site"><div class="wrap">\n' +
'  <span>' + line(s.company) + '</span>\n' +
'  <span>' + line(s.web) + '</span>\n' +
'</div></footer>\n\n' +
'<script>\n' +
"const btn=document.getElementById('menuBtn'),nav=document.getElementById('mainNav');\n" +
"btn.addEventListener('click',()=>{const o=nav.classList.toggle('open');btn.setAttribute('aria-expanded',o)});\n" +
"nav.addEventListener('click',e=>{if(e.target.tagName==='A'){nav.classList.remove('open');btn.setAttribute('aria-expanded','false')}});\n" +
'</script>\n\n</body>\n</html>\n';
  }

  function area(id, x) {
    return '    <article class="area" id="' + id + '">\n' +
      '      <header><h3>' + line(x.title) + '</h3>' + (clean(x.subtitle) ? '<p>' + line(x.subtitle) + '</p>' : '') + '</header>\n' +
      '      <div class="prose">\n' + list(x.cards, 'pts') + '\n</div>\n    </article>\n';
  }

  var api = { render: render, validate: validate, CARD_SECTIONS: CARD_SECTIONS, sectionName: sectionName };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ValtekRender = api;
})(this);
