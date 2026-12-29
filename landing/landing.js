// Landing page do Baby Evolution. Carregado no <head>, sem defer: o encaminhamento ao app acontece antes de desenhar.
(function () {
  var APP = 'https://web.babyevolution.app/';

  // 1. Links do app que chegam à landing (convite e atalhos do ícone) vão para o app, com os mesmos parâmetros.
  var q = new URLSearchParams(location.search);
  if (q.has('convite') || q.has('acao')) { location.replace(APP + location.search + location.hash); return; }

  var GA = String(window.BE_GA_ID || '');
  var GROUP = { content_group: 'landing' };
  var KEY = 'be.consent';
  var choice = null;
  try { choice = localStorage.getItem(KEY); } catch (e) {}

  // 2. Google Analytics com Consent Mode v2: tudo negado por padrão; só a análise muda, e só com "Aceitar".
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  if (GA) {
    gtag('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
    if (choice === 'granted') gtag('consent', 'update', { analytics_storage: 'granted' });
    gtag('js', new Date());
    // Grupo de conteúdo "landing" em cada evento (no config o gtag não o envia): separa a landing do app ("app")
    // na mesma propriedade do GA. Por isso o page_view sai à mão, com o grupo.
    gtag('config', GA, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
    gtag('event', 'page_view', GROUP);
    // Depois do load: o GA não atrasa a primeira tela. Uma falha (bloqueador) não afeta a página.
    window.addEventListener('load', function () {
      var s = document.createElement('script');
      s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA);
      document.head.appendChild(s);
    });
  }
  function track(name, params) { if (GA) try { gtag('event', name, Object.assign({}, params, GROUP)); } catch (e) {} }

  function clearGaCookies() {
    var host = location.hostname, parts = host.split('.'), root = parts.slice(-2).join('.');
    document.cookie.split(';').forEach(function (c) {
      var n = c.split('=')[0].trim();
      if (n !== '_ga' && n.indexOf('_ga_') !== 0) return;
      [host, '.' + host, '.' + root].forEach(function (d) {
        document.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=' + d;
      });
      document.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    // 3. Faixa de idioma: na página em português, para quem não tem português no navegador. Não redireciona.
    var bar = document.getElementById('langbar');
    if (bar) {
      var langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
      var pt = Array.prototype.some.call(langs, function (l) { return /^pt\b/i.test(l); });
      if (!pt) bar.hidden = false;
    }

    // 4. Topo com borda depois de rolar.
    var top = document.querySelector('.top');
    if (top) {
      var onScroll = function () { top.classList.toggle('scrolled', window.scrollY > 8); };
      window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    }

    // 5. Eventos: data-ga="evento:valor" nos links e botões; perguntas frequentes pelo atributo data-faq.
    document.addEventListener('click', function (e) {
      var el = e.target.closest && e.target.closest('[data-ga]');
      if (!el) return;
      var p = el.getAttribute('data-ga').split(':');
      if (p[0] === 'open_app') track('open_app', { placement: p[1], transport_type: 'beacon' });
      else if (p[0] === 'language_switch') track('language_switch', { to: p[1], transport_type: 'beacon' });
    });
    Array.prototype.forEach.call(document.querySelectorAll('details[data-faq]'), function (d) {
      d.addEventListener('toggle', function () { if (d.open) track('faq_open', { question: d.getAttribute('data-faq') }); });
    });

    // 6. Faixa de cookies: só com o GA configurado.
    var box = document.getElementById('consent'), again = document.getElementById('cookies');
    if (!GA || !box) return;
    if (again) again.hidden = false;
    function size() { document.body.style.setProperty('--consent-h', box.hidden ? '0px' : (box.offsetHeight + 24) + 'px'); }
    function showBox() { box.hidden = false; document.body.classList.add('has-consent'); size(); }
    function hideBox() { box.hidden = true; document.body.classList.remove('has-consent'); size(); }
    function decide(v) {
      try { localStorage.setItem(KEY, v); } catch (e) {}
      gtag('consent', 'update', { analytics_storage: v });
      if (v === 'denied') clearGaCookies();
      hideBox();
    }
    box.querySelector('[data-consent=granted]').addEventListener('click', function () { decide('granted'); });
    box.querySelector('[data-consent=denied]').addEventListener('click', function () { decide('denied'); });
    if (again) again.addEventListener('click', function () { showBox(); box.querySelector('button').focus(); });
    window.addEventListener('resize', function () { if (!box.hidden) size(); });
    if (choice !== 'granted' && choice !== 'denied') showBox();
  });
})();
