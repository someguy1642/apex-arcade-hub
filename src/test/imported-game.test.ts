import { describe, expect, it } from 'vitest';
import { isKingAdmin, createFreshDefaultProfile, purchaseOrSelectPaint } from '@/components/imported-game/game/storage.js';
import {
  isChristmasEarlyAccess,
  SLEIGH_WHEEL_DROP_CHANCE,
  WHEEL_REWARDS,
  pickChristmasWheelSegment,
} from '@/components/imported-game/game/christmasEvent.js';
import {
  ADVENT_DOORS,
  FESTIVE_TIRE_TRAIL_ID,
  canOpenAdventDoor,
  getAdventDoorStatus,
} from '@/components/imported-game/game/adventCalendar.js';
import {
  CAR_MODELS,
  CREDIT_EARN_MULTIPLIER,
  PAINT_OPTIONS,
  PODIUM_REWARDS,
  applyCreditEarnRate,
  getUpgradeCost,
} from '@/components/imported-game/game/catalog.js';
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

describe('Christmas Advent Calendar rules', () => {
  it('has 24 doors with the festive driving tire trail on day 24', () => {
    expect(ADVENT_DOORS).toHaveLength(24);
    const day24 = ADVENT_DOORS.find((d) => d.day === 24);
    expect(day24?.type).toBe('tire_trail');
    expect(day24?.trailId).toBe(FESTIVE_TIRE_TRAIL_ID);
  });
  it('only opens the single door matching the current day of December', () => {
    const dec2 = new Date(2026, 11, 2, 12, 0, 0);
    expect(canOpenAdventDoor(2, [], dec2)).toBe(true);
    expect(canOpenAdventDoor(1, [], dec2)).toBe(false);
    expect(canOpenAdventDoor(3, [], dec2)).toBe(false);
    expect(getAdventDoorStatus(1, [], dec2)).toBe('missed');
    expect(getAdventDoorStatus(3, [], dec2)).toBe('locked');
    expect(getAdventDoorStatus(2, [2], dec2)).toBe('opened');
  });
});

describe('Christmas Wheel rarity and economy rebalance', () => {
  it('sets Santa Sleigh wheel drop chance to 0.01%', () => {
    expect(SLEIGH_WHEEL_DROP_CHANCE).toBe(0.0001);
    expect(pickChristmasWheelSegment(0.00005, 10)).toBe(0);
    expect(pickChristmasWheelSegment(0.00015, 10)).not.toBe(0);
  });
  it('lowers wheel spin and duplicate credit rewards', () => {
    expect(WHEEL_REWARDS.jackpotCoins).toBeLessThan(750);
    expect(WHEEL_REWARDS.sleighDuplicateCoins).toBeLessThan(1000);
    expect(WHEEL_REWARDS.paintDuplicateCoins).toBeGreaterThan(0);
  });
  it('reduces earned credits by 25%', () => {
    expect(CREDIT_EARN_MULTIPLIER).toBe(0.75);
    expect(applyCreditEarnRate(100)).toBe(75);
    expect(PODIUM_REWARDS[0]).toBe(375);
  });
  it('makes upgrades, chassis, and paints more expensive', () => {
    expect(getUpgradeCost('engine', 1)).toBeGreaterThan(180);
    const interceptor = CAR_MODELS.find((c) => c.id === 'interceptor');
    expect(interceptor?.cost).toBeGreaterThan(850);
    const cyan = PAINT_OPTIONS.find((p) => p.id === 'cyan');
    expect(cyan?.cost).toBeGreaterThan(0);
    const starter = createFreshDefaultProfile('RACER');
    const bought = purchaseOrSelectPaint(starter, cyan!.hex);
    expect(bought?.coins).toBe(starter.coins - cyan!.cost);
    expect(bought?.paintColor).toBe(cyan!.hex);
  });
});