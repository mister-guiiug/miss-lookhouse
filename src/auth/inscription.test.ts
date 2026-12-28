import { describe, expect, it } from 'vitest';
import {
  MESSAGE_INSCRIPTION_SUR_INVITATION,
  MESSAGE_VERSION_PERIMEE,
  REFUS_INVITATION_SERVEUR,
  estClePerimee,
  estRefusSurInvitation,
  messageErreurConnexion,
} from './inscription';

describe('estRefusSurInvitation', () => {
  it('reconnaît le message exact du hook de 0018', () => {
    expect(estRefusSurInvitation({ message: REFUS_INVITATION_SERVEUR })).toBe(
      true
    );
  });

  it('tolère une apostrophe typographique ou une autre casse', () => {
    expect(
      estRefusSurInvitation({ message: 'L’inscription est SUR INVITATION.' })
    ).toBe(true);
  });

  it('ne confond pas les autres erreurs d’authentification', () => {
    for (const message of [
      'Invalid login credentials',
      'Signups not allowed for this instance',
      'Email rate limit exceeded',
      '',
    ])
      expect(estRefusSurInvitation({ message })).toBe(false);
    expect(estRefusSurInvitation(null)).toBe(false);
    expect(estRefusSurInvitation({ message: null })).toBe(false);
  });
});

describe('estClePerimee', () => {
  it('reconnaît les refus de la clé de l’application', () => {
    for (const message of ['Legacy API keys are disabled', 'Invalid API key'])
      expect(messageErreurConnexion({ message })).toBe(MESSAGE_VERSION_PERIMEE);
  });

  it('ne confond pas avec un mauvais mot de passe', () => {
    expect(estClePerimee({ message: 'Invalid login credentials' })).toBe(false);
    expect(estClePerimee(null)).toBe(false);
  });
});

describe('messageErreurConnexion', () => {
  it('traduit le refus en une phrase claire', () => {
    expect(messageErreurConnexion({ message: REFUS_INVITATION_SERVEUR })).toBe(
      MESSAGE_INSCRIPTION_SUR_INVITATION
    );
    expect(MESSAGE_INSCRIPTION_SUR_INVITATION).toMatch(/sur invitation/);
  });

  it('laisse les autres messages tels que Supabase les rend', () => {
    expect(messageErreurConnexion({ message: 'Email not confirmed' })).toBe(
      'Email not confirmed'
    );
  });
});
