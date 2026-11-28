import { CraftingStation, EquipSlotType, GAME_CONSTANTS, ItemCategory } from '../types/index.js';
import { getActiveCharacterConfig } from '../types/CharacterConfig.js';
import { ITEM_REGISTRY } from '../world/ItemTypes.js';
import { BLOCK_DEFINITIONS } from '../world/BlockTypes.js';
export class Player extends Phaser.Physics.Arcade.Sprite {
    characterName = getActiveCharacterConfig().name || 'Wędrowiec';
    // Base Stats
    baseHp = 100;
    baseMana = 50;
    hp = 100;
    maxHp = 100;
    mana = 50;
    maxMana = 50;
    defense = 0;
    speedBonus = 0;
    critChance = 0.05;
    level = 1;
    xp = 0;
    maxXp = 100;
    // Inventory: 45 slots (0..8 = Hotbar, 9..44 = Backpack)
    inventory = [];
    selectedSlot = 0;
    // Equipment slots
    equipment = {
        [EquipSlotType.HELMET]: { item: null, count: 0 },
        [EquipSlotType.CHEST]: { item: null, count: 0 },
        [EquipSlotType.LEGS]: { item: null, count: 0 },
        [EquipSlotType.BOOTS]: { item: null, count: 0 },
        [EquipSlotType.RING_1]: { item: null, count: 0 },
        [EquipSlotType.RING_2]: { item: null, count: 0 },
        [EquipSlotType.AMULET]: { item: null, count: 0 },
        [EquipSlotType.CAPE]: { item: null, count: 0 },
        [EquipSlotType.OFFHAND]: { item: null, count: 0 }
    };
    // Movement & Jump State
    isGrounded = false;
    coyoteTimer = 0;
    jumpBufferTimer = 0;
    isFacingLeft = false;
    // Combat State
    invulnerabilityTimer = 0;
    spawnX = 0;
    spawnY = 0;
    // Arm & Tool Visual
    toolSprite;
    // Przedmiot w drugiej ręce (trzymany stale, bez zamachu)
    offhandSprite;
    isSwinging = false;
    swingProgress = 0;
    // Cios pustą ręką — animujemy własną rękę postaci (klatki player_punch_*), bez osobnej ikony
    isPunching = false;
    punchProgress = 0;
    constructor(scene, x, y) {
        super(scene, x, y, 'player_idle');
        this.spawnX = x;
        this.spawnY = y;
        scene.add.existing(this);
        scene.physics.add.existing(this);
        this.setDepth(20);
        this.initPhysics();
        this.initInventory();
        this.initToolVisual();
        this.initAnimations();
        this.recalculateStats();
    }
    initPhysics() {
        if (this.body) {
            this.body.setSize(16, 36);
            this.body.setOffset(6, 6);
            this.body.setGravityY(GAME_CONSTANTS.GRAVITY);
            this.setCollideWorldBounds(true);
        }
    }
    initInventory() {
        // 45 slots total: 9 hotbar + 36 backpack (all empty on spawn - pure survival progression)
        for (let i = 0; i < GAME_CONSTANTS.TOTAL_INVENTORY_SLOTS; i++) {
            this.inventory.push({ item: null, count: 0 });
        }
    }
    initToolVisual() {
        this.toolSprite = this.scene.add.sprite(this.x, this.y, 'icon_pickaxe');
        this.toolSprite.setOrigin(0.2, 0.8);
        this.toolSprite.setDepth(22);
        this.toolSprite.setVisible(false);
        this.offhandSprite = this.scene.add.sprite(this.x, this.y, 'icon_pickaxe');
        this.offhandSprite.setOrigin(0.2, 0.8);
        // Za plecami postaci (niżej niż sprite gracza, wyżej niż kafle)
        this.offhandSprite.setDepth(19);
        this.offhandSprite.setVisible(false);
    }
    getOffhandItem() {
        return this.equipment[EquipSlotType.OFFHAND]?.item ?? null;
    }
    initAnimations() {
        if (!this.scene.anims.exists('player_walk')) {
            this.scene.anims.create({
                key: 'player_walk',
                frames: [
                    { key: 'player_walk_0' },
                    { key: 'player_walk_1' },
                    { key: 'player_walk_2' },
                    { key: 'player_walk_3' }
                ],
                frameRate: 8,
                repeat: -1
            });
        }
    }
    recalculateStats() {
        let bonusDefense = 0;
        let bonusHp = 0;
        let bonusMana = 0;
        let bonusSpeed = 0;
        let bonusCrit = 0.05;
        for (const slotKey of Object.keys(this.equipment)) {
            const slot = this.equipment[slotKey];
            if (slot && slot.item) {
                if (slot.item.defense)
                    bonusDefense += slot.item.defense;
                if (slot.item.hpBonus)
                    bonusHp += slot.item.hpBonus;
                if (slot.item.manaBonus)
                    bonusMana += slot.item.manaBonus;
                if (slot.item.speedBonus)
                    bonusSpeed += slot.item.speedBonus;
                if (slot.item.critChance)
                    bonusCrit += slot.item.critChance;
            }
        }
        this.defense = bonusDefense;
        this.speedBonus = bonusSpeed;
        this.critChance = bonusCrit;
        this.maxHp = this.baseHp + bonusHp;
        this.maxMana = this.baseMana + bonusMana;
        this.hp = Math.min(this.hp, this.maxHp);
        this.mana = Math.min(this.mana, this.maxMana);
    }
    getSelectedItem() {
        const slot = this.inventory[this.selectedSlot];
        return slot ? slot.item : null;
    }
    getSelectedItemCount() {
        const slot = this.inventory[this.selectedSlot];
        return slot ? slot.count : 0;
    }
    consumeSelectedItem(amount = 1) {
        const slot = this.inventory[this.selectedSlot];
        if (!slot || !slot.item || slot.count < amount)
            return false;
        slot.count -= amount;
        if (slot.count <= 0) {
            slot.item = null;
            slot.count = 0;
        }
        return true;
    }
    hasItem(itemId, amount = 1) {
        let total = 0;
        for (const slot of this.inventory) {
            if (slot.item && slot.item.id === itemId) {
                total += slot.count;
                if (total >= amount)
                    return true;
            }
        }
        return false;
    }
    consumeItem(itemId, amount = 1) {
        if (!this.hasItem(itemId, amount))
            return false;
        let remaining = amount;
        for (const slot of this.inventory) {
            if (slot.item && slot.item.id === itemId) {
                const take = Math.min(remaining, slot.count);
                slot.count -= take;
                remaining -= take;
                if (slot.count <= 0) {
                    slot.item = null;
                    slot.count = 0;
                }
                if (remaining <= 0)
                    break;
            }
        }
        return true;
    }
    addItem(itemId, amount = 1) {
        const itemData = ITEM_REGISTRY[itemId];
        if (!itemData)
            return false;
        // 1. Stack into existing slots
        for (const slot of this.inventory) {
            if (slot.item && slot.item.id === itemId && slot.count < slot.item.maxStack) {
                const canAdd = Math.min(amount, slot.item.maxStack - slot.count);
                slot.count += canAdd;
                amount -= canAdd;
                if (amount <= 0)
                    return true;
            }
        }
        // 2. Insert into first empty slot
        for (const slot of this.inventory) {
            if (!slot.item) {
                slot.item = itemData;
                slot.count = amount;
                return true;
            }
        }
        return false; // Inventory full
    }
    equipItem(fromInventoryIndex) {
        const slot = this.inventory[fromInventoryIndex];
        if (!slot || !slot.item || !slot.item.equipSlot)
            return false;
        const equipTarget = slot.item.equipSlot;
        const currentEquip = this.equipment[equipTarget];
        // Swap items
        const itemToEquip = slot.item;
        slot.item = currentEquip.item;
        slot.count = currentEquip.item ? 1 : 0;
        currentEquip.item = itemToEquip;
        currentEquip.count = 1;
        this.recalculateStats();
        return true;
    }
    unequipItem(equipSlot) {
        const equip = this.equipment[equipSlot];
        if (!equip || !equip.item)
            return false;
        // Find free inventory slot
        for (const slot of this.inventory) {
            if (!slot.item) {
                slot.item = equip.item;
                slot.count = 1;
                equip.item = null;
                equip.count = 0;
                this.recalculateStats();
                return true;
            }
        }
        return false; // Inventory full
    }
    useConsumable(slotIndex) {
        const slot = this.inventory[slotIndex];
        if (!slot || !slot.item || slot.item.category !== ItemCategory.CONSUMABLE)
            return false;
        let used = false;
        if (slot.item.healAmount && this.hp < this.maxHp) {
            this.hp = Math.min(this.maxHp, this.hp + slot.item.healAmount);
            used = true;
        }
        if (slot.item.manaHealAmount && this.mana < this.maxMana) {
            this.mana = Math.min(this.maxMana, this.mana + slot.item.manaHealAmount);
            used = true;
        }
        if (slot.item.speedBonus) {
            this.speedBonus += slot.item.speedBonus;
            this.scene.time.delayedCall(60000, () => {
                this.speedBonus = Math.max(0, this.speedBonus - (slot.item?.speedBonus || 0));
            });
            used = true;
        }
        if (used) {
            slot.count -= 1;
            if (slot.count <= 0) {
                slot.item = null;
                slot.count = 0;
            }
        }
        return used;
    }
    getNearbyStations(worldManager) {
        const stations = new Set();
        stations.add(CraftingStation.HAND);
        const T = GAME_CONSTANTS.TILE_SIZE;
        const playerTileX = Math.floor(this.x / T);
        const playerTileY = Math.floor(this.y / T);
        const radius = 5; // 5 tiles radius
        for (let x = playerTileX - radius; x <= playerTileX + radius; x++) {
            for (let y = playerTileY - radius; y <= playerTileY + radius; y++) {
                const blockId = worldManager.getBlock(x, y);
                const def = BLOCK_DEFINITIONS[blockId];
                if (def && def.isStation) {
                    stations.add(def.isStation);
                }
            }
        }
        return stations;
    }
    triggerToolSwing(targetWorldX, targetWorldY) {
        this.isSwinging = true;
        this.swingProgress = 0;
        const item = this.getSelectedItem();
        if (item) {
            this.toolSprite.setTexture(item.iconTexture);
            this.toolSprite.setVisible(true);
            this.isPunching = false;
        }
        else {
            // Pusta ręka: zamach własnej ręki postaci, tej samej co na sprite'cie
            this.toolSprite.setVisible(false);
            this.isPunching = true;
            this.punchProgress = 0;
        }
    }
    updatePlayer(delta, moveLeft, moveRight, jumpPressed, jumpHeld) {
        const body = this.body;
        if (!body)
            return;
        this.isGrounded = body.blocked.down || body.touching.down;
        if (this.isGrounded) {
            this.coyoteTimer = 120;
        }
        else if (this.coyoteTimer > 0) {
            this.coyoteTimer -= delta;
        }
        if (jumpPressed) {
            this.jumpBufferTimer = 120;
        }
        else if (this.jumpBufferTimer > 0) {
            this.jumpBufferTimer -= delta;
        }
        const currentSpeed = GAME_CONSTANTS.PLAYER_SPEED * (1 + this.speedBonus);
        if (moveLeft) {
            body.setVelocityX(-currentSpeed);
            this.isFacingLeft = true;
            this.setFlipX(true);
        }
        else if (moveRight) {
            body.setVelocityX(currentSpeed);
            this.isFacingLeft = false;
            this.setFlipX(false);
        }
        else {
            body.setVelocityX(0);
        }
        // Auto-step 1 bloku (24px) bez skakania i bez zwalniania — płynne wejście po pojedynczym stopniu
        const wm = this.scene.worldManager;
        if (wm && this.isGrounded && body.velocity.y >= 0 && (moveLeft || moveRight)) {
            const T = GAME_CONSTANTS.TILE_SIZE;
            const dir = moveLeft ? -1 : 1;
            const probeX = dir < 0 ? body.left - 3 : body.right + 3;
            const stepTileX = Math.floor(probeX / T);
            const curTileX = Math.floor((body.left + body.right) * 0.5 / T);
            if (stepTileX !== curTileX || (moveLeft && body.blocked.left) || (moveRight && body.blocked.right)) {
                const feetTileY = Math.floor((body.bottom - 2) / T);
                const curLeftTileX = Math.floor((body.left + 2) / T);
                const curRightTileX = Math.floor((body.right - 2) / T);
                const headTileY = Math.floor((body.top + 2) / T);
                const stepSolid = wm.isSolid(stepTileX, feetTileY);
                const above1Free = !wm.isSolid(stepTileX, feetTileY - 1);
                const above2Free = !wm.isSolid(stepTileX, feetTileY - 2);
                let headClear = true;
                for (let tx = curLeftTileX; tx <= curRightTileX; tx++) {
                    if (wm.isSolid(tx, headTileY - 1))
                        headClear = false;
                }
                if (stepSolid && above1Free && above2Free && headClear) {
                    const targetBottomY = feetTileY * T - 0.1;
                    const bottomOffset = body.bottom - this.y;
                    this.y = targetBottomY - bottomOffset;
                    this.x += dir * 2;
                    body.position.y = targetBottomY - body.height;
                    body.position.x += dir * 2;
                    body.prev.y = body.position.y;
                    body.prev.x = body.position.x;
                    body.setVelocityX(dir * currentSpeed);
                    body.setVelocityY(0);
                    body.blocked.down = true;
                    this.isGrounded = true;
                }
            }
        }
        if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
            body.setVelocityY(GAME_CONSTANTS.PLAYER_JUMP_VELOCITY);
            this.jumpBufferTimer = 0;
            this.coyoteTimer = 0;
        }
        if (!jumpHeld && body.velocity.y < -100) {
            body.setVelocityY(body.velocity.y * 0.75);
        }
        if (this.isPunching) {
            // Cios pustą ręką: własna klatka postaci (zamach -> wyprowadzenie)
            this.stop();
            this.setTexture(this.punchProgress < 0.35 ? 'player_punch_0' : 'player_punch_1');
        }
        else if (!this.isGrounded) {
            this.setTexture('player_jump');
        }
        else if (moveLeft || moveRight) {
            if (this.anims.currentAnim?.key !== 'player_walk' || !this.anims.isPlaying) {
                this.play('player_walk');
            }
        }
        else {
            this.stop();
            this.setTexture('player_idle');
        }
        // Invulnerability visual flashing
        if (this.invulnerabilityTimer > 0) {
            this.invulnerabilityTimer -= delta;
            const flicker = Math.floor(this.invulnerabilityTimer / 70) % 2 === 0;
            this.setAlpha(flicker ? 0.35 : 0.85);
            this.setTint(0xff6666);
        }
        else {
            this.setAlpha(1);
            this.clearTint();
        }
        this.updateToolVisual(delta);
        this.updateOffhandVisual();
    }
    /** Przedmiot z drugiej ręki — stale widoczny przy postaci, po przeciwnej stronie niż narzędzie. */
    updateOffhandVisual() {
        const item = this.getOffhandItem();
        if (!item) {
            this.offhandSprite.setVisible(false);
            return;
        }
        const offX = this.isFacingLeft ? 6 : -6;
        this.offhandSprite.setTexture(item.iconTexture);
        this.offhandSprite.setPosition(this.x + offX, this.y + 2);
        this.offhandSprite.setFlipX(!this.isFacingLeft);
        this.offhandSprite.setVisible(true);
    }
    takeDamage(amount, knockbackX = 0, knockbackY = -180) {
        if (this.invulnerabilityTimer > 0) {
            return { tookDamage: false, damageDealt: 0, isDead: false };
        }
        const defenseReduction = Math.floor(this.defense * 0.5);
        const finalDamage = Math.max(1, amount - defenseReduction);
        this.hp = Math.max(0, this.hp - finalDamage);
        this.invulnerabilityTimer = 650; // 650ms invulnerability frames
        const body = this.body;
        if (body) {
            body.setVelocityX(knockbackX);
            body.setVelocityY(knockbackY);
        }
        const isDead = this.hp <= 0;
        return { tookDamage: true, damageDealt: finalDamage, isDead };
    }
    respawn() {
        this.hp = this.maxHp;
        this.mana = this.maxMana;
        this.setPosition(this.spawnX, this.spawnY);
        const body = this.body;
        if (body) {
            body.setVelocity(0, 0);
        }
        this.invulnerabilityTimer = 1600; // grace period after respawn
    }
    gainXp(amount) {
        this.xp += amount;
        let leveledUp = false;
        while (this.xp >= this.maxXp) {
            this.xp -= this.maxXp;
            this.level += 1;
            this.maxXp = Math.floor(this.maxXp * 1.4);
            this.baseHp += 15;
            this.baseMana += 10;
            this.hp = this.maxHp;
            this.mana = this.maxMana;
            this.recalculateStats();
            leveledUp = true;
        }
        return leveledUp;
    }
    updateToolVisual(delta) {
        if (this.isPunching) {
            this.punchProgress += delta * 0.007;
            if (this.punchProgress >= 1) {
                this.isPunching = false;
                this.punchProgress = 0;
            }
        }
        if (!this.toolSprite.visible)
            return;
        const handOffsetX = this.isFacingLeft ? -6 : 6;
        const handOffsetY = 2;
        this.toolSprite.setPosition(this.x + handOffsetX, this.y + handOffsetY);
        this.toolSprite.setFlipX(this.isFacingLeft);
        if (this.isSwinging) {
            this.swingProgress += delta * 0.008;
            const baseAngle = this.isFacingLeft ? -135 : 45;
            const swingArc = Math.sin(this.swingProgress * Math.PI) * 70;
            this.toolSprite.setAngle(baseAngle + (this.isFacingLeft ? -swingArc : swingArc));
            if (this.swingProgress >= 1) {
                this.isSwinging = false;
                this.toolSprite.setVisible(false);
            }
        }
        else {
            this.toolSprite.setVisible(false);
        }
    }
    destroy(fromScene) {
        if (this.toolSprite) {
            this.toolSprite.destroy();
        }
        if (this.offhandSprite) {
            this.offhandSprite.destroy();
        }
        super.destroy(fromScene);
    }
}
