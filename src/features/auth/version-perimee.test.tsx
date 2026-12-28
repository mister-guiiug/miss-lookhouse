/**
 * UNE VERSION PÉRIMÉE DE L'APP, À L'ÉCRAN DE CONNEXION : l'utilisateur lit ce
 * qui se passe et a le bouton qui en sort, au lieu de « Legacy API keys are
 * disabled ».
 */
import { afterEach, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

const doubles = vi.hoisted(() => ({
  signInWithOtp: vi.fn(),
  mettreAJour: vi.fn(),
}));

vi.mock('@mister-guiiug/dev-pwa-config/react/auth-provider', () => ({
  useAuthContext: () => ({
    signIn: vi.fn(),
    signUp: vi.fn(),
    signInWithOtp: doubles.signInWithOtp,
  }),
}));
vi.mock('../../pwa/mettreAJour', () => ({ mettreAJour: doubles.mettreAJour }));

const { LoginScreen } = await import('./LoginScreen');

afterEach(cleanup);

async function demanderUnLien(message: string) {
  doubles.signInWithOtp.mockResolvedValue({
    ok: false,
    error: { code: null, message },
  });
  render(<LoginScreen />);
  fireEvent.change(screen.getByLabelText('E-mail'), {
    target: { value: 'personne@exemple.fr' },
  });
  await act(async () => {
    fireEvent.click(
      screen.getByRole('button', { name: 'Recevoir un lien de connexion' })
    );
  });
}

it('clé refusée : une phrase claire et le bouton de mise à jour', async () => {
  await demanderUnLien('Legacy API keys are disabled');
  expect(screen.getByRole('alert')).toHaveTextContent('trop ancienne');
  fireEvent.click(
    screen.getByRole('button', { name: 'Mettre à jour l’application' })
  );
  expect(doubles.mettreAJour).toHaveBeenCalledOnce();
});

it('autre erreur : pas de bouton de mise à jour', async () => {
  await demanderUnLien('Email rate limit exceeded');
  expect(screen.getByRole('alert')).toHaveTextContent('rate limit');
  expect(screen.queryByRole('button', { name: /Mettre à jour/ })).toBeNull();
});
