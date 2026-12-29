/**
 * Adaptive Vedic Web Audio Engine (zero external asset weight):
 * - Warm Tanpura Sa-Pa drone (D2/A2)
 * - Gentle Bansuri-style pentatonic flute phrases during exploration
 * - Rhythmic Tabla pulse fading in smoothly during combat
 * - Elemental attack, Samyoga reaction, Astra chant chord, ore strike & UI chimes
 */
let ctx: AudioContext | null = null;
let muted = false;
let musicStarted = false;
let combatIntensity = 0; // 0 = calm meadow, 1 = intense battle

let droneGain: GainNode | null = null;
let beatTimer: number | null = null;
let beatStep = 0;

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
    if (droneGain && ctx) {
        droneGain.gain.setTargetAtTime(m ? 0 : 0.018, ctx.currentTime, 0.15);
    }
}

export function setCombatIntensity(level: number): void {
    combatIntensity = Math.max(0, Math.min(1, level));
}

function tone(
    freq: number,
    dur: number,
    type: OscillatorType = "sine",
    vol = 0.07,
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
    osc.stop(now + dur + 0.03);
}

/** Starts subtle ambient Tanpura drone, Bansuri flute notes & combat-adaptive Tabla pulse. */
export function startVedicMusic(): void {
    if (musicStarted || typeof window === "undefined") return;
    const c = getCtx();
    if (!c) return;
    musicStarted = true;

    // Soft Tanpura drone (D2 = 146.8 Hz, A2 = 220 Hz)
    droneGain = c.createGain();
    droneGain.gain.value = muted ? 0 : 0.018;
    droneGain.connect(c.destination);
    for (const f of [146.83, 220.0]) {
        const osc = c.createOscillator();
        const lp = c.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 340;
        osc.type = "triangle";
        osc.frequency.value = f;
        osc.connect(lp);
        lp.connect(droneGain);
        osc.start();
    }

    // Raag Yaman-inspired bansuri scale in D (D5, E5, F#5, A5, B5, D6)
    const raga = [587.33, 659.25, 739.99, 880.0, 987.77, 880.0, 739.99, 659.25];
    beatTimer = window.setInterval(() => {
        if (muted || !ctx || ctx.state !== "running") return;
        beatStep += 1;

        // Occasional calm Bansuri flute phrase
        if (beatStep % 6 === 0 && Math.random() < (combatIntensity > 0.3 ? 0.35 : 0.72)) {
            const note = raga[Math.floor(Math.random() * raga.length)];
            tone(note, 1.35, "sine", 0.016, 0, note * 0.996);
            if (Math.random() < 0.45) {
                tone(note * 1.122, 0.9, "sine", 0.012, 0.36);
            }
        }

        // Adaptive Tabla pulse during combat (Bayan bass + Dayan crisp rim)
        if (combatIntensity > 0.1) {
            const mod = beatStep % 4;
            if (mod === 0 || mod === 2) {
                tone(92, 0.14, "sine", 0.048 * combatIntensity, 0, 56); // Dha / Ge bass
            }
            if (mod === 1 || mod === 3) {
                tone(330, 0.07, "triangle", 0.025 * combatIntensity, 0, 210); // Na / Tin tap
            }
        }
    }, 320);

    window.addEventListener("beforeunload", () => {
        if (beatTimer !== null) window.clearInterval(beatTimer);
    });
}

export const sfx = {
    click(): void {
        tone(660, 0.07, "triangle", 0.05, 0, 740);
    },
    swap(): void {
        tone(440, 0.14, "sine", 0.06, 0, 660);
        tone(660, 0.18, "triangle", 0.04, 0.04, 880);
    },
    attack(): void {
        tone(220, 0.11, "sawtooth", 0.045, 0, 95);
    },
    hit(): void {
        tone(160, 0.09, "triangle", 0.06, 0, 72);
    },
    skill(el: string): void {
        if (el === "agni") {
            tone(180, 0.28, "sawtooth", 0.05, 0, 420);
            tone(320, 0.22, "triangle", 0.04, 0.06, 150);
        } else if (el === "vayu") {
            tone(420, 0.34, "sine", 0.05, 0, 880);
        } else if (el === "apas") {
            tone(587, 0.35, "sine", 0.05, 0, 880);
            tone(880, 0.4, "triangle", 0.035, 0.07);
        } else {
            tone(360, 0.22, "sawtooth", 0.045, 0, 1200);
        }
    },
    reaction(): void {
        tone(523.25, 0.28, "triangle", 0.07, 0, 784);
        tone(784, 0.35, "sine", 0.06, 0.06, 1174);
        tone(1046.5, 0.42, "sine", 0.045, 0.12);
    },
    astra(): void {
        // Deep resonant temple Om-bell harmonic chord (D major/fifth)
        tone(146.83, 1.4, "sine", 0.09, 0);
        tone(293.66, 1.25, "triangle", 0.06, 0.05);
        tone(440.0, 1.15, "sine", 0.05, 0.12);
        tone(587.33, 1.1, "sine", 0.04, 0.18);
    },
    kenaSight(): void {
        tone(392, 0.55, "sine", 0.06, 0, 784);
        tone(587, 0.7, "sine", 0.04, 0.12, 1174);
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
    },
    questComplete(): void {
        const notes = [587.33, 739.99, 880.0, 1174.66];
        notes.forEach((f, i) => tone(f, 0.55 + i * 0.08, "triangle", 0.065, i * 0.09));
    },
    teleport(): void {
        tone(280, 0.32, "sine", 0.07, 0, 920);
        tone(560, 0.38, "triangle", 0.04, 0.08, 1280);
    },
    talk(): void {
        tone(520, 0.05, "sine", 0.035, 0, 590);
    },
    ore(): void {
        tone(980, 0.14, "square", 0.035, 0, 620);
        tone(1420, 0.18, "triangle", 0.04, 0.03, 980);
    },
    dodge(): void {
        tone(260, 0.15, "sine", 0.045, 0, 120);
    },
    yakshaNull(): void {
        tone(440, 0.6, "sine", 0.07, 0, 220);
        tone(659, 0.6, "triangle", 0.04, 0.08, 330);
    },
};
