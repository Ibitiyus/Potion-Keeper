import { neutralBatch } from '../alchemy/batches.ts';
import { newAlchemy } from '../alchemy/brewing.ts';
import type { AlchemyProgress } from '../alchemy/brewing.ts';
import { integer, itemById, record, recipeById } from '../alchemy/catalog.ts';
import { BAG_SIZE, CHEST_SIZE, validStack } from '../alchemy/inventory.ts';
import type { Point } from '../model.ts';
import { newTrade, validTrade, type TradeState } from './trade.ts';
import { validResearch } from '../alchemy/mastery.ts';
import { newProgression, validProgression } from '../alchemy/progression.ts';

interface WorldSave {
  day: number;
  minute: number;
  position: Point;
  gold: number;
  volume: number;
  objects: Record<string, number>;
}

export interface LegacySave extends WorldSave { version: 1 }
export interface Save extends WorldSave {
  version: 5;
  trade: TradeState;
  revision: number;
  alchemy: AlchemyProgress;
}

function validWorld(value: Record<string, unknown>): boolean {
  const { position, minute, volume, objects } = value;
  return integer(value.day, 1) && integer(value.gold, 0)
    && typeof minute === 'number' && minute >= 0 && minute < 1440
    && typeof volume === 'number' && volume >= 0 && volume <= 1
    && record(position) && Number.isFinite(position.x) && Number.isFinite(position.y)
    && record(objects) && Object.values(objects).every(n => integer(n, 0));
}

function validSlots(value: unknown, length: number): boolean {
  return Array.isArray(value) && value.length === length && [...value].every(stack => stack === null || validStack(stack));
}

function validAlchemy(value: unknown, chestSize = CHEST_SIZE): value is AlchemyProgress {
  if (!record(value) || !validSlots(value.bag, BAG_SIZE) || !validSlots(value.chest, chestSize)
    || !Array.isArray(value.discovered) || new Set(value.discovered).size !== value.discovered.length
    || ![...value.discovered].every(id => recipeById.has(id)) || !record(value.properties) || !record(value.stats) || !validResearch(value)) return false;
  return Object.entries(value.properties).every(([id, list]) => {
    const hidden = itemById.get(id)?.traits.hidden;
    return Boolean(hidden && Array.isArray(list) && [...list].every(property => hidden.includes(property)));
  }) && Object.entries(value.stats).every(([id, stats]) =>
    itemById.get(id)?.category === 'potion' && record(stats) && integer(stats.count, 1) && integer(stats.best, 0, 100));
}

type PreviousSave = Omit<Save, 'version' | 'trade'> & { version: 2 | 3 };
type V4Save = Omit<Save,'version'> & { version:4 };

export function validSave(value: unknown): value is Save | LegacySave | PreviousSave | V4Save {
  if (!record(value) || !validWorld(value)) return false;
  if (value.version === 1) return true;
  if (!integer(value.revision, 1)) return false;
  if (value.version === 2 || value.version === 3) return validAlchemy(value.alchemy);
  if ((value.version !== 4 && value.version !== 5) || !validTrade(value.trade) || value.trade.day !== value.day) return false;
  return validAlchemy(value.alchemy, CHEST_SIZE * (value.trade.upgrades.includes('chest') ? 2 : 1)) && (value.version===4 || validProgression(value.alchemy.progression));
}

/**
 * Stage 4.1 stored ingredient-only portions (without the base) and physical
 * inventory addresses in recipe histories. Those addresses are not part of a
 * recipe and are stale after consumption. Keep the actual formula, actions,
 * preparation steps, quality, mastery and the player's inventories intact.
 * Only legacy snapshots are normalized; current-format corruption is rejected.
 */
function normalizeLegacyProfiles(value: unknown): unknown {
  if (!record(value) || ![2, 3, 4].includes(Number(value.version)) || !record(value.alchemy)) return value;
  const alchemy = { ...value.alchemy };
  const cleanInput = (input: unknown): unknown => {
    if (!record(input)) return input;
    const { portions: _portions, sources: _sources, ...formula } = input;
    return formula;
  };
  if (record(alchemy.profiles)) {
    alchemy.profiles = Object.fromEntries(Object.entries(alchemy.profiles).map(([id,input]) => [id,cleanInput(input)]));
  }
  if (record(alchemy.variations)) {
    alchemy.variations = Object.fromEntries(Object.entries(alchemy.variations).map(([id,variant]) =>
      [id,record(variant) ? { ...variant, input: cleanInput(variant.input) } : variant]));
  }
  return { ...value, alchemy };
}

export function migrateSave(value: unknown): Save | undefined {
  if (value === undefined) return;
  value = normalizeLegacyProfiles(value);
  if (!validSave(value)) throw new Error('Сохранение повреждено или имеет неизвестную версию');
  if (value.version === 5) return value;
  if (value.version === 4) return {...value,version:5,alchemy:{...value.alchemy,progression:newProgression(true)}};
  const trade = newTrade(value.day, value.gold);
  if (value.version === 1) return { ...value, version: 5, revision: 0, alchemy: newAlchemy(), trade };
  const migrateSlots = (slots: AlchemyProgress['bag']) => slots.map(stack =>
    stack && itemById.get(stack.id)?.category === 'ingredient' && !stack.batch
      ? { ...stack, batch: { ...neutralBatch } } : stack);
  return { ...value, version: 5, trade, alchemy: { ...value.alchemy,
    bag: migrateSlots(value.alchemy.bag), chest: migrateSlots(value.alchemy.chest), progression:newProgression(true) } };
}
