// Sends one Google Analytics event when a reader taps a link to the app.
//
//   app_link_tap  a link to a /links/ page. link_type is trails, parks,
//                 campsites, wildlife or home. link_id is the resource.
//   store_tap     a link to the app on the App Store or Google Play.
//
// source_path is the page that has the link. The /links/ pages load this file
// too, so it is plain JavaScript with no imports. webpack.mix.js copies it.
(function (root) {
  function describeTap(href, base) {
    var url;

    try {
      url = new URL(href, base);
    } catch (error) {
      return null;
    }

    if (url.hostname === 'apps.apple.com' && url.pathname.indexOf('id6636470632') !== -1) {
      // The link to the reviews is not an install action.
      return url.searchParams.has('see-all')
        ? null
        : {name: 'store_tap', params: {store: 'app_store'}};
    }

    if (url.hostname === 'play.google.com' && url.searchParams.get('id') === 'com.mgk.savannaguides') {
      return {name: 'store_tap', params: {store: 'google_play'}};
    }

    var match = url.hostname === new URL(base).hostname &&
      /^\/links(?:\/([^/]+)\/([^/]+?)(?:\.html)?)?\/?$/.exec(url.pathname);

    // Profile links have a username in the query, so they send nothing.
    if (!match || match[1] === 'users') {
      return null;
    }

    return {
      name: 'app_link_tap',
      params: {link_type: match[1] || 'home', link_id: match[2] || 'home'}
    };
  }

  root.sgDescribeTap = describeTap;

  if (!root.document) {
    return;
  }

  root.document.addEventListener('click', function (event) {
    var link = event.target.closest && event.target.closest('a[href]');
    var tap = link && describeTap(link.href, root.location.href);

    if (tap && typeof root.gtag === 'function') {
      tap.params.source_path = root.location.pathname;
      root.gtag('event', tap.name, tap.params);
    }
  }, true);
})(typeof window === 'undefined' ? globalThis : window);
