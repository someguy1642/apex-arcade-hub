export const ADVENT_TOTAL_DAYS = 24;
export const FESTIVE_TIRE_TRAIL_ID = 'festive_holiday';

export const ADVENT_DOORS = [
    { day: 1, title: 'First Frost Kickoff', type: 'coins', amount: 80, icon: 'snowflake', blurb: 'Warm up the tires with a crisp December bonus.' },
    { day: 2, title: 'Peppermint Gloss', type: 'paint', paintHex: '#e11d48', paintName: 'Peppermint Gloss', duplicateCoins: 65, icon: 'paint', blurb: 'Candy-red holiday lacquer for your chassis.' },
    { day: 3, title: 'Cocoa Pit Stipend', type: 'coins', amount: 95, icon: 'coins', blurb: 'Hot cocoa fuel for your next circuit run.' },
    { day: 4, title: 'Tinsel Underglow', type: 'underglow', glowHex: '#22c55e', glowName: 'Evergreen Glow', duplicateCoins: 60, icon: 'sparkles', blurb: 'Emerald festive underglow strip.' },
    { day: 5, title: 'Reindeer Sprint Purse', type: 'coins', amount: 110, icon: 'coins', blurb: 'Extra credits tucked inside a velvet stocking.' },
    { day: 6, title: 'St. Nicholas Gift', type: 'coins', amount: 150, icon: 'gift', blurb: 'Special Dec 6 holiday boot surprise!' },
    { day: 7, title: 'Frosted Pine Coat', type: 'paint', paintHex: '#047857', paintName: 'Frosted Pine', duplicateCoins: 70, icon: 'paint', blurb: 'Deep alpine evergreen metallic finish.' },
    { day: 8, title: 'Snowdrift Bonus', type: 'coins', amount: 100, icon: 'snowflake', blurb: 'Sideways through the winter chicane.' },
    { day: 9, title: 'Bronze Sleigh Rims', type: 'rim', rimId: 'bronze', rimName: 'Forged Bronze Rims', duplicateCoins: 65, icon: 'star', blurb: 'Warm holiday bronze wheel finish.' },
    { day: 10, title: 'Sleigh Bell Bounty', type: 'coins', amount: 120, icon: 'bell', blurb: 'Jingle all the way to the podium.' },
    { day: 11, title: 'Polar Glacier Paint', type: 'paint', paintHex: '#38bdf8', paintName: 'Polar Glacier', duplicateCoins: 70, icon: 'paint', blurb: 'Icy northern-lights sky blue finish.' },
    { day: 12, title: 'Mid-Advent Jackpot', type: 'coins', amount: 180, icon: 'gift', blurb: 'Halfway to Christmas Eve!' },
    { day: 13, title: 'Gingerbread Gold', type: 'paint', paintHex: '#d97706', paintName: 'Gingerbread Gold', duplicateCoins: 75, icon: 'paint', blurb: 'Spiced amber-gold festive coat.' },
    { day: 14, title: 'Frostbite Stipend', type: 'coins', amount: 125, icon: 'snowflake', blurb: 'Keep the winter momentum rolling.' },
    { day: 15, title: 'Aurora Underglow', type: 'underglow', glowHex: '#fbbf24', glowName: 'Starlight Gold Glow', duplicateCoins: 65, icon: 'sparkles', blurb: 'Warm golden holiday underbody glow.' },
    { day: 16, title: 'Chimney Sweep Cash', type: 'coins', amount: 135, icon: 'coins', blurb: 'A soot-free stack of holiday credits.' },
    { day: 17, title: 'Sugarplum Violet', type: 'paint', paintHex: '#7c3aed', paintName: 'Sugarplum Violet', duplicateCoins: 75, icon: 'paint', blurb: 'Royal winter twilight paint coat.' },
    { day: 18, title: 'North Pole Stipend', type: 'coins', amount: 150, icon: 'bell', blurb: 'Direct from the workshop pit crew.' },
    { day: 19, title: 'Neon Ice Rims', type: 'rim', rimId: 'neon', rimName: 'Neon Cyan Edge Rims', duplicateCoins: 70, icon: 'star', blurb: 'Frosted cyan rim highlights.' },
    { day: 20, title: 'Solstice Countdown', type: 'coins', amount: 175, icon: 'snowflake', blurb: 'Four sleeps left until the grand trail!' },
    { day: 21, title: 'Holly Berry Crimson', type: 'paint', paintHex: '#be123c', paintName: 'Holly Berry', duplicateCoins: 80, icon: 'paint', blurb: 'Rich festive berry clearcoat.' },
    { day: 22, title: 'Workshop Bonus', type: 'coins', amount: 200, icon: 'gift', blurb: 'Elves tuned your credit vault.' },
    { day: 23, title: 'Christmas Eve Eve', type: 'coins', amount: 240, icon: 'bell', blurb: 'Tomorrow unlocks the ultimate festive tire trail!' },
    {
        day: 24,
        title: 'Holiday Express Tire Trail',
        type: 'tire_trail',
        trailId: FESTIVE_TIRE_TRAIL_ID,
        bonusCoins: 300,
        icon: 'tree',
        blurb: 'Grand Finale! Leave a festive trail of wrapped presents, mini Christmas trees, ornaments & golden snow behind your tires!',
    },
];

export function getDecemberDayInfo(now = new Date()) {
    const month = now.getMonth() + 1; // 1..12
    const dayOfMonth = now.getDate(); // 1..31
    const isDecember = month === 12;
    const activeDoorDay = isDecember && dayOfMonth >= 1 && dayOfMonth <= ADVENT_TOTAL_DAYS ? dayOfMonth : null;
    return {
        month,
        dayOfMonth,
        isDecember,
        activeDoorDay,
    };
}

/**
 * Each day of December unlocks the single door matching that day (e.g., Dec 2 -> Door 2, Dec 3 -> Door 3).
 */
export function getAdventDoorStatus(doorDay, openedDays = [], now = new Date()) {
    if (Array.isArray(openedDays) && openedDays.includes(doorDay)) {
        return 'opened';
    }
    const { isDecember, dayOfMonth } = getDecemberDayInfo(now);
    if (!isDecember) {
        return 'locked';
    }
    if (doorDay === dayOfMonth) {
        return 'available';
    }
    if (doorDay < dayOfMonth) {
        return 'missed';
    }
    return 'locked';
}

export function canOpenAdventDoor(doorDay, openedDays = [], now = new Date()) {
    return getAdventDoorStatus(doorDay, openedDays, now) === 'available';
}

export function getAdventDoorReward(doorDay) {
    return ADVENT_DOORS.find((d) => d.day === doorDay) ?? null;
}