/**
 * Shared virtual input state driven by mobile touch controls (joystick, swipe look, pinch altitude, buttons).
 * Read each frame by `src/view.ts` and combined seamlessly with desktop keyboard/mouse input.
 */
export const mobileInput = {
    /** Forward/backward move axis in [-1, 1] (+1 forward, -1 back). */
    moveForward: 0,
    /** Strafe axis in [-1, 1] (+1 right, -1 left). */
    moveRight: 0,
    /** Sprint toggle or hold (also triggered automatically at full stick push). */
    sprinting: false,
    /** Altitude button axis in [-1, 1] (+1 rise, -1 lower). */
    altitude: 0,
    /** Accumulated touch-look yaw delta in radians since last frame. */
    lookYawDelta: 0,
    /** Accumulated touch-look pitch delta in radians since last frame. */
    lookPitchDelta: 0,
    /** Accumulated pinch / two-finger height delta in metres since last frame. */
    heightDelta: 0,
    /** Consumes accumulated per-frame touch deltas. */
    consumeDeltas(): { yaw: number; pitch: number; height: number } {
        const out = {
            yaw: this.lookYawDelta,
            pitch: this.lookPitchDelta,
            height: this.heightDelta,
        };
        this.lookYawDelta = 0;
        this.lookPitchDelta = 0;
        this.heightDelta = 0;
        return out;
    },
    reset(): void {
        this.moveForward = 0;
        this.moveRight = 0;
        this.altitude = 0;
        this.lookYawDelta = 0;
        this.lookPitchDelta = 0;
        this.heightDelta = 0;
    },
};
