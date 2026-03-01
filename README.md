# Coin Flip — Next.js

Gioco **trustless** testa/croce per due giocatori, basato sul contratto Taproot nella cartella `basic/src/coinflip`.

## Flusso

1. **Alice** crea la partita e condivide l’ID con **Bob**.
2. **Commit**: Alice e Bob scelgono in segreto Testa o Croce, generano chiave + nonce nel browser e inviano solo i commit (chiave pubblica + hash).
3. **Fund**: qualcuno (o il server) finanzia l’indirizzo del contratto su Bitcoin regtest.
4. **Reveal**: entrambi rivelano scelta e nonce; il server verifica contro i commit e determina il vincitore.
5. **Claim**: il vincitore (o entrambi in caso di pareggio) firma la PSBT nel browser e il server finalizza e fa il broadcast della transazione.

## Avvio

```bash
npm install
npm run dev
```

Apri [http://localhost:3000](http://localhost:3000).

## Fund e Claim (Bitcoin regtest)

Per **Fonda contratto** e **Riscuoti** il backend chiama Bitcoin Core in regtest. Imposta (opzionale):

- `BITCOIN_RPC_URL` (default: `http://127.0.0.1:18443`)
- `BITCOIN_RPC_USER` (default: `user`)
- `BITCOIN_RPC_PASS` (default: `password`)

Se Bitcoin Core non è in esecuzione, i pulsanti “Fonda contratto” e “Riscuoti” restituiranno errore; il resto del flusso (commit, reveal) funziona comunque.

## Struttura

- **Frontend**: `src/app/page.tsx` (home), `src/app/game/[id]/page.tsx` (stanza di gioco).
- **API**: `src/app/api/games/` (crea, commit, fund, reveal, claim-psbt, claim).
- **Logica**: `src/lib/` (tipi, store in-memory, contratto Taproot, claim, logica commit/verify/winner, client per keypair/commit/firma nel browser).

La logica del contratto (script, foglie, timeout) è la stessa di `basic/src/coinflip` (1_fund.ts, 2_reveal.ts).
