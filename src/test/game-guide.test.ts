import { describe, expect, it } from 'vitest';
import { getGameGuideKnowledge, getDriverGuideFacts } from '@/lib/game-guide-knowledge';
import { guideQuestionSchema } from '@/lib/game-guide-schema';

const driver = {
  carModel: 'viper', coins: 500,
  upgrades: { engine: 1, turbo: 1, handling: 1, armor: 1 },
  tuning: { gearRatio: 0, suspension: 0, downforce: 0 },
  adventOpenedDays: [], localDate: '2026-12-03',
};

describe('Game guide authoritative facts', () => {
  it('exposes exactly 24 Advent rewards', () => {
    const facts = getGameGuideKnowledge();
    expect(facts.advent.doors).toBe(24);
    expect(facts.advent.rewards.map(door => door.day)).toEqual(Array.from({ length: 24 }, (_, index) => index + 1));
  });
  it('allows only door 3 on December 3', () => {
    const facts = getDriverGuideFacts(driver);
    expect(facts.adventDoors.filter(door => door.status === 'available').map(door => door.day)).toEqual([3]);
    expect(facts.adventDoors.find(door => door.day === 2)?.status).toBe('missed');
    expect(facts.adventDoors.find(door => door.day === 4)?.status).toBe('locked');
  });
  it('does not offer an already opened daily door again', () => {
    const facts = getDriverGuideFacts({ ...driver, adventOpenedDays: [3] });
    expect(facts.adventDoors.find(door => door.day === 3)?.status).toBe('opened');
    expect(facts.adventDoors.filter(door => door.status === 'available')).toEqual([]);
  });
  it('reports the festive tire trail on door 24', () => {
    expect(getGameGuideKnowledge().advent.rewards.find(door => door.day === 24)?.trailId).toBe('festive_holiday');
  });
  it('reports the sleigh chance as 0.01 percent', () => {
    expect(getGameGuideKnowledge().wheel.sleighChancePercent).toBe(0.01);
  });
  it('reports 25 percent lower general earnings', () => {
    expect(getGameGuideKnowledge().economy.earningMultiplier).toBe(0.75);
  });
  it('uses live game prices for the current driver rather than fabricated costs', () => {
    expect(getDriverGuideFacts(driver).upgradeCosts).toEqual([
      { id: 'engine', cost: 320 }, { id: 'turbo', cost: 290 },
      { id: 'handling', cost: 270 }, { id: 'armor', cost: 250 },
    ]);
    expect(getGameGuideKnowledge().cars.find(car => car.id === 'interceptor')?.cost).toBe(1450);
  });
  it('rejects invalid driver data before calling AI', () => {
    expect(guideQuestionSchema.safeParse({ question: 'Help', history: [], driver: { ...driver, upgrades: { ...driver.upgrades, engine: 100 } } }).success).toBe(false);
    expect(guideQuestionSchema.safeParse({ question: '', history: [], driver }).success).toBe(false);
  });
});