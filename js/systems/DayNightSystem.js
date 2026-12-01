import { BiomeId, BlockId, GAME_CONSTANTS } from '../types/index.js';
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
    bgForeground;
    bgGrass = [];
    bgRedrawAccumMs = 999;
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
        this.starsGraphic.setDepth(-9.5);
        // 3. Sun Sprite (depth -8, behind foreground world and trees)
        this.sunSprite = scene.add.image(0, 0, 'celestial_sun');
        this.sunSprite.setScrollFactor(0);
        this.sunSprite.setDepth(-9.7);
        this.sunSprite.setOrigin(0.5, 0.5);
        this.sunSprite.setScale(1.15);
        // 4. Moon Sprite (depth -8)
        this.moonSprite = scene.add.image(0, 0, 'celestial_moon');
        this.moonSprite.setScrollFactor(0);
        this.moonSprite.setDepth(-9.7);
        this.moonSprite.setOrigin(0.5, 0.5);
        this.moonSprite.setScale(1.15);
        // 5b. Background parallax layer (trees, mountains) � depth -9.5
        this.bgGraphic = scene.add.graphics();
        this.bgGraphic.setScrollFactor(0);
        this.bgGraphic.setDepth(-9.4);
        this.bgForeground = scene.add.graphics();
        this.bgForeground.setScrollFactor(0);
        this.bgForeground.setDepth(-9.2);
        this.bgGrass = this.createGrassPool(scene, 56);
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
        // 1b. Tło paralaksowe — odświeżane ~25 razy na sekundę (wystarcza dla wolnej paralaksy
        // i nie obciąża renderowania setkami prostokątów w każdej klatce).
        this.bgRedrawAccumMs += delta;
        if (this.bgRedrawAccumMs >= 40) {
            this.bgRedrawAccumMs = 0;
            const camX = camera ? camera.scrollX : 0;
            this.renderBackground(progress, camX, visLeft, visRight, visTop, visBottom);
        }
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
    // TŁO PARALAKSOWE — pasma górskie w stylu Terrarii
    // (trzy grzbiety w paralaksie, trawa z gry i świecące rośliny u podnóża)
    // =========================================================================
    /** Deterministyczny szum 0..1 — dzięki niemu tło jest identyczne w każdej klatce. */
    bgNoise(n, seed) {
        const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
        return x - Math.floor(x);
    }
    mixRgb(a, b, t) {
        const k = Math.max(0, Math.min(1, t));
        return [
            a[0] + (b[0] - a[0]) * k,
            a[1] + (b[1] - a[1]) * k,
            a[2] + (b[2] - a[2]) * k,
        ];
    }
    rgbColor(c) {
        return Phaser.Display.Color.GetColor(Math.max(0, Math.min(255, Math.round(c[0]))), Math.max(0, Math.min(255, Math.round(c[1]))), Math.max(0, Math.min(255, Math.round(c[2]))));
    }
    /**
     * Wysokość grzbietu 0..1 dla danej pozycji w świecie tła. Szczyt na granicy
     * segmentu, dolina w środku, proste zbocza — sylwetka góry, nie wydmy.
     */
    ridgeProfile(worldX, seed) {
        const P = 360;
        const u = worldX / P;
        const k = Math.floor(u);
        const f = u - k;
        // Grzbiet to ciągły masyw: szczyty na granicach segmentów, a doliny ani
        // przez chwilę nie schodzą do linii gruntu — inaczej wychodzą samotne trójkąty.
        const peakL = 0.78 + this.bgNoise(k, seed) * 0.22;
        const peakR = 0.78 + this.bgNoise(k + 1, seed) * 0.22;
        const valley = 0.42 + this.bgNoise(k, seed + 5.1) * 0.16;
        // Dolina nie leży w połowie — zbocza mają różną długość, jak w górach.
        const vpos = 0.34 + this.bgNoise(k, seed + 7.7) * 0.32;
        const base = f < vpos
            ? peakL + (valley - peakL) * (f / vpos)
            : valley + (peakR - valley) * ((f - vpos) / (1 - vpos));
        // Skalne załamania zbocza: dwa rzędy wielkości schodków, żeby zbocze nie było
        // gładką kreską, tylko poszarpaną skałą.
        const rock = (this.bgNoise(k * 9 + Math.floor(f * 9), seed + 3.3) - 0.5) * 0.075 +
            (this.bgNoise(k * 5 + Math.floor(f * 21), seed + 8.1) - 0.5) * 0.03;
        return Math.max(0, Math.min(1, base + rock));
    }
    /** Rysuje jedno pasmo górskie jako ciągły, schodkowy grzbiet (pixel-art). */
    drawMountainRidge(g, camX, visLeft, visRight, cfg) {
        const off = camX * cfg.parallax;
        const step = cfg.step;
        const first = Math.floor(visLeft / step) - 2;
        const last = Math.ceil(visRight / step) + 2;
        // Próbkujemy profil o `off` DALEJ w świecie, więc grzbiet ucieka w lewo
        // szybciej niż kamera (a nie w prawo, jak przy odejmowaniu).
        const heights = [];
        for (let i = first; i <= last; i++) {
            heights.push(this.ridgeProfile(i * step + off, cfg.seed));
        }
        // Wygładzony trend wysokości — decyduje o stronie oświetlenia. Bez tego
        // drobne skalne załamania robią pionowe paski światła i cienia.
        const trend = [];
        for (let k = 0; k < heights.length; k++) {
            let sum = 0;
            let cnt = 0;
            for (let j = k - 3; j <= k + 3; j++) {
                const v = heights[j];
                if (v !== undefined) {
                    sum += v;
                    cnt++;
                }
            }
            trend.push(sum / Math.max(1, cnt));
        }
        for (let i = first; i <= last; i++) {
            const k = i - first;
            const h = heights[k];
            const x = i * step;
            const y = Math.round((cfg.baseY - cfg.height * h) / 2) * 2;
            const slope = (trend[k + 4] ?? trend[k]) - (trend[k - 4] ?? trend[k]);
            const solidH = Math.max(0, cfg.bottomY - y);
            // Cała ściana zwrócona w lewo jest oświetlona, w prawo — w cieniu.
            // Dzięki temu bryła ma objętość, a nie tylko 8-px rąbek pod grzbietem.
            g.fillStyle(slope > 0.0005 ? cfg.lit : slope < -0.0005 ? cfg.shade : cfg.body, cfg.alpha);
            g.fillRect(x, y, step + 1, solidH);
            // Wąski, ciemniejszy rąbek tuż pod krawędzią — ostrzejszy kontur szczytu.
            g.fillStyle(cfg.shade, cfg.alpha);
            g.fillRect(x, y, step + 1, 2);
        }
    }
    /** Pula kafli trawy z gry — tylko górna część kafla (źdźbła), bez ziemi. */
    createGrassPool(scene, count) {
        const key = `tile_${BlockId.GRASS}`;
        if (!scene.textures.exists(key))
            return [];
        const pool = [];
        for (let i = 0; i < count; i++) {
            const img = scene.add.image(0, 0, key)
                .setOrigin(0, 0)
                .setScrollFactor(0)
                .setDepth(-9.1)
                .setVisible(false);
            img.setCrop(0, 0, 24, 10);
            pool.push(img);
        }
        return pool;
    }
    renderBackground(progress, camX, visLeft, visRight, visTop, visBottom) {
        const g = this.bgGraphic;
        const fg = this.bgForeground;
        g.clear();
        fg.clear();
        const scene = this.scene;
        const cam = scene.cameras?.main;
        const wm = scene.worldManager;
        if (!cam || !wm || typeof wm.getTerrainSurfaceY !== 'function')
            return;
        const T = GAME_CONSTANTS.TILE_SIZE;
        const view = cam.worldView;
        // Poziom gruntu w układzie tła (scrollFactor 0) — las stoi dokładnie na ziemi.
        const centerTileX = Math.floor((view.x + view.width / 2) / T);
        // Obiekty z scrollFactor 0 rysują się w przestrzeni "przed zoomem",
        // więc przesunięcie liczymy bez mnożenia przez zoom (visTop już je uwzględnia).
        const surfaceY = visTop + (wm.getTerrainSurfaceY(centerTileX) * T - view.y);
        // Głęboko pod ziemią tło chowamy całkowicie — zostaje tylko mrok jaskiń.
        if (surfaceY < visTop - 8)
            return;
        const span = visBottom - visTop;
        const viewW = visRight - visLeft;
        const night = this.getNightFactor();
        // Ciepły blask o wschodzie i zachodzie.
        const warm = Math.max(0, 1 - Math.min(Math.abs(progress), Math.abs(progress - 0.5), Math.abs(progress - 1)) / 0.09);
        /** Dzień → noc, a potem delikatnie w ciepły blask świtu/zmierzchu. */
        const tone = (day, nightCol, warmCol) => {
            const mixed = this.mixRgb(day, nightCol, night);
            return this.rgbColor(this.mixRgb(mixed, warmCol, warm * 0.28 * (1 - night)));
        };
        // 2. Pasmo górskie w tle: trzy grzbiety w paralaksie. Szerokie, gładkie
        //    zbocza i wyraźne szczyty — bryła gór, nie poszarpane kępy.
        this.drawMountainRidge(g, camX, visLeft, visRight, {
            parallax: 0.18,
            baseY: surfaceY + 20,
            height: span * 0.50,
            step: 4,
            bottomY: visBottom + 60,
            body: tone([138, 156, 180], [18, 24, 42], [176, 138, 134]),
            lit: tone([164, 182, 206], [26, 34, 56], [196, 158, 148]),
            shade: tone([112, 132, 158], [13, 18, 34], [152, 116, 120]),
            seed: 1.9,
            alpha: 1,
        });
        this.drawMountainRidge(g, camX, visLeft, visRight, {
            parallax: 0.32,
            baseY: surfaceY + 12,
            height: span * 0.34,
            step: 4,
            bottomY: visBottom + 60,
            body: tone([84, 106, 116], [13, 18, 32], [150, 118, 116]),
            lit: tone([110, 134, 140], [18, 24, 42], [170, 136, 130]),
            shade: tone([62, 84, 94], [10, 14, 26], [130, 100, 102]),
            seed: 5.3,
            alpha: 1,
        });
        this.drawMountainRidge(g, camX, visLeft, visRight, {
            parallax: 0.44,
            baseY: surfaceY + 2,
            height: span * 0.16,
            step: 4,
            bottomY: visBottom + 40,
            body: tone([46, 62, 54], [9, 13, 24], [132, 104, 102]),
            lit: tone([68, 88, 74], [13, 18, 30], [152, 122, 114]),
            shade: tone([32, 46, 42], [7, 10, 20], [114, 88, 90]),
            seed: 9.7,
            alpha: 1,
        });
        // 5. Trawa z głównej gry — prawdziwe kafle trawy w tle (paralaksa 0.55).
        for (const img of this.bgGrass)
            img.setVisible(false);
        if (this.bgGrass.length) {
            const grassTint = tone([88, 124, 94], [26, 38, 42], [150, 132, 118]);
            const tileW = 24;
            const offGrass = camX * 0.55;
            const firstGrass = Math.floor((visLeft + offGrass) / tileW) - 1;
            const lastGrass = Math.ceil((visRight + offGrass) / tileW) + 1;
            // Wąski cień pod źdźbłami — żeby między nimi nie prześwitywało niebo.
            fg.fillStyle(tone([30, 52, 36], [10, 16, 18], [86, 68, 60]), 1);
            fg.fillRect(visLeft - 40, surfaceY, viewW + 80, 6);
            for (let i = firstGrass; i <= lastGrass; i++) {
                const img = this.bgGrass[((i % this.bgGrass.length) + this.bgGrass.length) % this.bgGrass.length];
                img
                    .setVisible(true)
                    .setPosition(Math.round(i * (tileW - 1) - offGrass), Math.round(surfaceY - 8))
                    .setFlipX(this.bgNoise(i, 2.1) > 0.5)
                    .setTint(grassTint);
            }
        }
        // 6. Kępy trawy i kwiatki przy linii gruntu (paralaksa 0.6).
        this.drawGlowPlants(fg, camX, 0.6, visLeft, visRight, surfaceY - 4, tone([196, 132, 252], [70, 44, 96], [236, 160, 180]), tone([125, 211, 252], [40, 62, 96], [200, 190, 210]), 1, 6.1);
    }
    /** Rysuje pikselowy sprite 1-px z wierszy tekstowych ('P' płatek, 'C' środek). */
    drawPixelSprite(g, x, y, rows, petal, core, alpha) {
        for (let ry = 0; ry < rows.length; ry++) {
            const row = rows[ry];
            let runStart = -1;
            let runColor = 0;
            for (let rx = 0; rx <= row.length; rx++) {
                const ch = rx < row.length ? row[rx] : '.';
                const color = ch === 'P' ? petal : ch === 'C' ? core : 0;
                if (color !== runColor) {
                    if (runColor !== 0 && runStart >= 0) {
                        g.fillStyle(runColor, alpha);
                        g.fillRect(x + runStart, y + ry, rx - runStart, 1);
                    }
                    runStart = rx;
                    runColor = color;
                }
            }
        }
    }
    /** Kępy trawy i kwiatki przy linii gruntu (1-px piksel, bez poświaty). */
    drawGlowPlants(g, camX, parallax, visLeft, visRight, baseY, glowA, glowB, alpha, seed) {
        const off = camX * parallax;
        const daisy = [
            '...PPP...',
            '..PPPPP..',
            '.PPPPPPP.',
            '.PPPCPPP.',
            'PPPCCCPPP',
            '.PPPCPPP.',
            '.PPPPPPP.',
            '..PPPPP..',
            '...PPP...',
        ];
        const tulip = [
            'P.....P',
            'PP...PP',
            'PPP.PPP',
            'PPPCPPP',
            'PPPPPPP',
            '.PPPPP.',
            '..PPP..',
            '...P...',
            '...P...',
        ];
        const bud = [
            '..P..',
            '.PPP.',
            'PPCPP',
            '.PPP.',
            '..P..',
        ];
        const bush = [
            '...PPPP...',
            '..PPPPPP..',
            '.PPPPPPPP.',
            'PPPPPPPPPP',
            '.PPPPPPPP.',
        ];
        // Kępy trawy — gęsto, pojedyncze źdźbła, żeby pas nie był pusty.
        const tuftSpacing = 20;
        const tf = Math.floor((visLeft + off) / tuftSpacing) - 1;
        const tl = Math.ceil((visRight + off) / tuftSpacing) + 1;
        for (let i = tf; i <= tl; i++) {
            const r = this.bgNoise(i, seed + 2.2);
            if (r < 0.18)
                continue;
            const bx = Math.round(i * tuftSpacing - off + (this.bgNoise(i, seed + 4.4) - 0.5) * 12);
            const blades = 2 + Math.floor(r * 3);
            g.fillStyle(0x2f4635, alpha);
            for (let b = 0; b < blades; b++) {
                const bh = 3 + Math.round(this.bgNoise(i * 3 + b, seed + 6.6) * 9);
                const lean = this.bgNoise(i * 5 + b, seed + 8.8) > 0.5 ? 1 : -1;
                g.fillRect(bx + b * 2 - 2, baseY - bh, 1, bh);
                g.fillRect(bx + b * 2 - 2 + lean, baseY - bh - 1, 1, 2);
            }
        }
        // Krzaczki — wypełniają pas między kępami trawy.
        const bushSpacing = 143;
        const bf = Math.floor((visLeft + off) / bushSpacing) - 1;
        const bl = Math.ceil((visRight + off) / bushSpacing) + 1;
        for (let i = bf; i <= bl; i++) {
            if (this.bgNoise(i, seed + 13.7) < 0.3)
                continue;
            const bx = Math.round(i * bushSpacing - off + (this.bgNoise(i, seed + 15.2) - 0.5) * 70);
            g.fillStyle(0x2a4030, alpha);
            g.fillRect(bx, baseY - 3, 1, 3);
            this.drawPixelSprite(g, bx - 5, baseY - 13, bush, 0x35513a, 0x35513a, alpha);
        }
        // Kwiatki — trzy odmiany, wysoko nad linią trawy.
        const spacing = 58;
        const first = Math.floor((visLeft + off) / spacing) - 1;
        const last = Math.ceil((visRight + off) / spacing) + 1;
        for (let i = first; i <= last; i++) {
            if (this.bgNoise(i, seed) < 0.28)
                continue;
            const sx = Math.round(i * spacing - off + (this.bgNoise(i, seed + 3.7) - 0.5) * 34);
            const h = 18 + Math.round(this.bgNoise(i, seed + 7.1) * 12);
            const topY = baseY - h;
            const glow = this.bgNoise(i, seed + 9.1) > 0.55 ? glowB : glowA;
            const core = glow === glowA ? glowB : glowA;
            const kind = this.bgNoise(i, seed + 1.3);
            // łodyga z dwoma listkami
            g.fillStyle(0x334a38, alpha);
            g.fillRect(sx, topY + 6, 1, h - 6);
            g.fillRect(sx - 3, topY + 11, 3, 1);
            g.fillRect(sx + 1, topY + 16, 3, 1);
            if (kind < 0.42) {
                this.drawPixelSprite(g, sx - 4, topY, daisy, glow, core, alpha);
            }
            else if (kind < 0.78) {
                this.drawPixelSprite(g, sx - 3, topY, tulip, glow, core, alpha);
            }
            else {
                this.drawPixelSprite(g, sx - 2, topY + 2, bud, glow, core, alpha);
            }
        }
    }
}
