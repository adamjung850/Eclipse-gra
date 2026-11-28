import { BootScene } from './scenes/BootScene.js';
import { AccountScene } from './scenes/AccountScene.js';
import { CharacterCreatorScene } from './scenes/CharacterCreatorScene.js';
import { IntroScene } from './scenes/IntroScene.js';
import { MainMenuScene } from './scenes/MainMenuScene.js';
import { GameScene } from './scenes/GameScene.js';
import { UIScene } from './scenes/UIScene.js';
export function createGame() {
    let targetFps = 60;
    let forceSetTimeOut = false;
    try {
        const savedFps = localStorage.getItem('delveria_fps');
        if (savedFps === 'unlimited') {
            targetFps = 999;
            forceSetTimeOut = false;
        }
        else if (savedFps) {
            const parsed = parseInt(savedFps, 10);
            if (!Number.isNaN(parsed) && parsed >= 30) {
                targetFps = parsed;
            }
        }
    }
    catch {
        // Ignore storage errors
    }
    const config = {
        type: Phaser.AUTO,
        parent: 'game-container',
        width: window.innerWidth,
        height: window.innerHeight,
        pixelArt: true,
        roundPixels: true,
        fps: {
            target: targetFps,
            forceSetTimeOut,
        },
        scale: {
            mode: Phaser.Scale.RESIZE,
            autoCenter: Phaser.Scale.CENTER_BOTH
        },
        physics: {
            default: 'arcade',
            arcade: {
                gravity: { x: 0, y: 0 },
                debug: false
            }
        },
        scene: [BootScene, AccountScene, CharacterCreatorScene, IntroScene, MainMenuScene, GameScene, UIScene]
    };
    return new Phaser.Game(config);
}
// Right mouse button is a game input (e.g. opening chests), so the native
// browser/WebView context menu must never appear.
window.addEventListener('contextmenu', (event) => {
    event.preventDefault();
}, { capture: true });
// Keep the webview from starting a native image drag on the canvas.
window.addEventListener('dragstart', (event) => {
    event.preventDefault();
});
// Auto-boot on load
window.addEventListener('DOMContentLoaded', () => {
    window.game = createGame();
});
