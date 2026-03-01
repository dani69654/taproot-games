import { NextResponse } from 'next/server';
import { getGame, updateGame } from '@/lib/store';
import { getWallet } from '@/lib/wallet-store';
import { buildContract } from '@/lib/bitcoin-contract';
import { rpc, getUnspentsForAddress } from '@/lib/rpc';
import { buildAndSignFundingTx } from '@/lib/fund-from-wallets';

const DEFAULT_STAKE_SATS = 10_000;

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const state = await getGame(id);
  if (!state) {
    return NextResponse.json({ error: 'Game not found' }, { status: 404 });
  }
  if (state.status !== 'commits_done' || !state.alice || !state.bob) {
    return NextResponse.json(
      { error: 'Both players must commit first' },
      { status: 400 }
    );
  }
  const aliceSessionId = state.aliceSessionId;
  const bobSessionId = state.bobSessionId;
  if (!aliceSessionId || !bobSessionId) {
    return NextResponse.json(
      { error: 'Funding richiede che entrambi i giocatori abbiano un wallet. Ricrea la partita.' },
      { status: 400 }
    );
  }

  const [aliceWallet, bobWallet] = await Promise.all([
    getWallet(aliceSessionId),
    getWallet(bobSessionId),
  ]);
  if (!aliceWallet || !bobWallet) {
    return NextResponse.json(
      { error: 'Wallet di Alice o Bob non trovati. Ricarica la pagina e riprova.' },
      { status: 400 }
    );
  }

  const stakeSats = state.stakeSats ?? DEFAULT_STAKE_SATS;

  try {
    // Bitcoin Core permette una sola scantxoutset alla volta: eseguire in sequenza
    const aliceUnspents = await getUnspentsForAddress(aliceWallet.address);
    const bobUnspents = await getUnspentsForAddress(bobWallet.address);

    const contract = buildContract(state.alice, state.bob);
    const txHex = buildAndSignFundingTx(
      contract.address,
      stakeSats,
      {
        unspents: aliceUnspents,
        privateKeyHex: aliceWallet.privateKeyHex,
        address: aliceWallet.address,
      },
      {
        unspents: bobUnspents,
        privateKeyHex: bobWallet.privateKeyHex,
        address: bobWallet.address,
      }
    );

    const txid = (await rpc('sendrawtransaction', [txHex])) as string;
    const walletAddress = (await rpc('getnewaddress')) as string;
    await rpc('generatetoaddress', [1, walletAddress]);

    const totalPotSats = stakeSats * 2;
    const contractInfo = {
      address: contract.address,
      scriptPubKey: contract.scriptPubKey,
      internalKey: contract.internalKey,
      scriptAliceWins: contract.scriptAliceWins,
      scriptBobWins: contract.scriptBobWins,
      scriptDrawTT: contract.scriptDrawTT,
      scriptDrawCC: contract.scriptDrawCC,
      scriptTimeoutAlice: contract.scriptTimeoutAlice,
      scriptTimeoutBob: contract.scriptTimeoutBob,
      txid,
      vout: 0,
      valueSats: totalPotSats,
      timeoutBlocks: contract.timeoutBlocks,
    };

    const next = await updateGame(id, {
      status: 'funded',
      contract: contractInfo,
    });
    return NextResponse.json(next);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const isUserMessage = typeof message === 'string' && (
      message.includes('non ha abbastanza fondi') ||
      message.includes('Ricrea la partita') ||
      message.includes('Wallet')
    );
    return NextResponse.json(
      {
        error: isUserMessage ? message : 'Funding fallito. Assicurati che entrambi abbiano fondi (Aggiungi fondi) e che regtest sia attivo.',
        details: message,
      },
      { status: 502 }
    );
  }
}
