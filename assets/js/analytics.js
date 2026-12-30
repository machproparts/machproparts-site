/* Google Analytics 4 loader for MachPro Parts.
   External file so the site CSP can stay without inline-script exceptions. */
(function () {
  var ID = 'G-PPQLF5PT91';
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', ID);
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ID);
  document.head.appendChild(s);
})();
