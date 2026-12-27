import { describe, expect, it } from 'vitest';
import {
  CONNECTOR_SECRET_REFUSED,
  connectorAuthHeaders,
} from './connectorSecret';

const ENV: Record<string, string> = {
  SUPABASE_SERVICE_ROLE_KEY: 'plateforme',
  SUPABASE_SERVICE_ROLE_KEY_HOST: 'api.agence.fr',
  INGEST_TOKEN: 'collecte',
  CONNECTOR_AGENCE: 'jeton',
  CONNECTOR_AGENCE_HOST: 'api.agence.fr',
  CONNECTOR_SANS_HOTE: 'jeton',
  CONNECTOR_SANS_VALEUR_HOST: 'api.agence.fr',
};
const headers = (
  secretRef: unknown,
  url = 'https://api.agence.fr/v1/annonces',
  rest: object = {}
) =>
  connectorAuthHeaders(new URL(url), { secretRef, ...rest }, name => ENV[name]);

describe('connectorAuthHeaders', () => {
  it('ne joint rien quand aucun secret n’est demandé', () => {
    for (const none of [undefined, null, '']) expect(headers(none)).toEqual({});
  });

  it('joint le secret destiné à l’hôte appelé', () => {
    expect(headers('CONNECTOR_AGENCE')).toEqual({
      Authorization: 'Bearer jeton',
    });
    expect(
      headers('CONNECTOR_AGENCE', undefined, {
        authHeader: 'X-Api-Key',
        authScheme: '',
      })
    ).toEqual({ 'X-Api-Key': 'jeton' });
  });

  it.each([
    'SUPABASE_SERVICE_ROLE_KEY',
    'INGEST_TOKEN',
    'connector_agence',
    'XCONNECTOR_AGENCE',
    'CONNECTOR_AGENCE\nINGEST_TOKEN',
    'CONNECTOR_AGENCE_HOST',
    'CONNECTOR_SANS_HOTE',
    'CONNECTOR_SANS_VALEUR',
    'CONNECTOR_INCONNU',
    42,
  ])('refuse %j, avec le même message', ref => {
    expect(() => headers(ref)).toThrow(CONNECTOR_SECRET_REFUSED);
  });

  it.each([
    'https://ailleurs.example/',
    'https://api.agence.fr.ailleurs.example/',
    'https://sous.api.agence.fr/',
    'https://api.agence.fr:8443/',
    'https://api.agence.fr@ailleurs.example/',
  ])('refuse un autre hôte : %s', url => {
    expect(() => headers('CONNECTOR_AGENCE', url)).toThrow(
      CONNECTOR_SECRET_REFUSED
    );
  });
});
