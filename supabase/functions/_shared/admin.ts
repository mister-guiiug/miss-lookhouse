// Client Supabase à privilèges SERVEUR (rôle service_role) pour les jobs planifiés.
// ⚠️ Sa clé contourne la RLS : elle ne doit JAMAIS être exposée au
// client. Disponible uniquement comme secret d'Edge Function.
import {
  createClient,
  type SupabaseClient,
  type User,
} from 'https://esm.sh/@supabase/supabase-js@2';
import { timingSafeEqual } from './net.ts';

/**
 * La clé secrète du projet (`sb_secret_…`), injectée par la plateforme en JSON
 * `{ nom: clé }`. À défaut, l'ancienne clé service_role : la pile locale peut
 * n'avoir qu'elle. Le nom ne compte pas, pour qu'une clé se remplace au tableau
 * de bord sans toucher au code.
 */
function serverKey(): string | undefined {
  try {
    const keys: unknown = JSON.parse(
      Deno.env.get('SUPABASE_SECRET_KEYS') ?? ''
    );
    const [key] = Object.values(keys as Record<string, unknown>);
    if (typeof key === 'string' && key) return key;
  } catch {
    // Absente ou illisible : l'ancienne clé prend le relais.
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
}

export function adminClient(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL');
  const key = serverKey();
  if (!url || !key)
    throw new Error('SUPABASE_URL ou clé secrète du projet manquante.');
  return createClient(url, key, { auth: { persistSession: false } });
}

/**
 * Le compte qui appelle, ou `null`. À demander par TOUTE fonction appelée depuis
 * l'application : `verify_jwt` valide aussi la clé publique du site, qui est un
 * JWT signé mais ne désigne personne.
 */
export async function requireUser(req: Request): Promise<User | null> {
  const token = (req.headers.get('Authorization') ?? '').replace(
    /^Bearer\s+/i,
    ''
  );
  if (!token) return null;
  const { data, error } = await adminClient().auth.getUser(token);
  return error ? null : data.user;
}

/**
 * Vérifie le jeton d'appel (en-tête Authorization: Bearer <token>) contre le
 * secret `INGEST_TOKEN`. Empêche tout déclenchement non autorisé de la fonction.
 */
export function checkCronToken(req: Request): boolean {
  const expected = Deno.env.get('INGEST_TOKEN');
  if (!expected) return false;
  const got = (req.headers.get('Authorization') ?? '').replace(
    /^Bearer\s+/i,
    ''
  );
  return timingSafeEqual(got, expected);
}
