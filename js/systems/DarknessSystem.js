import { GAME_CONSTANTS } from '../types/index.js';
/**
 * DarknessSystem manages subterranean fog-of-war and dynamic lighting.
 *
 * Rules:
 * - On the surface, the player sees sky, trees, and grass.
 * - Beneath the grass, the first dirt block is visible in daylight.
 * - From the 2nd dirt block downward, a mega-smooth vertical gradient smoothly transitions
 *   from daylight (alpha 0.0) into PITCH BLACK (alpha 1.0) — underground is invisible.
 * - Only light sources expose the caves; the player has no aura of their own:
 *   - A torch held in hand (~230px radius).
 *   - Placed torches (~180px radius).
 *   - Vormak boss glowing cyan neon joints (~100px radius).
 * - The daylight gradient is anchored to the terrain height from the generator — NOT to the
 *   editable surface cache — so digging a shaft never leaves an unshadowed column behind.
 * - Night: a soft blue overlay (driven by the day/night cycle) dims the world like Minecraft
 *   instead of turning the surface into pure black.
 * - Renders directly in world coordinates on a single Graphics layer, maintaining 100%
 *   pixel alignment across all camera zooms (1.5x) and viewports.
 */
export class DarknessSystem {
    scene;
    worldManager;
    player;
    darknessGraphic;
    extraLightPos = null;
    /** 0 = dzień, 1 = głęboka noc (ustawiane z DayNightSystem w GameScene). */
    nightFactor = 0;
    nightOverlay;
    constructor(scene, worldManager, player) {
        this.scene = scene;
        this.worldManager = worldManager;
        this.player = player;
        this.darknessGraphic = scene.add.graphics();
        // Depth: 16 (Above world tiles and tree branches, but below player tool, combat float text and UI)
        this.darknessGraphic.setDepth(16);
        // Nocne przyciemnienie świata — jedna płachta w przestrzeni ekranu, tuż pod mrokiem podziemi.
        // Dzięki temu noc jest widoczna (jak w Minecrafcie), a nie czarna dziura.
        const W = scene.scale.width;
        const H = scene.scale.height;
        this.nightOverlay = scene.add.rectangle(W / 2, H / 2, Math.max(W, H) * 4, Math.max(W, H) * 4, 0x081226, 0);
        this.nightOverlay.setScrollFactor(0);
        this.nightOverlay.setDepth(15.9);
    }
    update() {
        this.darknessGraphic.clear();
        // Nocne przyciemnienie: łagodny, chłodny półmrok zamiast czerni.
        const nightAlpha = Math.max(0, Math.min(1, this.nightFactor)) * 0.40;
        this.nightOverlay.setAlpha(nightAlpha);
        this.nightOverlay.setVisible(nightAlpha > 0.005);
        const cam = this.scene.cameras.main;
        const T = GAME_CONSTANTS.TILE_SIZE; // 24
        // Visible tile bounds in world coordinates (respecting camera zoom and viewport; X is infinite)
        const minX = Math.floor(cam.worldView.x / T);
        const maxX = Math.ceil((cam.worldView.x + cam.worldView.width) / T);
        const minY = Math.max(0, Math.floor(cam.worldView.y / T));
        const maxY = Math.min(GAME_CONSTANTS.WORLD_HEIGHT - 1, Math.ceil((cam.worldView.y + cam.worldView.height) / T) + 1);
        const playerX = this.player.x;
        const playerY = this.player.y;
        // Gracz nie ma własnej aury światła — podziemia odsłania tylko trzymana lub postawiona pochodnia.
        // Pochodnia w drugiej ręce też świeci, więc można kopać z pochodnią w lewej dłoni.
        const activeItem = this.player.getSelectedItem();
        const offhandItem = this.player.getOffhandItem();
        const isHoldingTorch = activeItem?.id === 'torch' || offhandItem?.id === 'torch';
        const playerRadius = isHoldingTorch ? 230 : 0;
        const playerRadiusSq = playerRadius * playerRadius;
        // Placed torches in visible area
        const torchPositions = [];
        const torchRadius = 180;
        const torchRadiusSq = torchRadius * torchRadius;
        this.worldManager.placedTorches.forEach(({ x: tx, y: ty }) => {
            if (tx >= minX - 8 && tx <= maxX + 8 && ty >= minY - 8 && ty <= maxY + 8) {
                torchPositions.push({ x: tx * T + T / 2, y: ty * T + T / 2 });
            }
        });
        const gloomColor = 0x000000; // Całkowita czerń podziemi
        const maxGloomAlpha = 1.0; // Alpha 1.0 = kamień jest kompletnie niewidoczny
        const gradHeight = 144; // ~6 blocks smooth vertical transition (144px)
        for (let x = minX; x <= maxX; x++) {
            // Wysokość terenu z generatora: kopanie/stawianie bloków nie może przesuwać granicy mroku,
            // bo wtedy cała wykopana kolumna zostawała odsłonięta (jasny pas w czerni).
            const surfaceY = this.worldManager.getTerrainSurfaceY(x);
            // Surface (block 0: grass) and Block 1 (first dirt block) remain daylight-visible.
            // The mega-smooth transition begins at the 2nd dirt block: surfaceY + 2
            const gradStartWorldY = (surfaceY + 2) * T;
            const gradEndWorldY = gradStartWorldY + gradHeight;
            const colWorldX = x * T;
            const colCenterX = colWorldX + T / 2;
            // Check if any light source affects this column
            let colHasLight = false;
            if (playerRadius > 0 && Math.abs(colCenterX - playerX) < playerRadius + T) {
                colHasLight = true;
            }
            if (!colHasLight && this.extraLightPos && Math.abs(colCenterX - this.extraLightPos.x) < this.extraLightPos.radius + T) {
                colHasLight = true;
            }
            if (!colHasLight) {
                for (let i = 0; i < torchPositions.length; i++) {
                    if (Math.abs(colCenterX - torchPositions[i].x) < torchRadius + T) {
                        colHasLight = true;
                        break;
                    }
                }
            }
            const colBottomWorldY = (maxY + 1) * T;
            if (!colHasLight) {
                // Fast path: No lights in this column!
                // 1. Smooth linear GPU gradient from 0.0 alpha to 0.86 alpha
                if (gradEndWorldY > cam.worldView.y && gradStartWorldY < cam.worldView.y + cam.worldView.height) {
                    this.darknessGraphic.fillGradientStyle(gloomColor, gloomColor, gloomColor, gloomColor, 0.0, 0.0, maxGloomAlpha, maxGloomAlpha);
                    this.darknessGraphic.fillRect(colWorldX, gradStartWorldY, T + 0.5, gradHeight);
                }
                // 2. Uniform subterranean dark gloom below the gradient
                if (gradEndWorldY < colBottomWorldY) {
                    const solidStartY = Math.max(gradEndWorldY, Math.floor(cam.worldView.y));
                    const solidHeight = colBottomWorldY - solidStartY;
                    if (solidHeight > 0) {
                        this.darknessGraphic.fillStyle(gloomColor, maxGloomAlpha);
                        this.darknessGraphic.fillRect(colWorldX, solidStartY, T + 0.5, solidHeight);
                    }
                }
            }
            else {
                // Light-affected column: calculate smooth radial lighting per tile in world space
                const startTileY = Math.max(minY, surfaceY + 2);
                for (let y = startTileY; y <= maxY; y++) {
                    const worldY = y * T + T / 2;
                    // 1. Base ambient darkness from smooth gradient
                    let ambientDarkness;
                    if (worldY < gradStartWorldY) {
                        ambientDarkness = 0;
                    }
                    else if (worldY < gradEndWorldY) {
                        const progress = (worldY - gradStartWorldY) / gradHeight;
                        ambientDarkness = progress * maxGloomAlpha;
                    }
                    else {
                        ambientDarkness = maxGloomAlpha;
                    }
                    let darkness = ambientDarkness;
                    // 2. Light of a torch held in hand (nothing when the hand is empty)
                    if (playerRadius > 0) {
                        const pdx = colCenterX - playerX;
                        const pdy = worldY - playerY;
                        const pdistSq = pdx * pdx + pdy * pdy;
                        if (pdistSq < playerRadiusSq) {
                            const factor = 1.0 - Math.sqrt(pdistSq) / playerRadius;
                            const light = factor * factor; // Smooth quadratic falloff
                            darkness = Math.max(0, darkness - light * 1.05);
                        }
                    }
                    // 2b. Extra camera/intro ascending light aura
                    if (this.extraLightPos && this.extraLightPos.radius > 1) {
                        const edx = colCenterX - this.extraLightPos.x;
                        const edy = worldY - this.extraLightPos.y;
                        const edistSq = edx * edx + edy * edy;
                        const er = this.extraLightPos.radius;
                        if (edistSq < er * er) {
                            const factor = 1.0 - Math.sqrt(edistSq) / er;
                            const light = factor * factor;
                            darkness = Math.max(0, darkness - light * 0.92);
                        }
                    }
                    // 3. Placed torches
                    for (let i = 0; i < torchPositions.length; i++) {
                        const tdx = colCenterX - torchPositions[i].x;
                        const tdy = worldY - torchPositions[i].y;
                        const tdistSq = tdx * tdx + tdy * tdy;
                        if (tdistSq < torchRadiusSq) {
                            const factor = 1.0 - Math.sqrt(tdistSq) / torchRadius;
                            const light = factor * factor * 1.15;
                            darkness = Math.max(0, darkness - light * 0.95);
                        }
                    }
                    if (darkness > 0.02) {
                        this.darknessGraphic.fillStyle(gloomColor, darkness);
                        this.darknessGraphic.fillRect(colWorldX, y * T, T + 0.5, T + 0.5);
                    }
                }
            }
        }
    }
    destroy() {
        this.darknessGraphic.destroy();
        this.nightOverlay.destroy();
    }
}
