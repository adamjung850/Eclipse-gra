/**
 * PROJECT: ECLIPSE – THE LOST WORLD
 * Type definitions & Constants
 */
export var BlockId;
(function (BlockId) {
    BlockId[BlockId["AIR"] = 0] = "AIR";
    BlockId[BlockId["DIRT"] = 1] = "DIRT";
    BlockId[BlockId["STONE"] = 2] = "STONE";
    BlockId[BlockId["GRASS"] = 3] = "GRASS";
    BlockId[BlockId["WOOD"] = 4] = "WOOD";
    BlockId[BlockId["LEAVES"] = 5] = "LEAVES";
    BlockId[BlockId["COPPER_ORE"] = 6] = "COPPER_ORE";
    BlockId[BlockId["IRON_ORE"] = 7] = "IRON_ORE";
    BlockId[BlockId["COAL_ORE"] = 8] = "COAL_ORE";
    BlockId[BlockId["GOLD_ORE"] = 9] = "GOLD_ORE";
    BlockId[BlockId["CRYSTAL_ORE"] = 10] = "CRYSTAL_ORE";
    BlockId[BlockId["BRICK"] = 11] = "BRICK";
    BlockId[BlockId["PLANK"] = 12] = "PLANK";
    BlockId[BlockId["GLASS"] = 13] = "GLASS";
    BlockId[BlockId["OBSIDIAN"] = 14] = "OBSIDIAN";
    BlockId[BlockId["BEDROCK"] = 15] = "BEDROCK";
    BlockId[BlockId["DIRT_WALL"] = 16] = "DIRT_WALL";
    BlockId[BlockId["STONE_WALL"] = 17] = "STONE_WALL";
    BlockId[BlockId["WOOD_WALL"] = 18] = "WOOD_WALL";
    BlockId[BlockId["TORCH"] = 19] = "TORCH";
    BlockId[BlockId["WORKBENCH"] = 20] = "WORKBENCH";
    BlockId[BlockId["FURNACE"] = 21] = "FURNACE";
    BlockId[BlockId["ANVIL"] = 22] = "ANVIL";
    BlockId[BlockId["DIAMOND_ORE"] = 23] = "DIAMOND_ORE";
    BlockId[BlockId["SAPLING"] = 24] = "SAPLING";
    BlockId[BlockId["TREE_ROOT"] = 25] = "TREE_ROOT";
    BlockId[BlockId["TREE_BRANCH_L"] = 26] = "TREE_BRANCH_L";
    BlockId[BlockId["TREE_BRANCH_R"] = 27] = "TREE_BRANCH_R";
    // Etap 4: New Biome Blocks
    BlockId[BlockId["SNOW"] = 28] = "SNOW";
    BlockId[BlockId["ICE"] = 29] = "ICE";
    BlockId[BlockId["SAND"] = 30] = "SAND";
    BlockId[BlockId["SANDSTONE"] = 31] = "SANDSTONE";
    BlockId[BlockId["DARK_GRASS"] = 32] = "DARK_GRASS";
    BlockId[BlockId["DARK_DIRT"] = 33] = "DARK_DIRT";
    BlockId[BlockId["DARK_WOOD"] = 34] = "DARK_WOOD";
    BlockId[BlockId["DARK_LEAVES"] = 35] = "DARK_LEAVES";
    BlockId[BlockId["MOSSY_STONE"] = 36] = "MOSSY_STONE";
    BlockId[BlockId["CACTUS"] = 37] = "CACTUS";
    BlockId[BlockId["CRYSTAL_BLOCK"] = 38] = "CRYSTAL_BLOCK";
    BlockId[BlockId["CRYSTAL_WALL"] = 39] = "CRYSTAL_WALL";
    BlockId[BlockId["HELLSTONE"] = 40] = "HELLSTONE";
    BlockId[BlockId["ASH_BLOCK"] = 41] = "ASH_BLOCK";
    BlockId[BlockId["LAVA_ROCK"] = 42] = "LAVA_ROCK";
    BlockId[BlockId["VOID_STONE"] = 43] = "VOID_STONE";
    BlockId[BlockId["VOID_CRYSTAL"] = 44] = "VOID_CRYSTAL";
    BlockId[BlockId["CHEST"] = 45] = "CHEST";
    BlockId[BlockId["PALM_WOOD"] = 46] = "PALM_WOOD";
    BlockId[BlockId["ARMORER_TABLE"] = 47] = "ARMORER_TABLE";
})(BlockId || (BlockId = {}));
export var BiomeId;
(function (BiomeId) {
    BiomeId["GREENLANDS"] = "greenlands";
    BiomeId["DARK_FOREST"] = "dark_forest";
    BiomeId["DESERT"] = "desert";
    BiomeId["FROZEN_PEAKS"] = "frozen_peaks";
    BiomeId["UNDERGROUND"] = "underground";
    BiomeId["CRYSTAL_CAVES"] = "crystal_caves";
    BiomeId["NETHER"] = "nether";
    BiomeId["THE_VOID"] = "the_void";
})(BiomeId || (BiomeId = {}));
export var ItemRarity;
(function (ItemRarity) {
    ItemRarity["COMMON"] = "Zwyk\u0142y";
    ItemRarity["UNCOMMON"] = "Niezwyk\u0142y";
    ItemRarity["RARE"] = "Rzadki";
    ItemRarity["EPIC"] = "Epicki";
    ItemRarity["LEGENDARY"] = "Legendarny";
    ItemRarity["MYTHICAL"] = "Mityczny";
    ItemRarity["DIVINE"] = "Boski";
})(ItemRarity || (ItemRarity = {}));
export var ItemCategory;
(function (ItemCategory) {
    ItemCategory["WEAPON"] = "Bro\u0144";
    ItemCategory["ARMOR"] = "Pancerz";
    ItemCategory["ACCESSORY"] = "Akcesorium";
    ItemCategory["TOOL"] = "Narz\u0119dzie";
    ItemCategory["BLOCK"] = "Blok";
    ItemCategory["WALL"] = "\u015Aciana";
    ItemCategory["CONSUMABLE"] = "U\u017Cytkowy";
    ItemCategory["MATERIAL"] = "Materia\u0142";
})(ItemCategory || (ItemCategory = {}));
export var EquipSlotType;
(function (EquipSlotType) {
    EquipSlotType["HELMET"] = "helmet";
    EquipSlotType["CHEST"] = "chest";
    EquipSlotType["LEGS"] = "legs";
    EquipSlotType["BOOTS"] = "boots";
    EquipSlotType["RING_1"] = "ring1";
    EquipSlotType["RING_2"] = "ring2";
    EquipSlotType["AMULET"] = "amulet";
    EquipSlotType["CAPE"] = "cape";
    EquipSlotType["OFFHAND"] = "offhand";
})(EquipSlotType || (EquipSlotType = {}));
export var CraftingStation;
(function (CraftingStation) {
    CraftingStation["HAND"] = "hand";
    CraftingStation["WORKBENCH"] = "workbench";
    CraftingStation["FURNACE"] = "furnace";
    CraftingStation["ANVIL"] = "anvil";
    CraftingStation["ARMORER_TABLE"] = "armorer_table";
    CraftingStation["ALCHEMY"] = "alchemy";
})(CraftingStation || (CraftingStation = {}));
export const GAME_CONSTANTS = {
    TILE_SIZE: 24,
    CHUNK_WIDTH: 32,
    WORLD_WIDTH: 500,
    WORLD_HEIGHT: 240,
    SURFACE_HEIGHT: 55,
    CAVERN_DEPTH: 105,
    CRYSTAL_DEPTH: 145,
    NETHER_DEPTH: 190,
    VOID_DEPTH: 226,
    BEDROCK_DEPTH: 234,
    GRAVITY: 980,
    PLAYER_SPEED: 210,
    PLAYER_JUMP_VELOCITY: -370,
    PLAYER_REACH_TILES: 6.5,
    HOTBAR_SLOTS: 9,
    BACKPACK_SLOTS: 36, // 4 rows x 9 columns
    TOTAL_INVENTORY_SLOTS: 45 // 9 hotbar + 36 backpack
};
export const RARITY_COLORS = {
    [ItemRarity.COMMON]: '#e2e8f0', // Bright clean slate
    [ItemRarity.UNCOMMON]: '#22c55e', // Emerald Green
    [ItemRarity.RARE]: '#38bdf8', // Cyan Blue
    [ItemRarity.EPIC]: '#a855f7', // Amethyst Purple
    [ItemRarity.LEGENDARY]: '#f59e0b', // Golden Amber
    [ItemRarity.MYTHICAL]: '#ef4444', // Crimson Red
    [ItemRarity.DIVINE]: '#f43f5e' // Celestial Pink/Red
};
