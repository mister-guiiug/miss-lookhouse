/**
 * LA SORTIE D'UNE VERSION QUI PORTE L'ANCIENNE CLÉ (public/push-sw.js).
 *
 * Le fichier est servi tel quel, hors du bundle : on le lit et on l'exécute
 * avec un `self` et un `caches` de test.
 */
import { expect, it, vi } from 'vitest';
import SOURCE from '../../public/push-sw.js?raw';

const PORTEE = 'https://exemple.test/miss-lookhouse/';
const NOM = `workbox-precache-v2-${PORTEE}`;

async function installer(fichiers: Record<string, string>, nom = NOM) {
  const ecouteurs: Record<string, (e: unknown) => void> = {};
  const page = { url: PORTEE, navigate: vi.fn(async () => null) };
  const self = {
    registration: { scope: PORTEE },
    skipWaiting: vi.fn(async () => undefined),
    clients: { matchAll: async () => [page] },
    addEventListener: (type: string, f: (e: unknown) => void) => {
      ecouteurs[type] = f;
    },
  };
  const caches = {
    has: async (n: string) => n === nom,
    open: async () => ({
      keys: async () => Object.keys(fichiers).map(f => ({ url: PORTEE + f })),
      match: async (r: { url: string }) => ({
        text: async () => fichiers[r.url.slice(PORTEE.length)],
      }),
    }),
  };
  new Function('self', 'caches', SOURCE)(self, caches);
  let attente: Promise<unknown> = Promise.resolve();
  ecouteurs.install?.({ waitUntil: (p: Promise<unknown>) => (attente = p) });
  await attente;
  ecouteurs.activate?.({});
  await new Promise(resolve => setTimeout(resolve, 0));
  return { skipWaiting: self.skipWaiting, navigate: page.navigate };
}

it('ancienne clé en cache : prend la main et recharge l’onglet', async () => {
  const r = await installer({ 'assets/supabase-a.js': 'k="eyJhbGciOiJI.x.y"' });
  expect(r.skipWaiting).toHaveBeenCalledOnce();
  expect(r.navigate).toHaveBeenCalledWith(PORTEE);
});

it('nouvelle clé en cache : attend l’accord de l’utilisateur', async () => {
  const r = await installer({
    'assets/supabase-a.js': 'k="sb_publishable_x"',
  });
  expect(r.skipWaiting).not.toHaveBeenCalled();
  expect(r.navigate).not.toHaveBeenCalled();
});

it('première visite, ou cache d’une app voisine : ne fait rien', async () => {
  const r = await installer(
    { 'assets/a.js': 'eyJhbGciOi' },
    'workbox-precache-v2-https://exemple.test/voisine/'
  );
  expect(r.skipWaiting).not.toHaveBeenCalled();
});
