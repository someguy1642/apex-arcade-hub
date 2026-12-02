import { describe, expect, it } from 'vitest';
import { isKingAdmin, createFreshDefaultProfile } from '@/components/imported-game/game/storage.js';
import { isChristmasEarlyAccess } from '@/components/imported-game/game/christmasEvent.js';
import { getEnvMultiplayerUrl } from '@/components/imported-game/game/multiplayerConfig.js';

describe('Imported game access boundaries', () => {
  it('does not grant admin powers for the legacy bypass callsign', () => {
    expect(isKingAdmin('king347', null)).toBe(false);
  });
  it('does not grant early event access from an unverified claimed email', () => {
    expect(isChristmasEarlyAccess('lukas.raganitsch@icloud.com', 'king347', true)).toBe(false);
  });
  it('preserves the original new-driver starting balance', () => {
    expect(createFreshDefaultProfile('TEST-01').coins).toBe(500);
  });
  it('retains the existing multiplayer server by default', () => {
    expect(getEnvMultiplayerUrl()).toBe('https://test-apex-game-2.onrender.com');
  });
});