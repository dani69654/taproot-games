'use client';

import { useState, useEffect, useCallback } from 'react';

const BALANCE_REFRESH_EVENT = 'wallet-balance-changed';
const POLL_INTERVAL_MS = 30_000; // refresh balance ogni 30s quando il tab è visibile

function shortAddress(addr: string): string {
  if (addr.length <= 14) return addr;
  return `${addr.slice(0, 8)}…${addr.slice(-6)}`;
}

/** Chiamabile da altre parti dell'app (es. dopo un claim) per aggiornare il balance in barra. */
export function refreshWalletBalance(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(BALANCE_REFRESH_EVENT));
  }
}

export default function WalletBar() {
  const [address, setAddress] = useState<string | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [funding, setFunding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchWallet = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch('/api/wallet');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Errore wallet');
      setAddress(data.address ?? null);
      setBalance(typeof data.balance === 'number' ? data.balance : 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Errore');
      setAddress(null);
      setBalance(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWallet();
  }, [fetchWallet]);

  // Ascolta evento da altre pagine (es. dopo claim partita)
  useEffect(() => {
    const onRefresh = () => { fetchWallet(); };
    window.addEventListener(BALANCE_REFRESH_EVENT, onRefresh);
    return () => window.removeEventListener(BALANCE_REFRESH_EVENT, onRefresh);
  }, [fetchWallet]);

  // Refresh periodico quando il tab è visibile
  useEffect(() => {
    if (typeof document === 'undefined') return;
    let interval: ReturnType<typeof setInterval> | null = null;
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchWallet();
        interval = setInterval(fetchWallet, POLL_INTERVAL_MS);
      } else {
        if (interval) clearInterval(interval);
        interval = null;
      }
    };
    if (document.visibilityState === 'visible') {
      interval = setInterval(fetchWallet, POLL_INTERVAL_MS);
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (interval) clearInterval(interval);
    };
  }, [fetchWallet]);

  async function handleFund() {
    setFunding(true);
    setError(null);
    try {
      const res = await fetch('/api/wallet/fund', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? data.details ?? 'Errore');
      await fetchWallet();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Errore faucet');
    } finally {
      setFunding(false);
    }
  }

  if (loading) {
    return (
      <header className="w-full border-b border-stone-700 bg-stone-900/80 px-4 py-3">
        <div className="mx-auto flex max-w-4xl items-center justify-end gap-4 text-sm text-stone-500">
          Caricamento wallet…
        </div>
      </header>
    );
  }

  return (
    <header className="w-full border-b border-stone-700 bg-stone-900/80 px-4 py-3">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-end gap-3 text-sm">
        {address ? (
          <>
            <span className="text-stone-400" title={address}>
              {shortAddress(address)}
            </span>
            <span className="font-mono text-amber-400">
              {balance != null ? `${balance.toFixed(4)} BTC` : '—'}
            </span>
            <button
              type="button"
              onClick={handleFund}
              disabled={funding}
              className="rounded-lg bg-emerald-700 px-3 py-1.5 font-medium text-white hover:bg-emerald-600 disabled:opacity-50"
            >
              {funding ? 'Caricamento…' : 'Aggiungi fondi'}
            </button>
          </>
        ) : (
          <span className="text-stone-500">Nessun wallet</span>
        )}
        {error && (
          <span className="w-full text-right text-red-400 text-xs" role="alert">
            {error}
          </span>
        )}
      </div>
    </header>
  );
}
