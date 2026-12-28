/**
 * PASSER VRAIMENT À LA DERNIÈRE VERSION, puis recharger la page.
 *
 * Recharger ne suffit pas : le service worker est en `prompt`
 * (vite.config.ts), donc la nouvelle version, une fois téléchargée, ATTEND
 * qu'on la laisse prendre la main. Un simple `location.reload()` ressert
 * l'ancienne depuis le cache, autant de fois qu'on insiste. On cherche donc la
 * nouvelle version, on attend la fin de son installation, on l'active, puis on
 * recharge.
 *
 * POURQUOI PAS `applyUpdate` DU SOCLE. Sans version en attente, il désinscrit
 * le service worker et vide son cache. Or l'abonnement aux notifications push
 * appartient à cette inscription : l'utilisateur ne recevrait plus rien, sans
 * que l'app le lui dise. Ici, rien n'est jamais désinscrit.
 *
 * `getRegistration()` AU SINGULIER : toutes les apps de la famille partagent
 * une origine, et `getRegistrations()` rendrait aussi leurs workers. Sans
 * argument, on obtient celui qui couvre CETTE page, et lui seul.
 */

/** Au-delà, on recharge quand même : un bouton mort est pire. */
const DELAI_MAX_MS = 8000;

/** Attend la fin d'une installation en cours (réussie ou non). */
function finDInstallation(worker: ServiceWorker): Promise<void> {
  return new Promise(resolve => {
    const verifier = () => {
      if (worker.state === 'installing') return;
      worker.removeEventListener('statechange', verifier);
      resolve();
    };
    worker.addEventListener('statechange', verifier);
    verifier();
  });
}

async function activerLaDerniereVersion(): Promise<void> {
  const sw = navigator.serviceWorker;
  const registration = await sw.getRegistration();
  if (!registration) return;
  // Hors ligne, `update()` rejette : une version déjà en attente reste bonne.
  await registration.update().catch(() => undefined);
  if (registration.installing) await finDInstallation(registration.installing);
  const { waiting } = registration;
  if (!waiting) return;
  await new Promise<void>(resolve => {
    // Écouter AVANT de poster : l'activation peut être immédiate.
    sw.addEventListener('controllerchange', () => resolve(), { once: true });
    waiting.postMessage({ type: 'SKIP_WAITING' });
  });
}

export async function mettreAJour(
  recharger: () => void = () => window.location.reload()
): Promise<void> {
  if ('serviceWorker' in navigator) {
    let minuterie: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([
      activerLaDerniereVersion().catch(() => undefined),
      new Promise<void>(resolve => {
        minuterie = setTimeout(resolve, DELAI_MAX_MS);
      }),
    ]);
    clearTimeout(minuterie);
  }
  recharger();
}
