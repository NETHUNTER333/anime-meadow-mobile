/**
 * Synthesized Web Audio SFX for Genshin-style UI clicks, Echo Stone chimes,
 * quest completions, character swaps, and fast-travel swooshes. Zero asset weight.
 */
let ctx: AudioContext | null = null;
let muted = false;

function getCtx(): AudioContext | null {
    if (muted) return null;
    if (!ctx && typeof window !== "undefined") {
        const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtor) ctx = new AudioCtor();
    }
    if (ctx && ctx.state === "suspended") {
        void ctx.resume().catch(() => {});
    }
    return ctx;
}

export function setSfxMuted(m: boolean): void {
    muted = m;
}

function tone(
    freq: number,
    dur: number,
    type: OscillatorType = "sine",
    vol = 0.08,
    delay = 0,
    endFreq?: number
): void {
    const c = getCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
}

export const sfx = {
    click(): void {
        tone(660, 0.07, "triangle", 0.05, 0, 740);
    },
    swap(): void {
        tone(440, 0.14, "sine", 0.06, 0, 660);
        tone(660, 0.18, "triangle", 0.04, 0.04, 880);
    },
    wisp(): void {
        tone(784, 0.22, "sine", 0.07, 0);
        tone(1046.5, 0.28, "sine", 0.05, 0.06);
        tone(1318.5, 0.35, "sine", 0.035, 0.12);
    },
    stone(): void {
        tone(523.25, 0.45, "sine", 0.08, 0);
        tone(659.25, 0.52, "triangle", 0.06, 0.08);
        tone(783.99, 0.65, "sine", 0.06, 0.16);
        tone(1046.5, 0.85, "sine", 0.05, 0.24);
    },
    questComplete(): void {
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
        notes.forEach((f, i) => tone(f, 0.55 + i * 0.08, "triangle", 0.06, i * 0.09));
    },
    teleport(): void {
        tone(280, 0.32, "sine", 0.07, 0, 920);
        tone(560, 0.38, "triangle", 0.04, 0.08, 1280);
    },
    talk(): void {
        tone(520, 0.05, "sine", 0.035, 0, 590);
    },
};
