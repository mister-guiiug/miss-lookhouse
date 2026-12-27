// @generated par scripts/build-edge-core.mjs — NE PAS ÉDITER.
// Source : src/ingestion/connectorSecret.ts · Régénérer : npm run build:edge-core

/**
 * Le secret d'un connecteur d'API : lequel, et vers quel hôte.
 *
 * Un connecteur est écrit par un COMPTE, alors que les secrets d'Edge Function
 * appartiennent à l'exploitant. Le nom seul ne suffit donc pas à ouvrir un
 * secret. Deux conditions, posées par l'exploitant et par lui seul :
 *
 *   1. le nom commence par `CONNECTOR_` : les secrets de la plateforme et ceux
 *      des autres fonctions restent hors de portée ;
 *   2. `<NOM>_HOST` déclare l'hôte auquel le secret est destiné, et c'est celui
 *      de l'URL appelée.
 *
 * PUR et testé ici ; exécuté par les Edge Functions depuis la copie générée
 * (`npm run build:edge-core`).
 */
const SECRET_NAME = /^CONNECTOR_[A-Z0-9_]+$/;

/** Un seul message pour tous les refus : il ne dit pas quel secret existe. */
export const CONNECTOR_SECRET_REFUSED =
  'Secret de connecteur refusé : nom en CONNECTOR_…, défini avec son hôte (…_HOST) égal à celui de l’URL.';

export interface ConnectorAuth {
  secretRef?: unknown;
  authHeader?: unknown;
  authScheme?: unknown;
}

/**
 * L'en-tête d'authentification à joindre, ou `{}` sans secret demandé.
 * Lève si le secret demandé n'est pas destiné à cet hôte.
 */
export function connectorAuthHeaders(
  url: URL,
  auth: ConnectorAuth,
  readEnv: (name: string) => string | undefined
): Record<string, string> {
  const { secretRef, authHeader, authScheme } = auth;
  if (secretRef == null || secretRef === '') return {};
  if (typeof secretRef !== 'string' || !SECRET_NAME.test(secretRef)) {
    throw new Error(CONNECTOR_SECRET_REFUSED);
  }
  const secret = readEnv(secretRef);
  const host = readEnv(`${secretRef}_HOST`)?.trim().toLowerCase();
  // `host` et non `hostname` : un port explicite fait partie de la destination.
  if (!secret || !host || host !== url.host) {
    throw new Error(CONNECTOR_SECRET_REFUSED);
  }
  const name = typeof authHeader === 'string' ? authHeader : 'Authorization';
  const scheme = typeof authScheme === 'string' ? authScheme : 'Bearer';
  return { [name]: scheme ? `${scheme} ${secret}` : secret };
}
