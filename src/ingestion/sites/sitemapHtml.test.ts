import { describe, expect, it } from 'vitest';
import { collectSitemapHtml } from './sitemapHtml';
import type { SiteFetch } from './types';
import { parseListings } from '../schema';

// Sitemap plat + 2 pages détail aux titres denses (formats réels La Boite Immo /
// GTI). /vente/1 est une page index → exclue par le pattern.
function fixtureFetch(): SiteFetch {
  const SITEMAP = `<urlset>
    <url><loc>https://ex.fr/vente/1</loc></url>
    <url><loc>https://ex.fr/vente/893-st-aubin/terrain/9-terrain-pret-a-batir</loc></url>
    <url><loc>https://ex.fr/vente/63-bertignat/maison/1975-maison-familiale</loc></url>
  </urlset>`;
  const PAGES: Record<string, string> = {
    'https://ex.fr/vente/893-st-aubin/terrain/9-terrain-pret-a-batir':
      '<html><head><title>Vente terrain Saint-Aubin-les-Forges 0m² 23000€ | IMMO NOVA</title></head><body>Prix 23 000 € · terrain 1563 m2</body></html>',
    'https://ex.fr/vente/63-bertignat/maison/1975-maison-familiale':
      '<html><head><title>Vente maison Bertignat 4 pièces 140m² 140000€ | GTI</title></head><body>Réf VM6436 · 140 000 €</body></html>',
  };
  return {
    async text(url: string) {
      if (url.endsWith('sitemap.xml')) return SITEMAP;
      return PAGES[url] ?? '';
    },
    async json<T>() {
      return [] as unknown as T;
    },
  };
}

describe('collectSitemapHtml', () => {
  it('énumère le sitemap, exclut les index, extrait depuis le titre', async () => {
    const { raws, warnings } = await collectSitemapHtml(
      {
        sitemapUrl: 'https://ex.fr/sitemap.xml',
        detailUrlPattern: '/vente/[^/]+/[^/]+/[^/]+',
      },
      { fetcher: fixtureFetch() }
    );

    expect(warnings).toEqual([]);
    expect(raws).toHaveLength(2);

    const withSource = raws.map(r => ({ ...r, sourceId: 'gti' }));
    const { listings, errors } = parseListings(withSource);
    expect(errors).toEqual([]);

    const maison = listings.find(l => l.propertyType === 'maison')!;
    expect(maison.city).toBe('Bertignat');
    expect(maison.rooms).toBe(4);
    expect(maison.surfaceM2).toBe(140);
    expect(maison.price).toBe(140000);

    const terrain = listings.find(l => l.propertyType === 'terrain')!;
    expect(terrain.city).toBe('Saint-Aubin-les-Forges');
    expect(terrain.price).toBe(23000);
  });

  it('saleOnly exclut les locations (sitemap mêlant vente+location, cas okey)', async () => {
    const SITEMAP = `<urlset>
      <url><loc>https://ex.fr/fiches/_1/maison-lempdes.html</loc></url>
      <url><loc>https://ex.fr/fiches/_2/maison-aurillac.html</loc></url>
    </urlset>`;
    const PAGES: Record<string, string> = {
      'https://ex.fr/fiches/_1/maison-lempdes.html':
        '<title>Maison Lempdes 8 pièces 166 m2</title><body>Prix 318 000 €</body>',
      'https://ex.fr/fiches/_2/maison-aurillac.html':
        '<title>Maison Aurillac 4 pièces 90 m2</title><body>Loyer 950 €/mois charges comprises</body>',
    };
    const fetcher: SiteFetch = {
      async text(url: string) {
        if (url.endsWith('sitemap.xml')) return SITEMAP;
        return PAGES[url] ?? '';
      },
      async json<T>() {
        return [] as unknown as T;
      },
    };
    const { raws } = await collectSitemapHtml(
      {
        sitemapUrl: 'https://ex.fr/sitemap.xml',
        detailUrlPattern: '/fiches/[^/]+/[^/]+\\.html$',
        saleOnly: true,
      },
      { fetcher }
    );
    expect(raws).toHaveLength(1); // la location (Aurillac, /mois) est exclue
    const { listings } = parseListings(
      raws.map(r => ({ ...r, sourceId: 'okey' }))
    );
    expect(listings[0]!.price).toBe(318000);
    expect(listings[0]!.rooms).toBe(8);
  });

  it('écarte un bien vendu resté au plan de site, sans lui inventer de prix', async () => {
    const PAGES: Record<string, string> = {
      'https://ex.fr/vente/639-issoire/maison/1-a-vendre':
        '<title>Vente maison Issoire 4 pièces 90m² 150000€</title><script>{"price":"150000","availability":"https://schema.org/InStock"}</script>',
      // « 120 000 € » n'est pas le prix de ce bien : il est vendu, sans prix.
      'https://ex.fr/vente/639-issoire/maison/2-vendue':
        '<title>Vente maison Issoire 3 pièces 57m² €</title><script>{"price":"","availability":"https://schema.org/SoldOut"}</script><p>Budget moyen 120 000 €</p>',
    };
    const fetcher: SiteFetch = {
      async text(url: string) {
        if (url.endsWith('sitemap.xml'))
          return Object.keys(PAGES)
            .map(u => `<url><loc>${u}</loc></url>`)
            .join('');
        return PAGES[url] ?? '';
      },
      async json<T>() {
        return [] as unknown as T;
      },
    };
    const { raws, warnings, sold } = await collectSitemapHtml(
      {
        sitemapUrl: 'https://ex.fr/sitemap.xml',
        detailUrlPattern: '/vente/[^/]+/[^/]+/[^/]+',
      },
      { fetcher }
    );
    expect(warnings).toEqual([]);
    expect(raws.map(r => r.price)).toEqual([150000]);
    // Signalé sous la même clé que celle des annonces enregistrées.
    expect(sold).toEqual(['2-vendue']);
    expect(raws.map(r => r.id)).toEqual(['1-a-vendre']);
  });
});
