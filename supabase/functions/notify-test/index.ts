// ╔══════════════════════════════════════════════════════════════════════╗
// ║ Edge Function `notify-test` — envoie une notification de TEST à soi.    ║
// ║ Appelée par l'utilisateur (JWT, verify_jwt ACTIVÉ) depuis les réglages : ║
// ║ crée une notification pour SON propre compte puis déclenche son dispatch ║
// ║ immédiat via `notify` (webhook + web push + e-mail), pour valider la     ║
// ║ chaîne de bout en bout et rendre visible le statut de livraison.         ║
// ║ N'envoie qu'à soi.                                                       ║
// ╚══════════════════════════════════════════════════════════════════════╝
import { cors, json } from '../_shared/cors.ts';
import { adminClient, requireUser } from '../_shared/admin.ts';
import { fetchWithTimeout } from '../_shared/net.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST attendu' }, 405);

  const url = Deno.env.get('SUPABASE_URL');
  const ingestToken = Deno.env.get('INGEST_TOKEN');
  if (!url || !ingestToken)
    return json({ error: 'Configuration serveur incomplète.' }, 500);

  const user = await requireUser(req);
  if (!user) return json({ error: 'Non autorisé.' }, 401);

  // Crée la notification de test (service_role) pour SON compte uniquement.
  const supabase = adminClient();
  const { data: inserted, error: insErr } = await supabase
    .from('notifications')
    .insert({
      user_id: user.id,
      type: 'important_change',
      title: '🔔 Notification de test',
      body: 'Si vous recevez ceci, vos notifications fonctionnent.',
    })
    .select('id')
    .single();
  if (insErr || !inserted)
    return json(
      { error: `Création échouée : ${insErr?.message ?? 'inconnue'}.` },
      500
    );

  // Déclenche le dispatch immédiat de CETTE notification via `notify`
  // (gated par INGEST_TOKEN ; notify écrit dispatched_at + delivery).
  let dispatch: unknown;
  try {
    const res = await fetchWithTimeout(
      `${url}/functions/v1/notify`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          Authorization: `Bearer ${ingestToken}`,
        },
        body: JSON.stringify({ notificationId: inserted.id }),
      },
      12000
    );
    dispatch = await res.json().catch(() => null);
  } catch (e) {
    return json({
      ok: false,
      notificationId: inserted.id,
      error: `Dispatch échoué : ${e instanceof Error ? e.message : 'réseau'}.`,
    });
  }

  return json({ ok: true, notificationId: inserted.id, dispatch });
});
