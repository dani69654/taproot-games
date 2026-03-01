'use client';

import { useCallback, useEffect, useState, Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import type { GameState } from '@/lib/types';
import {
  createCommitPayload,
  signClaimPsbt,
  type CommitPayload,
} from '@/lib/client-coinflip';
import { refreshWalletBalance } from '@/components/WalletBar';

function GameContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const id = params.id as string;
  const player = (searchParams.get('player') ?? 'alice') as 'alice' | 'bob';

  const [game, setGame] = useState<GameState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [choice, setChoice] = useState<0 | 1 | null>(null);
  const [commitPayload, setCommitPayload] = useState<CommitPayload | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [funding, setFunding] = useState(false);
  const [claiming, setClaiming] = useState(false);

  const fetchGame = useCallback(async () => {
    try {
      const res = await fetch(`/api/games/${id}`);
      if (res.status === 404) {
        setGame(null);
        setError('Partita non trovata');
        return;
      }
      const data = await res.json();
      setGame(data);
      setError('');
    } catch {
      setError('Errore di connessione');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    fetchGame();
    const t = setInterval(fetchGame, 3000);
    return () => clearInterval(t);
  }, [id, fetchGame]);

  async function handleCommit() {
    if (choice === null || !game) return;
    const isAlice = player === 'alice';
    if (isAlice && game.alice) return;
    if (!isAlice && game.bob) return;
    setSubmitting(true);
    setError('');
    try {
      const payload = await createCommitPayload(choice);
      setCommitPayload(payload);
      const res = await fetch(`/api/games/${id}/commit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          player: isAlice ? 'alice' : 'bob',
          publicKey: payload.publicKey,
          commitTesta: payload.commitTesta,
          commitCroce: payload.commitCroce,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Commit fallito');
      setGame(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleFund() {
    setFunding(true);
    setError('');
    try {
      const res = await fetch(`/api/games/${id}/fund`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.details && data.details !== data.error ? `${data.error} — ${data.details}` : (data.error || 'Fund fallito');
        throw new Error(msg);
      }
      setGame(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setFunding(false);
    }
  }

  async function handleReveal() {
    if (!commitPayload || !game) return;
    const isAlice = player === 'alice';
    if (isAlice && game.aliceReveal) return;
    if (!isAlice && game.bobReveal) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch(`/api/games/${id}/reveal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          player: isAlice ? 'alice' : 'bob',
          choice: commitPayload.choice,
          nonce: commitPayload.nonceHex,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Reveal fallito');
      setGame(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleClaim() {
    if (!game || !commitPayload || game.winner === 'draw') return;
    const winnerIsMe = (game.winner === 'A' && player === 'alice') || (game.winner === 'B' && player === 'bob');
    if (!winnerIsMe) return;
    setClaiming(true);
    setError('');
    try {
      let res = await fetch(`/api/games/${id}/claim-psbt`);
      let data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Impossibile ottenere la PSBT');
      const signed = await signClaimPsbt(data.psbtBase64, commitPayload.privateKeyHex, data.signer);
      res = await fetch(`/api/games/${id}/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ psbtBase64: signed }),
      });
      data = await res.json();
      if (!res.ok) throw new Error(data.error ?? data.details ?? 'Claim fallito');
      setGame(data);
      refreshWalletBalance();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setClaiming(false);
    }
  }

  async function handleClaimDraw() {
    if (!game || !commitPayload || game.winner !== 'draw') return;
    setClaiming(true);
    setError('');
    try {
      let res = await fetch(`/api/games/${id}/claim-psbt`);
      let data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Impossibile ottenere la PSBT');
      const signed = await signClaimPsbt(data.psbtBase64, commitPayload.privateKeyHex, data.signer);
      res = await fetch(`/api/games/${id}/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ psbtBase64: signed }),
      });
      data = await res.json();
      if (!res.ok) throw new Error(data.error ?? data.details ?? 'Claim fallito');
      setGame(data);
      if (data.message) {
        setGame((g) => (g ? { ...g, ...data } : null));
      } else {
        setGame(data);
      }
      refreshWalletBalance();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setClaiming(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-950 text-stone-400">
        Caricamento...
      </div>
    );
  }

  if (!game) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-stone-950 text-stone-100">
        <p className="text-red-400 mb-4">{error}</p>
        <a href="/" className="text-amber-500 hover:underline">Torna alla home</a>
      </div>
    );
  }

  const isAlice = player === 'alice';
  const aliceCommitted = !!game.alice;
  const bobCommitted = !!game.bob;
  const needMyCommit = (isAlice && !aliceCommitted) || (!isAlice && !bobCommitted);
  const needMyReveal = game.status === 'funded' && ((isAlice && !game.aliceReveal) || (!isAlice && !game.bobReveal));
  const canFund = game.status === 'commits_done';
  const winnerIsMe = game.winner && game.winner !== 'draw' && ((game.winner === 'A' && isAlice) || (game.winner === 'B' && !isAlice));
  const drawAndICanClaim = game.winner === 'draw' && commitPayload;

  return (
    <div className="min-h-screen p-6 bg-stone-950 text-stone-100 max-w-lg mx-auto">
      <div className="mb-6 flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-xl font-bold">Partita {id}</h1>
        <div className="flex items-center gap-3">
          <span className="text-amber-400 font-mono text-sm">
            Scommessa: {(game.stakeSats ?? 10_000).toLocaleString()} sats a testa
          </span>
          <span className="text-stone-500 text-sm">Tu sei {isAlice ? 'Alice' : 'Bob'}</span>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-900/30 text-red-300 text-sm">
          {error}
        </div>
      )}

      {/* Step 1: Commit */}
      {(game.status === 'waiting_alice' || game.status === 'waiting_bob' || game.status === 'commits_done') && (
        <section className="mb-8">
          <h2 className="text-sm font-semibold text-stone-400 uppercase tracking-wider mb-3">1. Commit</h2>
          {needMyCommit ? (
            <div className="space-y-3">
              <p className="text-stone-400 text-sm">Scegli TESTA o CROCE (l’altro non lo vedrà fino al reveal).</p>
              <div className="flex gap-3">
                <button
                  onClick={() => setChoice(1)}
                  className={`flex-1 py-3 rounded-xl border-2 font-medium ${choice === 1 ? 'border-amber-500 bg-amber-500/20' : 'border-stone-600 hover:border-stone-500'}`}
                >
                  🪙 Testa
                </button>
                <button
                  onClick={() => setChoice(0)}
                  className={`flex-1 py-3 rounded-xl border-2 font-medium ${choice === 0 ? 'border-amber-500 bg-amber-500/20' : 'border-stone-600 hover:border-stone-500'}`}
                >
                  🔵 Croce
                </button>
              </div>
              <button
                onClick={handleCommit}
                disabled={choice === null || submitting}
                className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 font-medium"
              >
                {submitting ? 'Invio...' : 'Invia commit'}
              </button>
            </div>
          ) : (
            <p className="text-stone-500 text-sm">
              {isAlice ? 'Hai già inviato il commit.' : 'Hai già inviato il commit.'}
              {!aliceCommitted && ' In attesa di Alice.'}
              {aliceCommitted && !bobCommitted && ' In attesa di Bob.'}
            </p>
          )}
        </section>
      )}

      {/* Step 2: Fund */}
      {canFund && (
        <section className="mb-8">
          <h2 className="text-sm font-semibold text-stone-400 uppercase tracking-wider mb-3">2. Fonda il contratto</h2>
          <p className="text-stone-400 text-sm mb-3">
            Entrambi hanno committato. Il funding preleva da entrambi i wallet: Alice e Bob devono aver usato «Aggiungi fondi» (regtest).
          </p>
          <button
            onClick={handleFund}
            disabled={funding}
            className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 font-medium"
          >
            {funding ? 'Funding...' : 'Fonda contratto'}
          </button>
        </section>
      )}

      {game.status === 'funded' && game.contract && (
        <section className="mb-8">
          <h2 className="text-sm font-semibold text-stone-400 uppercase tracking-wider mb-3">Contratto finanziato</h2>
          <p className="text-stone-500 text-xs font-mono break-all mb-4">{game.contract.address}</p>
        </section>
      )}

      {/* Step 3: Reveal */}
      {game.status === 'funded' && (
        <section className="mb-8">
          <h2 className="text-sm font-semibold text-stone-400 uppercase tracking-wider mb-3">3. Reveal</h2>
          {needMyReveal ? (
            <div>
              <p className="text-stone-400 text-sm mb-3">Rivela la tua scelta e il nonce (il server verifica il commit).</p>
              <button
                onClick={handleReveal}
                disabled={!commitPayload || submitting}
                className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 font-medium"
              >
                {submitting ? 'Invio...' : 'Rivela'}
              </button>
            </div>
          ) : (
            <p className="text-stone-500 text-sm">
              {game.aliceReveal && game.bobReveal
                ? 'Entrambi hanno rivelato.'
                : isAlice
                  ? 'Hai rivelato. In attesa di Bob.'
                  : 'Hai rivelato. In attesa di Alice.'}
            </p>
          )}
        </section>
      )}

      {/* Result & Claim */}
      {(game.status === 'revealed' || game.status === 'claimed') && game.winner && (
        <section className="mb-8">
          <h2 className="text-sm font-semibold text-stone-400 uppercase tracking-wider mb-3">Risultato</h2>
          <div className="p-4 rounded-xl bg-stone-800/50 mb-4">
            {game.winner === 'draw' ? (
              <p className="text-lg font-semibold">🤝 Pareggio</p>
            ) : (
              <p className="text-lg font-semibold">
                Vincitore: {game.winner === 'A' ? 'Alice' : 'Bob'}
              </p>
            )}
          </div>
          {!game.claimTxid && (
            <>
              {winnerIsMe && (
                <button
                  onClick={handleClaim}
                  disabled={claiming}
                  className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 font-medium mb-3"
                >
                  {claiming ? 'Claim in corso...' : 'Riscuoti (firma e broadcast)'}
                </button>
              )}
              {drawAndICanClaim && (
                <button
                  onClick={handleClaimDraw}
                  disabled={claiming}
                  className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 font-medium"
                >
                  {claiming ? 'Firma...' : 'Firma per il pareggio (Alice poi Bob)'}
                </button>
              )}
            </>
          )}
        </section>
      )}

      {game.claimTxid && (
        <section>
          <p className="text-green-400 font-medium">✅ Contratto riscosso</p>
          <p className="text-stone-500 text-xs font-mono break-all mt-1">{game.claimTxid}</p>
        </section>
      )}

      <div className="mt-10 pt-6 border-t border-stone-800">
        <a href="/" className="text-amber-500 hover:underline text-sm">Torna alla home</a>
      </div>
    </div>
  );
}

export default function GamePage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-stone-950 text-stone-400">Caricamento...</div>}>
      <GameContent />
    </Suspense>
  );
}
