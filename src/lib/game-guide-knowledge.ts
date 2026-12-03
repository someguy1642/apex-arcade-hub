import { CAR_MODELS, PAINT_OPTIONS, TIRE_TRAIL_OPTIONS, UPGRADE_META, getUpgradeCost, computeCarStats, CREDIT_EARN_MULTIPLIER, PODIUM_REWARDS } from '@/components/imported-game/game/catalog.js';
import { ADVENT_DOORS, ADVENT_TOTAL_DAYS, getAdventDoorStatus } from '@/components/imported-game/game/adventCalendar.js';
import { SLEIGH_WHEEL_DROP_CHANCE, CHRISTMAS_SLEIGH_TOTAL_COPIES, WHEEL_REWARDS, DEFAULT_CHRISTMAS_TARGET_MS } from '@/components/imported-game/game/christmasRewards.js';

export const GUIDE_SOURCES = ['Garage catalog', 'Upgrade costs & car stats', 'Advent Calendar rewards', 'Holiday Wheel rules'];

export function getGameGuideKnowledge() {
  return {
    game: 'Apex Overdrive',
    cars: CAR_MODELS,
    paints: PAINT_OPTIONS.map(({ id, name, cost }) => ({ id, name, cost })),
    upgrades: Object.entries(UPGRADE_META).map(([id, meta]) => ({
      id, ...meta, startingLevel: 1, maximumLevel: 5,
      nextLevelCosts: [1, 2, 3, 4].map(level => ({ from: level, to: level + 1, credits: getUpgradeCost(id, level) })),
    })),
    tuning: {
      range: [-5, 5],
      gearRatio: 'Positive increases top speed and reduces acceleration; negative does the opposite.',
      suspension: 'Positive increases lateral grip and reduces drift charge rate.',
      downforce: 'Positive improves turn rate at the expense of top speed.',
    },
    advent: {
      doors: ADVENT_TOTAL_DAYS,
      dateRule: 'Uses the player device local date. December 1–24 only: open the door matching today, once. Past unopened doors are missed; future doors locked. No catch-up.',
      location: 'Advent 24 in the main menu top bar, main buttons, or Garage top bar.',
      rewards: ADVENT_DOORS,
      creditNote: 'Advent amounts are awarded exactly as listed, without the general race earning multiplier.',
      finale: 'Door 24 unlocks and equips Holiday Express Tire Trail plus 300 CR. Presents, miniature Christmas trees, ornaments and golden snow follow your tires. Select it again in Garage tire trails.',
    },
    trails: TIRE_TRAIL_OPTIONS,
    economy: { earningMultiplier: CREDIT_EARN_MULTIPLIER, podiumCredits: PODIUM_REWARDS, note: 'Race earnings, pickups, missions and login rewards earn 25% less than their former base amounts, rounded by the game.' },
    wheel: {
      sleighChancePercent: SLEIGH_WHEEL_DROP_CHANCE * 100,
      totalLimitedCopies: CHRISTMAS_SLEIGH_TOTAL_COPIES,
      rewards: WHEEL_REWARDS,
      scheduledRelease: new Date(DEFAULT_CHRISTMAS_TARGET_MS).toISOString(),
      restriction: 'Limited-edition claims remain closed pending import of historical event claims. Countdown release does not guarantee claim availability; never promise a sleigh or a remaining supply.',
      sleigh: 'Crimson Noel Sleigh is wheel-only, not a free purchasable chassis. Quad turbo rocket lights and exhaust activate on Nitro or speed boost.',
    },
  };
}

export function getDriverGuideFacts(driver: GuideDriver) {
  const [year, month, day] = driver.localDate.split('-').map(Number);
  const date = new Date(year ?? 2026, (month ?? 1) - 1, day ?? 1, 12);
  return {
    ...driver,
    carName: CAR_MODELS.find(car => car.id === driver.carModel)?.name ?? 'Viper GT',
    carStats: computeCarStats(driver.carModel, driver.upgrades, driver.tuning),
    upgradeCosts: Object.keys(UPGRADE_META).map(key => ({ id: key, cost: getUpgradeCost(key, driver.upgrades[key as keyof GuideDriver['upgrades']]) })),
    adventDoors: ADVENT_DOORS.map(door => ({ day: door.day, status: getAdventDoorStatus(door.day, driver.adventOpenedDays, date) })),
  };
}

export interface GuideDriver {
  carModel: string;
  coins: number;
  upgrades: { engine: number; turbo: number; handling: number; armor: number };
  tuning: { gearRatio: number; suspension: number; downforce: number };
  adventOpenedDays: number[];
  localDate: string;
}