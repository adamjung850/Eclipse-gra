import { BiomeId, GAME_CONSTANTS } from '../types/index.js';
import { BiomeSystem } from '../world/BiomeSystem.js';
export class DayNightSystem {
    scene;
    // Exact Timings: 5 min Day (300,000ms), 5 min Night (300,000ms) = 10 min Total
    static DAY_DURATION_MS = 300000;
    static NIGHT_DURATION_MS = 300000;
    static TOTAL_CYCLE_MS = 600000;
    // Start at mid-morning (~0.18 progress, around 108,000ms) for a welcoming bright daylight start
    cycleTimeMs = 108000;
    // Visual Scene GameObjects
    skyGraphic;
    starsGraphic;
    sunSprite;
    moonSprite;
    bgGraphic;
    bgScrollX = 0;
    // Procedural Starfield
    stars = [];
    totalStars = 85;
    // 8 Continuous Sky Keyframes for smooth color interpolation (0 stepped jumps)
    skyKeyframes = [
        // 0.00: Sunrise / Dawn (Day starts, Sun rises on East horizon)
        {
            progress: 0.0,
            top: { r: 76, g: 35, b: 72 },
            bottom: { r: 251, g: 146, b: 60 }
        },
        // 0.08: Early Morning (Sun climbs, warm golden glow spreads)
        {
            progress: 0.08,
            top: { r: 38, g: 95, b: 155 },
            bottom: { r: 254, g: 215, b: 170 }
        },
        // 0.25: Midday / Noon (Sun at highest peak, crisp azure sky)
        {
            progress: 0.25,
            top: { r: 14, g: 125, b: 205 },
            bottom: { r: 165, g: 243, b: 252 }
        },
        // 0.42: Late Afternoon (Sun descending towards West)
        {
            progress: 0.42,
            top: { r: 35, g: 85, b: 160 },
            bottom: { r: 253, g: 186, b: 116 }
        },
        // 0.50: Sunset / Dusk (Day ends, Sun sets on West horizon, Moon rises on East)
        {
            progress: 0.50,
            top: { r: 76, g: 29, b: 149 },
            bottom: { r: 234, g: 88, b: 12 }
        },
        // 0.58: Twilight (Night sets in, stars awaken, indigo glow)
        {
            progress: 0.58,
            top: { r: 15, g: 20, b: 55 },
            bottom: { r: 67, g: 56, b: 202 }
        },
        // 0.75: Midnight (Moon at highest peak, deep starry dark sky)
        {
            progress: 0.75,
            top: { r: 3, g: 7, b: 18 },
            bottom: { r: 15, g: 23, b: 42 }
        },
        // 0.92: Pre-Dawn (Moon setting on West, faint morning violet on East)
        {
            progress: 0.92,
            top: { r: 22, g: 16, b: 46 },
            bottom: { r: 52, g: 45, b: 125 }
        },
        // 1.00: Full cycle wrap back to 0.00
        {
            progress: 1.0,
            top: { r: 76, g: 35, b: 72 },
            bottom: { r: 251, g: 146, b: 60 }
        }
    ];
    constructor(scene) {
        this.scene = scene;
        // 1. Sky Gradient Canvas (scrollFactor 0, lowest background depth -10)
        this.skyGraphic = scene.add.graphics();
        this.skyGraphic.setScrollFactor(0);
        this.skyGraphic.setDepth(-10);
        // 2. Stars Canvas (depth -9)
        this.starsGraphic = scene.add.graphics();
        this.starsGraphic.setScrollFactor(0);
        this.starsGraphic.setDepth(-9);
        // 3. Sun Sprite (depth -8, behind foreground world and trees)
        this.sunSprite = scene.add.image(0, 0, 'celestial_sun');
        this.sunSprite.setScrollFactor(0);
        this.sunSprite.setDepth(-8);
        this.sunSprite.setOrigin(0.5, 0.5);
        this.sunSprite.setScale(1.15);
        // 4. Moon Sprite (depth -8)
        this.moonSprite = scene.add.image(0, 0, 'celestial_moon');
        this.moonSprite.setScrollFactor(0);
        this.moonSprite.setDepth(-8);
        this.moonSprite.setOrigin(0.5, 0.5);
        this.moonSprite.setScale(1.15);
        // 5b. Background parallax layer (trees, mountains) � depth -9.5
        this.bgGraphic = scene.add.graphics();
        this.bgGraphic.setScrollFactor(0);
        this.bgGraphic.setDepth(-9);
        // 5. Initialize Starfield
        this.initStars();
        // Attach to window for debug / testing
        window.__dayNight = this;
        // Check URL parameters (e.g. ?cycle=0.25 for noon, ?cycle=0.75 for midnight)
        if (typeof window !== 'undefined') {
            try {
                const params = new URLSearchParams(window.location.search);
                if (params.has('cycle')) {
                    const c = parseFloat(params.get('cycle') || '0');
                    if (!isNaN(c)) {
                        this.cycleTimeMs = (((c % 1.0) + 1.0) % 1.0) * DayNightSystem.TOTAL_CYCLE_MS;
                    }
                }
            }
            catch (e) {
                // Ignore URL parsing errors
            }
        }
        // Initial render
        this.update(0);
    }
    setCycleProgress(progress) {
        this.cycleTimeMs = ((progress % 1.0) + 1.0) % 1.0 * DayNightSystem.TOTAL_CYCLE_MS;
        this.update(0);
    }
    initStars() {
        this.stars = [];
        for (let i = 0; i < this.totalStars; i++) {
            this.stars.push({
                xPct: Math.random(),
                yPct: Math.random() * 0.72, // Stars occupy upper 72% of the sky
                size: Math.random() < 0.2 ? 2 : 1, // Mostly 1px crisp pixel stars, some 2px
                brightness: 0.65 + Math.random() * 0.35,
                twinklePhase: Math.random() * Math.PI * 2,
                twinkleSpeed: 0.002 + Math.random() * 0.004
            });
        }
    }
    update(delta) {
        // Advance continuous cycle time
        this.cycleTimeMs = (this.cycleTimeMs + delta) % DayNightSystem.TOTAL_CYCLE_MS;
        const progress = this.cycleTimeMs / DayNightSystem.TOTAL_CYCLE_MS; // 0.0 to 1.0
        const width = this.scene.scale.width;
        const height = this.scene.scale.height;
        // Compute visible viewport coordinates accounting for camera zoom
        const camera = this.scene.cameras.main;
        const zoom = camera ? (camera.zoom || 1.0) : 1.0;
        const cx = width / 2;
        const cy = height / 2;
        const halfVisW = (width / 2) / zoom;
        const halfVisH = (height / 2) / zoom;
        const visLeft = cx - halfVisW;
        const visRight = cx + halfVisW;
        const visTop = cy - halfVisH;
        const visBottom = cy + halfVisH;
        // 1. Render Fluid Sky Gradient
        this.renderSky(progress, visLeft, visRight, visTop, visBottom, halfVisW, halfVisH);
        // 1b. Background parallax layers
        const camX = camera ? camera.scrollX : 0;
        this.renderBackground(progress, camX, visLeft, visRight, visTop, visBottom);
        // 2. Render Twinkling Stars
        const starAlpha = this.getStarAlpha(progress);
        this.renderStars(this.cycleTimeMs, starAlpha, visLeft, visTop, halfVisW, halfVisH);
        // 3. Move Sun & Moon along parabolic celestial arcs from East (Left) to West (Right)
        this.updateCelestialPositions(progress, visLeft, visRight, visTop, visBottom);
    }
    renderSky(progress, visLeft, visRight, visTop, visBottom, halfVisW, halfVisH) {
        // Find surrounding keyframes
        let k1 = this.skyKeyframes[0];
        let k2 = this.skyKeyframes[1];
        for (let i = 0; i < this.skyKeyframes.length - 1; i++) {
            if (progress >= this.skyKeyframes[i].progress && progress <= this.skyKeyframes[i + 1].progress) {
                k1 = this.skyKeyframes[i];
                k2 = this.skyKeyframes[i + 1];
                break;
            }
        }
        const span = k2.progress - k1.progress;
        const factor = span > 0 ? (progress - k1.progress) / span : 0;
        // Smooth Cosine Interpolation for organic natural sky blending
        const smoothFactor = (1 - Math.cos(factor * Math.PI)) / 2;
        const topR = Math.round(k1.top.r + (k2.top.r - k1.top.r) * smoothFactor);
        const topG = Math.round(k1.top.g + (k2.top.g - k1.top.g) * smoothFactor);
        const topB = Math.round(k1.top.b + (k2.top.b - k1.top.b) * smoothFactor);
        const topColor = (topR << 16) | (topG << 8) | topB;
        const botR = Math.round(k1.bottom.r + (k2.bottom.r - k1.bottom.r) * smoothFactor);
        const botG = Math.round(k1.bottom.g + (k2.bottom.g - k1.bottom.g) * smoothFactor);
        const botB = Math.round(k1.bottom.b + (k2.bottom.b - k1.bottom.b) * smoothFactor);
        let botColor = (botR << 16) | (botG << 8) | botB;
        let finalTopColor = topColor;
        let finalBotColor = botColor;
        // Adapt sky lighting dynamically to active biome and subterranean depth
        const player = this.scene.player;
        if (player) {
            const tileX = Math.floor(player.x / GAME_CONSTANTS.TILE_SIZE);
            const tileY = Math.floor(player.y / GAME_CONSTANTS.TILE_SIZE);
            const biome = BiomeSystem.getBiomeAt(tileX, tileY);
            if (tileY >= GAME_CONSTANTS.VOID_DEPTH) {
                finalTopColor = 0x05020a;
                finalBotColor = 0x140728;
            }
            else if (tileY >= GAME_CONSTANTS.NETHER_DEPTH) {
                finalTopColor = 0x360904;
                finalBotColor = 0x5e160a;
            }
            else if (tileY >= GAME_CONSTANTS.CRYSTAL_DEPTH) {
                finalTopColor = 0x1f0c33;
                finalBotColor = 0x381559;
            }
            else if (tileY >= GAME_CONSTANTS.SURFACE_HEIGHT + 10) {
                finalTopColor = 0x0b0e14;
                finalBotColor = 0x151921;
            }
            else {
                if (biome.id === BiomeId.DESERT) {
                    const r = Math.min(255, topR + 25);
                    const g = Math.max(0, topG - 10);
                    const b = Math.max(0, topB - 25);
                    finalTopColor = (r << 16) | (g << 8) | b;
                }
                else if (biome.id === BiomeId.FROZEN_PEAKS) {
                    const r = Math.max(0, topR - 15);
                    const g = Math.min(255, topG + 15);
                    const b = Math.min(255, topB + 30);
                    finalTopColor = (r << 16) | (g << 8) | b;
                }
                else if (biome.id === BiomeId.DARK_FOREST) {
                    const r = Math.min(255, topR + 10);
                    const g = Math.max(0, topG - 25);
                    const b = Math.min(255, topB + 20);
                    finalTopColor = (r << 16) | (g << 8) | b;
                }
            }
        }
        this.skyGraphic.clear();
        this.skyGraphic.fillGradientStyle(finalTopColor, finalTopColor, finalBotColor, finalBotColor, 1);
        this.skyGraphic.fillRect(visLeft - 40, visTop - 40, (halfVisW * 2) + 80, (halfVisH * 2) + 80);
    }
    getStarAlpha(progress) {
        // Daytime: progress < 0.50 (Sun is up) -> stars invisible
        // Nighttime: progress >= 0.50 (Moon is up) -> stars bright
        // Fade in during sunset (0.45 -> 0.52)
        // Fade out during sunrise (0.96 -> 0.04)
        if (progress < 0.45) {
            if (progress < 0.04) {
                return Math.max(0, 1.0 - progress / 0.04);
            }
            return 0;
        }
        else if (progress >= 0.45 && progress < 0.52) {
            return (progress - 0.45) / 0.07;
        }
        else if (progress >= 0.52 && progress < 0.96) {
            return 1.0;
        }
        else {
            return Math.max(0, 1.0 - (progress - 0.96) / 0.08);
        }
    }
    renderStars(timeMs, baseAlpha, visLeft, visTop, halfVisW, halfVisH) {
        this.starsGraphic.clear();
        if (baseAlpha <= 0.01)
            return;
        for (let i = 0; i < this.stars.length; i++) {
            const s = this.stars[i];
            const sx = Math.floor(visLeft + s.xPct * (halfVisW * 2));
            const sy = Math.floor(visTop + s.yPct * (halfVisH * 2));
            // Subtle twinkling sinusoidal variation
            const twinkle = Math.sin(timeMs * s.twinkleSpeed + s.twinklePhase);
            const alpha = Math.max(0, Math.min(1, baseAlpha * (s.brightness + twinkle * 0.22)));
            this.starsGraphic.fillStyle(0xffffff, alpha);
            this.starsGraphic.fillRect(sx, sy, s.size, s.size);
        }
    }
    updateCelestialPositions(progress, visLeft, visRight, visTop, visBottom) {
        const player = this.scene.player;
        if (player) {
            const tileY = Math.floor(player.y / GAME_CONSTANTS.TILE_SIZE);
            if (tileY >= GAME_CONSTANTS.SURFACE_HEIGHT + 14) {
                this.sunSprite.setVisible(false);
                this.moonSprite.setVisible(false);
                this.starsGraphic.setVisible(false);
                return;
            }
        }
        const startX = visLeft - 55;
        const endX = visRight + 55;
        const horizonY = visTop + (visBottom - visTop) * 0.74; // Rises and sets at 74% visible height
        const peakY = visTop + (visBottom - visTop) * 0.16; // Peaks high in the sky at 16% visible height
        const arcHeight = horizonY - peakY;
        if (progress < 0.5) {
            // -------------------------------------------------------------
            // DAYTIME (0.0 to 0.5): Sun travels from East (left) to West (right)
            // -------------------------------------------------------------
            const dayProgress = progress / 0.5; // 0.0 (Dawn) -> 1.0 (Dusk)
            this.sunSprite.setVisible(true);
            this.moonSprite.setVisible(false);
            const sunX = startX + (endX - startX) * dayProgress;
            // Smooth sinusoidal parabolic elevation
            const sunY = horizonY - arcHeight * Math.sin(dayProgress * Math.PI);
            this.sunSprite.setPosition(Math.round(sunX), Math.round(sunY));
            this.sunSprite.setAngle(0);
            // Smooth fade at horizon edges
            let sunAlpha = 1.0;
            if (dayProgress < 0.06) {
                sunAlpha = dayProgress / 0.06;
            }
            else if (dayProgress > 0.94) {
                sunAlpha = (1.0 - dayProgress) / 0.06;
            }
            this.sunSprite.setAlpha(Math.max(0, Math.min(1, sunAlpha)));
        }
        else {
            // -------------------------------------------------------------
            // NIGHTTIME (0.5 to 1.0): Moon travels from East (left) to West (right)
            // -------------------------------------------------------------
            const nightProgress = (progress - 0.5) / 0.5; // 0.0 (Dusk) -> 1.0 (Dawn)
            this.sunSprite.setVisible(false);
            this.moonSprite.setVisible(true);
            const moonX = startX + (endX - startX) * nightProgress;
            const moonY = horizonY - arcHeight * Math.sin(nightProgress * Math.PI);
            this.moonSprite.setPosition(Math.round(moonX), Math.round(moonY));
            this.moonSprite.setAngle(0);
            // Smooth fade at horizon edges
            let moonAlpha = 1.0;
            if (nightProgress < 0.06) {
                moonAlpha = nightProgress / 0.06;
            }
            else if (nightProgress > 0.94) {
                moonAlpha = (1.0 - nightProgress) / 0.06;
            }
            this.moonSprite.setAlpha(Math.max(0, Math.min(1, moonAlpha)));
        }
    }
    /**
     * 0 = pełny dzień, 1 = głęboka noc. Płynnie rośnie przy zachodzie (0.46–0.56)
     * i opada przy wschodzie (0.94–1.0) — służy do nocnego przyciemnienia świata.
     */
    getNightFactor() {
        const progress = this.getCycleProgress();
        if (progress < 0.46)
            return 0;
        if (progress < 0.56)
            return (progress - 0.46) / 0.10;
        if (progress < 0.94)
            return 1;
        return Math.max(0, (1 - progress) / 0.06);
    }
    isNight() {
        const progress = this.cycleTimeMs / DayNightSystem.TOTAL_CYCLE_MS;
        return progress >= 0.5;
    }
    getCycleProgress() {
        return this.cycleTimeMs / DayNightSystem.TOTAL_CYCLE_MS;
    }
    getCycleTimeMs() {
        return this.cycleTimeMs;
    }
    setCycleTimeMs(ms) {
        this.cycleTimeMs = ((ms % DayNightSystem.TOTAL_CYCLE_MS) + DayNightSystem.TOTAL_CYCLE_MS) % DayNightSystem.TOTAL_CYCLE_MS;
    }
    getTimeString() {
        const isNight = this.isNight();
        const progress = this.getCycleProgress();
        const phaseProgress = isNight ? (progress - 0.5) / 0.5 : progress / 0.5;
        const remainingSeconds = Math.max(0, Math.floor((1.0 - phaseProgress) * (DayNightSystem.DAY_DURATION_MS / 1000)));
        const mins = Math.floor(remainingSeconds / 60);
        const secs = remainingSeconds % 60;
        const timeFormatted = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
        return isNight ? `🌙 Noc [${timeFormatted}]` : `☀️ Dzień [${timeFormatted}]`;
    }
    // =========================================================================
    // BACKGROUND PARALLAX LAYERS (Terraria-style: g�ry + drzewa + kryszta�y)
    // =========================================================================
    renderBackground(progress, camX, visLeft, visRight, visTop, visBottom) {
        const g = this.bgGraphic;
        g.clear();
        const W = this.scene.scale.width;
        const H = this.scene.scale.height;
        const isDay = progress < 0.5;
        const dayT = isDay ? Math.min(1, progress / 0.25) : Math.max(0, 1 - (progress - 0.5) / 0.25);
        // Sky horizon line Y (bottom 35% of screen = terrain area, skip background there)
        const horizonY = H * 0.63;
        // --- Warstwa 1: Dalekie g�ry (paralaksa 0.08) ---
        const mOff = camX * 0.08;
        const mAlpha = 0.28 + dayT * 0.18;
        // dark indigo-purple mountains matching Delveria palette
        const mR1 = Math.round(18 + dayT * 22), mG1 = Math.round(12 + dayT * 18), mB1 = Math.round(42 + dayT * 30);
        g.fillStyle(Phaser.Display.Color.GetColor(mR1, mG1, mB1), mAlpha);
        this.drawMountainRange(g, camX, 0.08, horizonY * 0.72, 90, 0.007, W, 10);
        // --- Warstwa 2: �rednie g�ry (paralaksa 0.15) ---
        const mR2 = Math.round(14 + dayT * 16), mG2 = Math.round(10 + dayT * 14), mB2 = Math.round(32 + dayT * 22);
        g.fillStyle(Phaser.Display.Color.GetColor(mR2, mG2, mB2), mAlpha + 0.08);
        this.drawMountainRange(g, camX, 0.15, horizonY * 0.82, 65, 0.011, W, 8);
        // --- Warstwa 3: Dalekie drzewa � kryszta�owe sylwetki (paralaksa 0.22) ---
        const tAlpha = 0.22 + dayT * 0.20;
        const tR = Math.round(20 + dayT * 25), tG = Math.round(8 + dayT * 15), tB = Math.round(55 + dayT * 40);
        g.fillStyle(Phaser.Display.Color.GetColor(tR, tG, tB), tAlpha);
        this.drawTreeLine(g, camX, 0.22, horizonY * 0.88, 55, 20, W, 1234);
        // --- Warstwa 4: Bliskie drzewa (paralaksa 0.35) ---
        const t2R = Math.round(12 + dayT * 18), t2G = Math.round(6 + dayT * 12), t2B = Math.round(38 + dayT * 28);
        g.fillStyle(Phaser.Display.Color.GetColor(t2R, t2G, t2B), tAlpha + 0.12);
        this.drawTreeLine(g, camX, 0.35, horizonY * 0.95, 70, 26, W, 5678);
        // --- Warstwa 5: Kryszta�owe kolumny w tle (paralaksa 0.12) ---
        const cAlpha = 0.10 + dayT * 0.08;
        g.fillStyle(0x4c1d95, cAlpha);
        this.drawCrystalSpires(g, camX, 0.12, horizonY * 0.78, W, 9012);
    }
    drawMountainRange(g, camX, parallax, baseY, amplitude, freq, W, step) {
        const off = camX * parallax;
        const startX = -step * 2;
        const endX = W + step * 2;
        g.beginPath();
        g.moveTo(startX, baseY);
        for (let x = startX; x <= endX; x += step) {
            const wx = x + off;
            const y = baseY
                - amplitude * (0.5 + 0.5 * Math.sin(wx * freq))
                - amplitude * 0.3 * Math.sin(wx * freq * 2.3 + 1.1)
                - amplitude * 0.15 * Math.sin(wx * freq * 5.1 + 2.7);
            g.lineTo(x, y);
        }
        g.lineTo(endX, baseY + amplitude * 0.5);
        g.lineTo(startX, baseY + amplitude * 0.5);
        g.closePath();
        g.fillPath();
    }
    drawTreeLine(g, camX, parallax, baseY, maxH, spacing, W, seed) {
        const off = camX * parallax;
        // deterministic pseudo-random from x+seed
        const rng = (n) => {
            const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
            return x - Math.floor(x);
        };
        const startCol = Math.floor((off - spacing * 2) / spacing);
        const endCol = startCol + Math.ceil((W + spacing * 4) / spacing);
        for (let col = startCol; col <= endCol; col++) {
            const r = rng(col);
            const sx = col * spacing - (off % spacing) + (r - 0.5) * spacing * 0.4;
            const h = maxH * (0.55 + r * 0.45);
            const tw = h * (0.45 + rng(col + 1000) * 0.3);
            const trunkH = h * 0.3;
            // trunk
            g.fillRect(sx - 2, baseY - trunkH, 4, trunkH);
            // canopy � pixel-art triangle layers (Delveria crystal tree style)
            const layers = 3;
            for (let l = 0; l < layers; l++) {
                const lw = tw * (1 - l * 0.28);
                const lh = h * 0.22;
                const ly = baseY - trunkH - l * lh * 0.75;
                g.fillTriangle(sx, ly - lh, sx - lw / 2, ly, sx + lw / 2, ly);
            }
        }
    }
    drawCrystalSpires(g, camX, parallax, baseY, W, seed) {
        const off = camX * parallax;
        const spacing = 140;
        const rng = (n) => {
            const x = Math.sin(n * 91.3 + seed * 213.5) * 43758.5453;
            return x - Math.floor(x);
        };
        const startCol = Math.floor((off - spacing) / spacing);
        const endCol = startCol + Math.ceil((W + spacing * 2) / spacing);
        for (let col = startCol; col <= endCol; col++) {
            const r = rng(col);
            const sx = col * spacing - (off % spacing) + (r - 0.5) * spacing * 0.5;
            const h = 60 + r * 80;
            const w = 12 + rng(col + 500) * 16;
            // Crystal diamond shape
            g.fillTriangle(sx, baseY - h, sx - w / 2, baseY - h * 0.4, sx + w / 2, baseY - h * 0.4);
            g.fillRect(sx - w / 3, baseY - h * 0.4, (w / 3) * 2, h * 0.4);
        }
    }
}
