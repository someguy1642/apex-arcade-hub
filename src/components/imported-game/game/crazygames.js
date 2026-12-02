let sdkReady = false;
let sdkDisabled = false;
let initPromise = null;
let loadingStarted = false;
let loadingStopped = false;
let desiredGameplayActive = false;
let sdkGameplayActive = false;
export function getInitialPlatformMuteFromUrl() {
    try {
        const val = new URLSearchParams(window.location.search).get('muteAudio');
        return val === 'true' || val === '1';
    }
    catch {
        return false;
    }
}
function getSdk() {
    if (typeof window === 'undefined')
        return null;
    const sdk = window.CrazyGames?.SDK;
    if (!sdk || sdk.environment === 'disabled' || sdkDisabled)
        return null;
    return sdk;
}
function syncGameplayState(sdk) {
    if (!sdkReady || desiredGameplayActive === sdkGameplayActive)
        return;
    sdkGameplayActive = desiredGameplayActive;
    try {
        if (desiredGameplayActive) {
            sdk.game?.gameplayStart?.();
        }
        else {
            sdk.game?.gameplayStop?.();
        }
    }
    catch {
        // ignore when SDK disabled
    }
}
export async function initCrazyGamesSdk(onSettingsChange) {
    const urlMuted = getInitialPlatformMuteFromUrl();
    let currentMuted = urlMuted;
    let listener = null;
    const sdk = getSdk();
    if (!sdk) {
        return { active: false, muteAudio: currentMuted, cleanup: () => { } };
    }
    if (!initPromise) {
        initPromise = sdk
            .init()
            .then(() => {
            sdkReady = true;
            if (loadingStarted) {
                try {
                    sdk.game?.loadingStart?.();
                }
                catch {
                    // ignore
                }
            }
            if (loadingStopped) {
                try {
                    sdk.game?.loadingStop?.();
                }
                catch {
                    // ignore
                }
            }
            syncGameplayState(sdk);
            return true;
        })
            .catch(() => {
            sdkDisabled = true;
            sdkReady = false;
            return false;
        });
    }
    const active = await initPromise;
    if (!active || sdk.environment === 'disabled') {
        sdkDisabled = true;
        return { active: false, muteAudio: currentMuted, cleanup: () => { } };
    }
    currentMuted = urlMuted || Boolean(sdk.game?.settings?.muteAudio);
    if (onSettingsChange) {
        listener = (settings) => {
            onSettingsChange({ muteAudio: Boolean(settings?.muteAudio) });
        };
        try {
            sdk.game?.addSettingsChangeListener?.(listener);
        }
        catch {
            listener = null;
        }
    }
    return {
        active: true,
        muteAudio: currentMuted,
        cleanup: () => {
            if (listener) {
                try {
                    sdk.game?.removeSettingsChangeListener?.(listener);
                }
                catch {
                    // ignore
                }
                listener = null;
            }
        },
    };
}
export function signalCrazyGamesLoadingStart() {
    if (loadingStarted || loadingStopped)
        return;
    loadingStarted = true;
    const sdk = getSdk();
    if (!sdk || !sdkReady)
        return;
    try {
        sdk.game?.loadingStart?.();
    }
    catch {
        // ignore when SDK disabled
    }
}
export function signalCrazyGamesLoadingStop() {
    if (loadingStopped)
        return;
    loadingStopped = true;
    const sdk = getSdk();
    if (!sdk || !sdkReady)
        return;
    try {
        sdk.game?.loadingStop?.();
    }
    catch {
        // ignore when SDK disabled
    }
}
export function setCrazyGamesGameplayActive(active) {
    desiredGameplayActive = active;
    const sdk = getSdk();
    if (!sdk)
        return;
    syncGameplayState(sdk);
}
export async function getCrazyGamesUsername() {
    const sdk = getSdk();
    if (!sdk || !sdkReady || !sdk.user?.isUserAccountAvailable || !sdk.user.getUser) {
        return null;
    }
    try {
        const user = await sdk.user.getUser();
        const raw = user?.username?.trim();
        if (!raw)
            return null;
        return raw.slice(0, 14);
    }
    catch {
        return null;
    }
}
