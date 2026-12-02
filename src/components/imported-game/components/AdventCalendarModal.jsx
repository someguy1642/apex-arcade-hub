import React, { useMemo, useState } from 'react';
import { X, Gift, Lock, Check, Sparkles, Snowflake, Bell, Star, TreePine, Coins, Paintbrush } from 'lucide-react';
import {
    ADVENT_DOORS,
    FESTIVE_TIRE_TRAIL_ID,
    canOpenAdventDoor,
    getAdventDoorStatus,
    getDecemberDayInfo,
} from '../game/adventCalendar';
import { isPaintUnlocked, unlockCasePaint } from '../game/storage';
import { soundFX } from '../game/audio';

function DoorIcon({ kind, className }) {
    if (kind === 'tree') return <TreePine className={className} />;
    if (kind === 'paint') return <Paintbrush className={className} />;
    if (kind === 'bell') return <Bell className={className} />;
    if (kind === 'star') return <Star className={className} />;
    if (kind === 'snowflake') return <Snowflake className={className} />;
    if (kind === 'sparkles') return <Sparkles className={className} />;
    if (kind === 'coins') return <Coins className={className} />;
    return <Gift className={className} />;
}

export const AdventCalendarModal = ({ profile, onUpdateProfile, onClose }) => {
    const [revealedDoor, setRevealedDoor] = useState(null);
    const [notice, setNotice] = useState(null);
    const now = useMemo(() => new Date(), []);
    const decInfo = useMemo(() => getDecemberDayInfo(now), [now]);
    const openedDays = Array.isArray(profile.adventOpenedDays) ? profile.adventOpenedDays : [];
    const hasFestiveTrail = Array.isArray(profile.unlockedTrails) && profile.unlockedTrails.includes(FESTIVE_TIRE_TRAIL_ID);
    const trailEquipped = profile.tireTrail === FESTIVE_TIRE_TRAIL_ID;

    const handleDoorClick = (door) => {
        soundFX.ensureUnlocked();
        const status = getAdventDoorStatus(door.day, openedDays, now);
        if (status === 'opened') {
            setRevealedDoor({ door, summary: 'Already opened! Holiday reward saved in your garage.' });
            soundFX.playUpgradeClick();
            return;
        }
        if (!canOpenAdventDoor(door.day, openedDays, now)) {
            soundFX.playAdventLocked();
            if (status === 'missed') {
                setNotice(`Door ${door.day} was for December ${door.day} and can no longer be opened.`);
            }
            else {
                setNotice(`Door ${door.day} unlocks on December ${door.day}! Today is ${decInfo.isDecember ? `December ${decInfo.dayOfMonth}` : 'not in December'}.`);
            }
            return;
        }
        setNotice(null);
        soundFX.playAdventDoorOpen();
        window.setTimeout(() => soundFX.playAdventSurprise(door.day === 24), 160);

        let summaryText = '';
        onUpdateProfile((prev) => {
            const nextOpened = Array.from(new Set([...(prev.adventOpenedDays ?? []), door.day])).sort((a, b) => a - b);
            if (door.type === 'coins') {
                summaryText = `+${door.amount} CR added to your holiday vault!`;
                return { ...prev, coins: prev.coins + door.amount, adventOpenedDays: nextOpened };
            }
            if (door.type === 'paint') {
                const already = isPaintUnlocked(prev, door.paintHex);
                if (already) {
                    summaryText = `Already owned ${door.paintName} — received +${door.duplicateCoins} CR instead!`;
                    return { ...prev, coins: prev.coins + door.duplicateCoins, adventOpenedDays: nextOpened };
                }
                unlockCasePaint(door.paintHex, door.paintName);
                const unlockedPaints = Array.from(new Set([...(prev.unlockedPaints ?? ['#ff2e55']), door.paintHex.toLowerCase()]));
                summaryText = `Unlocked & equipped ${door.paintName} paint!`;
                return { ...prev, paintColor: door.paintHex, unlockedPaints, adventOpenedDays: nextOpened };
            }
            if (door.type === 'underglow') {
                const cur = prev.customization ?? { livery: 'none', rimFinish: 'titanium', underglowColor: '#00f0ff' };
                if (cur.underglowColor?.toLowerCase() === door.glowHex.toLowerCase()) {
                    summaryText = `Already equipped ${door.glowName} — received +${door.duplicateCoins} CR!`;
                    return { ...prev, coins: prev.coins + door.duplicateCoins, adventOpenedDays: nextOpened };
                }
                summaryText = `Equipped ${door.glowName}!`;
                return { ...prev, customization: { ...cur, underglowColor: door.glowHex }, adventOpenedDays: nextOpened };
            }
            if (door.type === 'rim') {
                const cur = prev.customization ?? { livery: 'none', rimFinish: 'titanium', underglowColor: '#00f0ff' };
                if (cur.rimFinish === door.rimId) {
                    summaryText = `Already equipped ${door.rimName} — received +${door.duplicateCoins} CR!`;
                    return { ...prev, coins: prev.coins + door.duplicateCoins, adventOpenedDays: nextOpened };
                }
                summaryText = `Equipped ${door.rimName}!`;
                return { ...prev, customization: { ...cur, rimFinish: door.rimId }, adventOpenedDays: nextOpened };
            }
            // Day 24 Grand Finale: Festive Holiday Driving Tire Trail
            const nextTrails = Array.from(new Set([...(prev.unlockedTrails ?? ['none']), FESTIVE_TIRE_TRAIL_ID]));
            summaryText = `GRAND FINALE! Unlocked & equipped the Holiday Express Tire Trail (+${door.bonusCoins} CR)!`;
            return {
                ...prev,
                coins: prev.coins + (door.bonusCoins ?? 300),
                unlockedTrails: nextTrails,
                tireTrail: FESTIVE_TIRE_TRAIL_ID,
                adventOpenedDays: nextOpened,
            };
        });

        setRevealedDoor({ door, summary: summaryText || door.blurb });
    };

    const handleToggleFestiveTrail = () => {
        if (!hasFestiveTrail) return;
        soundFX.playUpgradeClick();
        onUpdateProfile((prev) => ({
            ...prev,
            tireTrail: prev.tireTrail === FESTIVE_TIRE_TRAIL_ID ? 'none' : FESTIVE_TIRE_TRAIL_ID,
        }));
    };

    return (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#040912]/90 p-3 sm:p-4">
            <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-xl bg-gradient-to-b from-[#0b1f1a] via-[#09121b] to-[#1a0b12] border border-amber-400/45 p-4 sm:p-6 shadow-[0_20px_60px_rgba(0,0,0,0.75)] space-y-4">
                <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-lg bg-red-600/25 border border-amber-400/50 flex items-center justify-center shrink-0">
                            <TreePine className="w-5 h-5 text-emerald-300" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                                    December Holiday Event
                                </span>
                                <span className="rounded bg-emerald-500/20 border border-emerald-400/40 px-1.5 py-0.5 text-[10px] font-mono font-bold text-emerald-200">
                                    {openedDays.length}/24 Opened
                                </span>
                            </div>
                            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                                Christmas Advent Calendar
                            </h2>
                            <p className="text-xs text-slate-300">
                                Open 1 matching door each day in December. Unlock the Festive Holiday Tire Trail on Dec 24!
                            </p>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Close Advent Calendar" className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {revealedDoor && (
                    <div className="rounded-lg border border-amber-300/65 bg-gradient-to-r from-red-950/75 via-emerald-950/75 to-amber-950/75 p-3.5 flex items-center justify-between gap-3 shadow-[0_0_24px_rgba(251,191,36,0.28)]">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-lg bg-amber-400/20 border border-amber-300/60 flex items-center justify-center shrink-0">
                                <DoorIcon kind={revealedDoor.door.icon} className="w-5 h-5 text-amber-200" />
                            </div>
                            <div className="min-w-0">
                                <div className="text-[11px] font-mono font-bold text-amber-300 uppercase">
                                    Day {revealedDoor.door.day} Surprise · {revealedDoor.door.title}
                                </div>
                                <div className="text-sm font-semibold text-white">{revealedDoor.summary}</div>
                                <div className="text-[11px] text-slate-200/85">{revealedDoor.door.blurb}</div>
                            </div>
                        </div>
                    </div>
                )}

                {notice && (
                    <div className="rounded-md border border-amber-400/40 bg-amber-500/10 px-3.5 py-2 text-xs font-medium text-amber-100 text-center">
                        {notice}
                    </div>
                )}

                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                    {ADVENT_DOORS.map((door) => {
                        const status = getAdventDoorStatus(door.day, openedDays, now);
                        const isGrand = door.day === 24;
                        const isAvailable = status === 'available';
                        const isOpened = status === 'opened';
                        const isMissed = status === 'missed';
                        return (
                            <button
                                key={door.day}
                                type="button"
                                onClick={() => handleDoorClick(door)}
                                className={`relative rounded-lg p-2.5 border text-left transition-all flex flex-col justify-between min-h-[86px] cursor-pointer ${
                                    isOpened
                                        ? 'border-emerald-400/55 bg-emerald-950/55 text-emerald-100'
                                        : isAvailable
                                            ? 'border-amber-300 bg-gradient-to-br from-red-700/80 via-red-800/80 to-amber-700/75 text-white shadow-[0_0_20px_rgba(251,191,36,0.45)] ring-1 ring-amber-300/70 scale-[1.02]'
                                            : isGrand
                                                ? 'border-amber-400/50 bg-gradient-to-br from-amber-950/75 via-red-950/70 to-emerald-950/75 text-amber-100 hover:border-amber-300/70'
                                                : isMissed
                                                    ? 'border-white/10 bg-slate-900/55 text-slate-400 opacity-70'
                                                    : 'border-white/12 bg-white/[0.04] text-slate-200 hover:border-white/25'
                                }`}
                            >
                                <div className="flex items-center justify-between w-full">
                                    <span className={`font-display text-base font-extrabold leading-none ${isGrand ? 'text-amber-300' : ''}`}>
                                        {door.day}
                                    </span>
                                    {isOpened ? (
                                        <Check className="w-4 h-4 text-emerald-300" />
                                    ) : isAvailable ? (
                                        <Sparkles className="w-4 h-4 text-amber-200 animate-pulse" />
                                    ) : (
                                        <Lock className="w-3.5 h-3.5 text-slate-400" />
                                    )}
                                </div>

                                <div className="my-1 flex items-center justify-center">
                                    <DoorIcon
                                        kind={door.icon}
                                        className={`w-5 h-5 ${isOpened ? 'text-emerald-300' : isAvailable || isGrand ? 'text-amber-300' : 'text-slate-400/80'}`}
                                    />
                                </div>

                                <div className="text-[10px] font-semibold leading-tight truncate">
                                    {isOpened
                                        ? door.title
                                        : isAvailable
                                            ? 'OPEN TODAY!'
                                            : isGrand
                                                ? 'Festive Trail'
                                                : isMissed
                                                    ? `Dec ${door.day} passed`
                                                    : `Dec ${door.day}`}
                                </div>
                            </button>
                        );
                    })}
                </div>

                <div className="rounded-lg border border-emerald-400/35 bg-emerald-950/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <TreePine className="w-5 h-5 text-emerald-300 shrink-0" />
                        <div className="min-w-0">
                            <div className="text-xs font-bold text-amber-200">
                                Dec 24 Grand Reward: Holiday Express Driving Tire Trail
                            </div>
                            <div className="text-[11px] text-slate-300">
                                Leaves wrapped presents, mini Christmas trees, ornaments & snow sparkles behind your tires while racing.
                            </div>
                        </div>
                    </div>
                    {hasFestiveTrail ? (
                        <button
                            type="button"
                            onClick={handleToggleFestiveTrail}
                            className={`rounded-md px-3 py-1.5 text-xs font-bold cursor-pointer transition-colors ${
                                trailEquipped
                                    ? 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                                    : 'bg-white/12 text-white hover:bg-white/20'
                            }`}
                        >
                            {trailEquipped ? 'Equipped' : 'Equip Trail'}
                        </button>
                    ) : (
                        <span className="rounded bg-amber-400/15 border border-amber-400/35 px-2.5 py-1 text-[11px] font-mono font-bold text-amber-200">
                            Unlocks Dec 24
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
};