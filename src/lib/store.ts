import { readFile, writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import type { GameState } from './types';

const DEFAULT_STAKE_SATS = 10_000;
const DATA_DIR = join(process.cwd(), '.data');
const GAMES_FILE = join(DATA_DIR, 'games.json');

async function load(): Promise<Map<string, GameState>> {
  const games = new Map<string, GameState>();
  try {
    const raw = await readFile(GAMES_FILE, 'utf-8');
    const data = JSON.parse(raw) as Record<string, GameState>;
    for (const [k, v] of Object.entries(data)) games.set(k, v);
  } catch {
    // file missing or invalid
  }
  return games;
}

async function save(games: Map<string, GameState>): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true }).catch(() => {});
  const obj: Record<string, GameState> = {};
  games.forEach((v, k) => { obj[k] = v; });
  await writeFile(GAMES_FILE, JSON.stringify(obj, null, 0), 'utf-8');
}

function generateId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export async function createGame(opts?: { stakeSats?: number }): Promise<GameState> {
  const games = await load();
  const stakeSats = opts?.stakeSats ?? DEFAULT_STAKE_SATS;
  const id = generateId();
  const state: GameState = {
    id,
    status: 'waiting_alice',
    stakeSats,
    createdAt: Date.now(),
  };
  games.set(id, state);
  await save(games);
  return state;
}

export async function getGame(id: string): Promise<GameState | undefined> {
  const games = await load();
  return games.get(id);
}

export async function updateGame(id: string, update: Partial<GameState>): Promise<GameState | undefined> {
  const games = await load();
  const state = games.get(id);
  if (!state) return undefined;
  const next = { ...state, ...update };
  games.set(id, next);
  await save(games);
  return next;
}
