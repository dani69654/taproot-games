'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

const DEFAULT_STAKE_SATS = 10_000;

export default function Home() {
  const router = useRouter();
  const [gameId, setGameId] = useState('');
  const [stakeSats, setStakeSats] = useState(String(DEFAULT_STAKE_SATS));
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  async function handleCreate() {
    setError('');
    setCreating(true);
    try {
      const sats = Math.round(Number(stakeSats)) || DEFAULT_STAKE_SATS;
      const res = await fetch('/api/games', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stakeSats: sats }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to create game');
      router.push(`/game/${data.gameId}?player=alice`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setCreating(false);
    }
  }

  function handleJoin() {
    setError('');
    const id = gameId.trim();
    if (!id) {
      setError('Inserisci l’ID della partita');
      return;
    }
    router.push(`/game/${id}?player=bob`);
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-stone-950 text-stone-100">
      <h1 className="text-3xl font-bold mb-2">🪙 Coin Flip</h1>
      <p className="text-stone-400 mb-10 text-center max-w-sm">
        Trustless coin flip su Bitcoin (Taproot). Due giocatori: commit, fund, reveal, claim.
      </p>
      <div className="flex flex-col gap-6 w-full max-w-xs">
        <div>
          <label className="block text-stone-400 text-sm mb-1">Scommessa a testa (sats)</label>
          <input
            type="number"
            min={1}
            value={stakeSats}
            onChange={(e) => setStakeSats(e.target.value)}
            className="w-full px-4 py-3 rounded-xl bg-stone-800 border border-stone-600 text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </div>
        <button
          onClick={handleCreate}
          disabled={creating}
          className="px-6 py-3 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 font-medium"
        >
          {creating ? 'Creazione...' : 'Crea partita (Alice)'}
        </button>
        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-stone-600" />
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="bg-stone-950 px-2 text-stone-500">oppure</span>
          </div>
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="ID partita"
            value={gameId}
            onChange={(e) => setGameId(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
            className="flex-1 px-4 py-3 rounded-xl bg-stone-800 border border-stone-600 placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          <button
            onClick={handleJoin}
            className="px-6 py-3 rounded-xl bg-stone-700 hover:bg-stone-600 font-medium"
          >
            Entra (Bob)
          </button>
        </div>
        {error && (
          <p className="text-red-400 text-sm text-center">{error}</p>
        )}
      </div>
      <p className="mt-12 text-stone-500 text-xs text-center max-w-xs">
        Condividi l’ID della partita con l’altro giocatore per farlo entrare.
      </p>
    </div>
  );
}
