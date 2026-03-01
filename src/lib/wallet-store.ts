import { readFile, writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { createWallet, type WalletKeys } from './wallet-utils';

const DATA_DIR = join(process.cwd(), '.data');
const WALLETS_FILE = join(DATA_DIR, 'wallets.json');

async function load(): Promise<Map<string, WalletKeys>> {
  const wallets = new Map<string, WalletKeys>();
  try {
    const raw = await readFile(WALLETS_FILE, 'utf-8');
    const data = JSON.parse(raw) as Record<string, WalletKeys>;
    for (const [k, v] of Object.entries(data)) wallets.set(k, v);
  } catch {
    // file missing or invalid
  }
  return wallets;
}

async function save(wallets: Map<string, WalletKeys>): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true }).catch(() => {});
  const obj: Record<string, WalletKeys> = {};
  wallets.forEach((v, k) => { obj[k] = v; });
  await writeFile(WALLETS_FILE, JSON.stringify(obj, null, 0), 'utf-8');
}

function generateSessionId(): string {
  return Math.random().toString(36).slice(2, 16) + Date.now().toString(36);
}

export async function getOrCreateWallet(sessionId: string | null): Promise<{ sessionId: string; wallet: WalletKeys }> {
  const wallets = await load();
  if (sessionId) {
    const wallet = wallets.get(sessionId);
    if (wallet) return { sessionId, wallet };
  }
  const newId = generateSessionId();
  const wallet = createWallet();
  wallets.set(newId, wallet);
  await save(wallets);
  return { sessionId: newId, wallet };
}

export async function getWallet(sessionId: string): Promise<WalletKeys | undefined> {
  const wallets = await load();
  return wallets.get(sessionId);
}
