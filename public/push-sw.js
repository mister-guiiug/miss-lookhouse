/* global self, caches */
// Handler Web Push — importé par le service worker Workbox (importScripts).
// Affiche la notification reçue et ouvre/focalise l'app au clic. Sans dépendance.

self.addEventListener('push', event => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (_e) {
    data = {
      title: 'Miss LookHouse',
      body: event.data ? event.data.text() : '',
    };
  }
  const title = data.title || 'Miss LookHouse';
  const options = {
    body: data.body || '',
    icon: 'favicon.svg',
    badge: 'favicon.svg',
    tag: data.tag || undefined,
    data: { url: data.url || './' },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(list => {
        for (const client of list) {
          if ('focus' in client) return client.focus();
        }
        return self.clients.openWindow(url);
      })
  );
});

// ── Sortir d'une version que le serveur refuse ─────────────────────────────
// Le 28/12/2026, les anciennes clés publiques de Supabase ont été désactivées.
// Une version de l'app restée en cache porte encore l'ancienne : elle ne peut
// plus ni se connecter ni synchroniser, et le correctif livré dans l'app ne
// l'atteint pas, puisque c'est elle qui s'affiche. Seul ce fichier l'atteint :
// le navigateur le télécharge à l'ouverture.
//
// D'ordinaire, une nouvelle version attend l'accord de l'utilisateur
// (`registerType: 'prompt'`). Ici, et seulement si l'ancienne clé est dans le
// cache, elle prend la main tout de suite et recharge les onglets ouverts.
// Les données de l'appareil (localStorage) ne sont pas touchées.
//
// L'ancienne clé est un jeton JWT ; la nouvelle commence par `sb_publishable_`.
const DEBUT_ANCIENNE_CLE = 'eyJhbGciOi';
let sortieDAnciennesCles = false;

async function ancienneCleEnCache() {
  // L'origine est partagée par toute la famille : ne lire que notre cache.
  const nom = `workbox-precache-v2-${self.registration.scope}`;
  if (!(await caches.has(nom))) return false;
  const cache = await caches.open(nom);
  for (const requete of await cache.keys()) {
    if (!new URL(requete.url).pathname.endsWith('.js')) continue;
    const reponse = await cache.match(requete);
    if (reponse && (await reponse.text()).includes(DEBUT_ANCIENNE_CLE))
      return true;
  }
  return false;
}

self.addEventListener('install', event => {
  event.waitUntil(
    ancienneCleEnCache()
      .then(presente => {
        sortieDAnciennesCles = presente;
        return presente ? self.skipWaiting() : undefined;
      })
      // Au pire, on retombe sur le bandeau de mise à jour habituel.
      .catch(() => undefined)
  );
});

self.addEventListener('activate', () => {
  if (!sortieDAnciennesCles) return;
  // PAS de `waitUntil` : une navigation attend la fin de l'activation, et
  // l'activation attendrait la navigation.
  self.clients
    .matchAll({ type: 'window' })
    .then(pages =>
      Promise.all(pages.map(page => page.navigate(page.url).catch(() => null)))
    )
    .catch(() => undefined);
});
