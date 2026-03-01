import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getGame, updateGame } from '@/lib/store';
import { getOrCreateWallet } from '@/lib/wallet-store';
import { buildClaimPsbt } from '@/lib/bitcoin-claim';

const COOKIE_NAME = 'wallet_session';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const state = await getGame(id);
  if (!state) {
    return NextResponse.json({ error: 'Game not found' }, { status: 404 });
  }
  if (state.status !== 'revealed' || !state.contract || !state.aliceReveal || !state.bobReveal || !state.winner) {
    return NextResponse.json(
      { error: 'Game must be in revealed state with winner' },
      { status: 400 }
    );
  }

  try {
    // For draw: return stored partial PSBT if Bob is signing after Alice
    if (state.winner === 'draw' && state.claimPartialPsbtBase64) {
      return NextResponse.json({
        psbtBase64: state.claimPartialPsbtBase64,
        signer: 'bob',
        destinationAddress: state.claimDestinationAddress,
      });
    }
    // Indirizzo del wallet dell'utente (sessione) così i fondi vanno al vincitore
    const cookieStore = await cookies();
    const sessionId = cookieStore.get(COOKIE_NAME)?.value ?? null;
    const { wallet } = await getOrCreateWallet(sessionId);
    const destinationAddress = wallet.address;
    const { psbt } = buildClaimPsbt(
      state.contract,
      state.winner,
      state.aliceReveal,
      state.bobReveal,
      destinationAddress
    );
    await updateGame(id, { claimDestinationAddress: destinationAddress });
    const signer = state.winner === 'draw' ? 'both' : state.winner === 'A' ? 'alice' : 'bob';
    return NextResponse.json({
      psbtBase64: psbt.toBase64(),
      signer,
      destinationAddress,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: 'Failed to build claim PSBT', details: message },
      { status: 500 }
    );
  }
}
