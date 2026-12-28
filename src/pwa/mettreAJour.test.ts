import { afterEach, describe, expect, it, vi } from 'vitest';
import { mettreAJour } from './mettreAJour';

/** Un service worker de test, avec son état et ses messages reçus. */
class FauxWorker extends EventTarget {
  messages: unknown[] = [];
  state: string;
  surMessage: () => void;
  constructor(state: string, surMessage: () => void = () => undefined) {
    super();
    this.state = state;
    this.surMessage = surMessage;
  }
  postMessage(m: unknown) {
    this.messages.push(m);
    this.surMessage();
  }
}

function poser(registration: unknown): EventTarget {
  const sw = Object.assign(new EventTarget(), {
    getRegistration: async () => registration,
  });
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: sw,
  });
  return sw;
}

afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(navigator, 'serviceWorker');
});

describe('mettreAJour', () => {
  it('active la version en attente AVANT de recharger', async () => {
    const etapes: string[] = [];
    const reg = {
      installing: null,
      waiting: null as FauxWorker | null,
      update: async () => undefined,
      unregister: vi.fn(),
    };
    const sw = poser(reg);
    reg.waiting = new FauxWorker('installed', () => {
      etapes.push('activation');
      sw.dispatchEvent(new Event('controllerchange'));
    });
    await mettreAJour(() => etapes.push('rechargement'));
    expect(reg.waiting.messages).toEqual([{ type: 'SKIP_WAITING' }]);
    expect(etapes).toEqual(['activation', 'rechargement']);
    expect(reg.unregister).not.toHaveBeenCalled();
  });

  it('attend la fin de l’installation que la recherche vient de lancer', async () => {
    const reg = {
      installing: null as FauxWorker | null,
      waiting: null as FauxWorker | null,
      update: async () => undefined,
    };
    const sw = poser(reg);
    const neuf = new FauxWorker('installing', () =>
      sw.dispatchEvent(new Event('controllerchange'))
    );
    reg.update = async () => {
      reg.installing = neuf;
      setTimeout(() => {
        neuf.state = 'installed';
        reg.installing = null;
        reg.waiting = neuf;
        neuf.dispatchEvent(new Event('statechange'));
      }, 10);
      return undefined;
    };
    const recharger = vi.fn();
    await mettreAJour(recharger);
    expect(neuf.messages).toEqual([{ type: 'SKIP_WAITING' }]);
    expect(recharger).toHaveBeenCalledOnce();
  });

  it('sans nouvelle version, recharge sans rien désinscrire (push)', async () => {
    const reg = {
      installing: null,
      waiting: null,
      update: () => Promise.reject(new Error('hors ligne')),
      unregister: vi.fn(),
    };
    poser(reg);
    const recharger = vi.fn();
    await mettreAJour(recharger);
    expect(recharger).toHaveBeenCalledOnce();
    expect(reg.unregister).not.toHaveBeenCalled();
  });

  it('recharge même si l’activation ne répond jamais', async () => {
    vi.useFakeTimers();
    poser({
      installing: null,
      waiting: new FauxWorker('installed'),
      update: async () => undefined,
    });
    const recharger = vi.fn();
    const fin = mettreAJour(recharger);
    await vi.advanceTimersByTimeAsync(8000);
    await fin;
    expect(recharger).toHaveBeenCalledOnce();
  });
});
