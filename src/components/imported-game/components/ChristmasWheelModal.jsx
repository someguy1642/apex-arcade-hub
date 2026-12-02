import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X, Crown, Gift, Lock } from 'lucide-react';
import { soundFX } from '../game/audio';
import { claimChristmasSleighAtomic, fetchChristmasSleighSupply, } from '../game/accountSync';
import { WHEEL_REWARDS, canAccessSleigh, getChristmasCountdown, isChristmasReleased, pickChristmasWheelSegment, } from '../game/christmasEvent';
import { isPaintUnlocked, unlockCasePaint } from '../game/storage';
import { ChristmasCountdownBanner } from './ChristmasCountdownBanner';
import { CHRISTMAS_WHEEL_SEGMENTS, ChristmasWheel3DStage, } from './ChristmasWheel3DStage';
export const ChristmasWheelModal = ({ profile, authUserUid, userEmail = null, isAdmin = false, coins, infiniteTokens, onUpdateProfile, onOpenSignIn, onClose, }) => {
    const [supply, setSupply] = useState({
        claimedCount: 0,
        totalCopies: 359,
        remaining: 359,
        userSerial: null,
    });
    const [countdown, setCountdown] = useState(() => getChristmasCountdown());
    const [spinning, setSpinning] = useState(false);
    const [supplyReady, setSupplyReady] = useState(false);
    const [spinCommand, setSpinCommand] = useState(null);
    const [lastWonSegment, setLastWonSegment] = useState(null);
    const [resultNotice, setResultNotice] = useState(null);
    const spinIdCounterRef = useRef(0);
    const pendingSpinRef = useRef(null);
    const latestProfileRef = useRef(profile);
    latestProfileRef.current = profile;
    const authUidRef = useRef(authUserUid);
    authUidRef.current = authUserUid;
    const onUpdateProfileRef = useRef(onUpdateProfile);
    onUpdateProfileRef.current = onUpdateProfile;
    const todayKey = new Date().toISOString().slice(0, 10);
    const freeSpinUsed = profile.lastFreeSpinDateKey === todayKey;
    const spinCost = 250;
    const canAfford = infiniteTokens || coins >= spinCost;
    const released = countdown.released || isChristmasReleased();
    const wheelUnlocked = canAccessSleigh(userEmail, profile.playerName, isAdmin);
    const earlyAdminPreview = !released && wheelUnlocked;
    const loadSupply = useCallback(async () => {
        try {
            const res = await fetchChristmasSleighSupply(authUidRef.current);
            setSupply(res);
            setSupplyReady(true);
        } catch (error) {
            setSupplyReady(false);
            setResultNotice(error instanceof Error ? error.message : 'Event supply is unavailable.');
        }
    }, []);
    useEffect(() => {
        void loadSupply();
    }, [authUserUid, loadSupply]);
    useEffect(() => {
        const sync = () => setCountdown(getChristmasCountdown());
        sync();
        const timer = window.setInterval(sync, 1000);
        window.addEventListener('apex:christmas_state', sync);
        return () => {
            window.clearInterval(timer);
            window.removeEventListener('apex:christmas_state', sync);
        };
    }, []);
    const handlePegTick = useCallback(() => {
        soundFX.playCaseTick();
    }, []);
    const handleSpinComplete = useCallback(async (finishedSpinId) => {
        const pending = pendingSpinRef.current;
        if (!pending || pending.spinId !== finishedSpinId)
            return;
        pendingSpinRef.current = null;
        const { targetSegment } = pending;
        setSpinning(false);
        setLastWonSegment(targetSegment);
        const uid = authUidRef.current;
        const updateProf = onUpdateProfileRef.current;
        if (targetSegment === 0) {
            const alreadyOwnsSleigh = latestProfileRef.current.unlockedCars.includes('sleigh');
            if (alreadyOwnsSleigh) {
                updateProf((prev) => ({
                    ...prev,
                    coins: prev.coins + WHEEL_REWARDS.sleighDuplicateCoins,
                }));
                setResultNotice(`Sleigh already owned! Duplicate payout: +${WHEEL_REWARDS.sleighDuplicateCoins} CR.`);
                soundFX.playCaseWin('epic');
            }
            else if (!uid) {
                updateProf((prev) => ({
                    ...prev,
                    coins: prev.coins + WHEEL_REWARDS.sleighFallbackCoins,
                }));
                setResultNotice(`Holiday Sleigh landed! Sign in to claim your permanent #/359 serialized copy (+${WHEEL_REWARDS.sleighFallbackCoins} CR awarded instead for guest).`);
                soundFX.playChristmasJackpot();
            }
            else {
                const claimRes = await claimChristmasSleighAtomic(uid, latestProfileRef.current);
                if (claimRes.ok && claimRes.nextProfile) {
                    updateProf(claimRes.nextProfile);
                    setResultNotice(`GRAND PRIZE! Won Crimson Noel Sleigh #${claimRes.serialNumber} / 359!`);
                    soundFX.playChristmasJackpot();
                }
                else if (claimRes.reason === 'sold_out') {
                    updateProf((prev) => ({
                        ...prev,
                        coins: prev.coins + WHEEL_REWARDS.sleighFallbackCoins,
                    }));
                    setResultNotice(`All 359 Sleigh copies are claimed! Consolation prize: +${WHEEL_REWARDS.sleighFallbackCoins} CR awarded.`);
                    soundFX.playCaseWin('epic');
                }
                else {
                    updateProf((prev) => ({
                        ...prev,
                        coins: prev.coins + WHEEL_REWARDS.sleighDuplicateCoins,
                    }));
                    setResultNotice(`Sleigh already claimed! Duplicate bonus: +${WHEEL_REWARDS.sleighDuplicateCoins} CR.`);
                    soundFX.playChristmasJackpot();
                }
            }
        }
        else if (targetSegment === 1) {
            updateProf((prev) => ({ ...prev, coins: prev.coins + WHEEL_REWARDS.jackpotCoins }));
            setResultNotice(`Won +${WHEEL_REWARDS.jackpotCoins} CR Festive Jackpot!`);
            soundFX.playCaseWin('legendary');
        }
        else if (targetSegment === 2) {
            const owned = isPaintUnlocked(latestProfileRef.current, '#ef4444');
            if (owned) {
                updateProf((prev) => ({ ...prev, coins: prev.coins + WHEEL_REWARDS.paintDuplicateCoins }));
                setResultNotice(`Candy Cane Flare already owned! Duplicate payout: +${WHEEL_REWARDS.paintDuplicateCoins} CR.`);
            }
            else {
                unlockCasePaint('#ef4444', 'Candy Cane Flare');
                updateProf((prev) => ({
                    ...prev,
                    paintColor: '#ef4444',
                    unlockedPaints: Array.from(new Set([...(prev.unlockedPaints ?? ['#ff2e55']), '#ef4444'])),
                }));
                setResultNotice('Won Candy Cane Flare (#ef4444) Paint Coat!');
            }
            soundFX.playCaseWin('epic');
        }
        else if (targetSegment === 3) {
            updateProf((prev) => ({ ...prev, coins: prev.coins + WHEEL_REWARDS.purseCoins }));
            setResultNotice(`Won +${WHEEL_REWARDS.purseCoins} CR Holiday Purse!`);
            soundFX.playCaseWin('rare');
        }
        else if (targetSegment === 4) {
            const owned = isPaintUnlocked(latestProfileRef.current, '#2dd4bf');
            if (owned) {
                updateProf((prev) => ({ ...prev, coins: prev.coins + WHEEL_REWARDS.paintDuplicateCoins }));
                setResultNotice(`Frostbite Mint already owned! Duplicate payout: +${WHEEL_REWARDS.paintDuplicateCoins} CR.`);
            }
            else {
                unlockCasePaint('#2dd4bf', 'Frostbite Mint');
                updateProf((prev) => ({
                    ...prev,
                    paintColor: '#2dd4bf',
                    unlockedPaints: Array.from(new Set([...(prev.unlockedPaints ?? ['#ff2e55']), '#2dd4bf'])),
                }));
                setResultNotice('Won Frostbite Mint (#2dd4bf) Paint Coat!');
            }
            soundFX.playCaseWin('epic');
        }
        else if (targetSegment === 5) {
            updateProf((prev) => ({ ...prev, coins: prev.coins + WHEEL_REWARDS.stipendCoins }));
            setResultNotice(`Won +${WHEEL_REWARDS.stipendCoins} CR Pit Stipend.`);
            soundFX.playCaseWin('rare');
        }
        else if (targetSegment === 6) {
            const owned = latestProfileRef.current.customization?.underglowColor?.toLowerCase() === '#fbbf24';
            if (owned) {
                updateProf((prev) => ({ ...prev, coins: prev.coins + WHEEL_REWARDS.underglowDuplicateCoins }));
                setResultNotice(`Noel Gold Underglow already equipped! Duplicate payout: +${WHEEL_REWARDS.underglowDuplicateCoins} CR.`);
            }
            else {
                updateProf((prev) => ({
                    ...prev,
                    customization: {
                        ...(prev.customization ?? { livery: 'none', rimFinish: 'titanium', underglowColor: '#00f0ff' }),
                        underglowColor: '#fbbf24',
                    },
                }));
                setResultNotice('Won Noel Gold (#fbbf24) Underglow Kit!');
            }
            soundFX.playCaseWin('rare');
        }
        else {
            updateProf((prev) => ({ ...prev, coins: prev.coins + WHEEL_REWARDS.cashCoins }));
            setResultNotice(`Won +${WHEEL_REWARDS.cashCoins} CR Holiday Cash.`);
            soundFX.playCaseWin('common');
        }
        void loadSupply();
    }, [loadSupply]);
    const handleSpin = (isFree) => {
        if (!supplyReady) {
            setResultNotice('Existing event records must be imported before the holiday wheel reopens.');
            return;
        }
        if (spinning)
            return;
        if (!wheelUnlocked) {
            setResultNotice(`Holiday Wheel is locked until the countdown ends (${countdown.formatted}).`);
            return;
        }
        if (isFree && freeSpinUsed) {
            setResultNotice('Free daily spin already used today! Further spins cost 250 CR.');
            return;
        }
        if (!isFree && !canAfford) {
            setResultNotice('Not enough CR for a spin (250 CR required).');
            return;
        }
        soundFX.ensureUnlocked();
        setSpinning(true);
        setResultNotice(null);
        soundFX.playCaseTick();
        if (isFree) {
            onUpdateProfile((prev) => ({
                ...prev,
                lastFreeSpinDateKey: todayKey,
            }));
        }
        else if (!infiniteTokens) {
            onUpdateProfile((prev) => ({
                ...prev,
                coins: Math.max(0, prev.coins - spinCost),
            }));
        }
        // 8 segments: Sleigh (0.01% ultra-rare), +300 CR, Candy Cane Paint, +150 CR, Mint Paint, +90 CR, Gold Underglow, +45 CR
        const targetSegment = pickChristmasWheelSegment(Math.random(), supply.remaining);
        spinIdCounterRef.current += 1;
        const nextSpinId = spinIdCounterRef.current;
        pendingSpinRef.current = { spinId: nextSpinId, targetSegment };
        setSpinCommand({ spinId: nextSpinId, targetSegment });
    };
    return (<div className="fixed inset-0 z-40 flex items-center justify-center bg-[#05070b]/88 p-4">
      <div className="w-full max-w-lg max-h-[94vh] overflow-y-auto rounded-lg bg-[#0b0e15] border border-amber-400/40 p-5 sm:p-6 shadow-2xl space-y-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <Gift className="w-6 h-6 text-amber-400 shrink-0"/>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold text-amber-300/90 uppercase tracking-wider">
                  Christmas Update
                </span>
                {earlyAdminPreview && (<span className="inline-flex items-center gap-1 rounded bg-amber-400/20 border border-amber-400/45 px-1.5 py-0.25 text-[10px] font-bold text-amber-200">
                    <Crown className="w-3 h-3 text-amber-300"/>
                    Early Admin Access
                  </span>)}
              </div>
              <h2 className="font-display text-xl font-bold tracking-tight text-white">3D Holiday Wheel Spin</h2>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer transition-colors">
            <X className="w-4 h-4"/>
          </button>
        </div>

        <ChristmasCountdownBanner compact/>

        {/* Live Edition Counter Banner */}
        <div className="rounded-md border border-amber-400/35 bg-amber-500/[0.08] px-3.5 py-2 flex items-center justify-between text-xs">
          <div>
            <div className="font-display font-bold text-amber-200">Crimson Noel Sleigh</div>
            <div className="text-[10px] text-amber-100/80">
              {supply.remaining} / {supply.totalCopies} Copies Left · 0.01% Drop Rate
            </div>
          </div>
          {profile.sleighSerial ? (<span className="rounded bg-amber-400/20 border border-amber-400/50 px-2.5 py-1 text-[11px] font-mono font-extrabold text-amber-300">
              Owned #{String(profile.sleighSerial).padStart(3, '0')} / 359
            </span>) : (<span className="font-mono text-[11px] font-bold text-amber-300">Grand Prize</span>)}
        </div>

        {/* 3D Wheel & Pre-built 3D Sleigh Showcase Stage */}
        <div className="relative">
          <ChristmasWheel3DStage spinCommand={spinCommand} wheelUnlocked={wheelUnlocked} lastWonSegment={lastWonSegment} onPegTick={handlePegTick} onSpinComplete={handleSpinComplete}/>
          {!wheelUnlocked && (<div className="pointer-events-none absolute bottom-2.5 right-3 rounded bg-[#070a12]/90 border border-amber-400/45 px-2.5 py-1 flex items-center gap-1.5 text-[11px] font-mono font-bold text-amber-200">
              <Lock className="w-3.5 h-3.5 text-amber-300"/>
              <span>{countdown.formatted}</span>
            </div>)}
        </div>

        {/* Compact Prize Legend */}
        <div className="grid grid-cols-4 gap-1.5 text-[10px]">
          {CHRISTMAS_WHEEL_SEGMENTS.map((seg) => {
            const isWinner = lastWonSegment === seg.index && !spinning;
            return (<div key={seg.index} className={`rounded border px-2 py-1 text-center truncate font-semibold transition-colors ${isWinner
                    ? 'border-amber-300 bg-amber-400/20 text-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
                    : 'border-white/10 bg-white/[0.03] text-slate-300'}`} title={seg.label}>
                <span className="inline-block w-1.5 h-1.5 rounded-xs mr-1 align-middle" style={{ backgroundColor: seg.accent }}/>
                {seg.shortLabel}
              </div>);
        })}
        </div>

        {!wheelUnlocked && (<div className="rounded-md border border-amber-400/40 bg-amber-500/[0.08] p-2.5 text-xs text-amber-100 text-center leading-relaxed">
            The Holiday Wheel, Cryo/Warp/Ion power-ups, and 359-copy Crimson Noel Sleigh unlock automatically when the countdown hits <span className="font-mono font-bold text-amber-300">00:00:00</span>.
          </div>)}

        {resultNotice && (<div className="rounded-md border border-sky-400/45 bg-sky-500/[0.09] p-3 text-xs text-sky-100 text-center font-semibold leading-relaxed">
            {resultNotice}
          </div>)}

        {!authUserUid && wheelUnlocked && (<div className="flex items-center justify-between text-xs text-slate-300 bg-white/5 border border-white/10 rounded-md p-2.5">
            <span>Guest mode (sign in to claim #/359 sleigh)</span>
            {onOpenSignIn && (<button type="button" onClick={onOpenSignIn} className="text-sky-300 hover:text-sky-200 font-semibold cursor-pointer underline">
                Sign In
              </button>)}
          </div>)}

        <div className="flex gap-2 pt-1">
          <button type="button" disabled={spinning || freeSpinUsed || !wheelUnlocked} onClick={() => handleSpin(true)} className={`flex-1 rounded-md py-2.5 text-xs font-bold transition-colors ${!wheelUnlocked || freeSpinUsed || spinning
            ? 'bg-white/10 text-slate-400 cursor-not-allowed'
            : 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'}`}>
            {!wheelUnlocked
            ? 'Locked'
            : spinning
                ? 'Spinning...'
                : freeSpinUsed
                    ? 'Free Spin Used Today'
                    : 'Free Daily Spin'}
          </button>
          <button type="button" disabled={spinning || !canAfford || !wheelUnlocked} onClick={() => handleSpin(false)} className={`flex-1 rounded-md py-2.5 text-xs font-bold transition-colors ${!wheelUnlocked || !canAfford || spinning
            ? 'bg-white/6 text-slate-500 cursor-not-allowed'
            : 'bg-[#ff3b1f] hover:bg-[#ff5138] text-white cursor-pointer'}`}>
            {!wheelUnlocked
            ? `Unlocks in ${countdown.formatted}`
            : spinning
                ? 'Spinning 3D Wheel...'
                : 'Spin · 250 CR'}
          </button>
        </div>
      </div>
    </div>);
};
