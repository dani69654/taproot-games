import { NextResponse } from 'next/server';
import { getGame, updateGame } from '@/lib/store';
import { finalizeAndBroadcast } from '@/lib/bitcoin-claim';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const state = await getGame(id);
  if (!state) {
    return NextResponse.json({ error: 'Game not found' }, { status: 404 });
  }
  if (state.status !== 'revealed' || !state.contract || !state.aliceReveal || !state.bobReveal || !state.winner) {
    return NextResponse.json(
      { error: 'Game must be in revealed state' },
      { status: 400 }
    );
  }
  const dest = state.claimDestinationAddress;
  if (!dest) {
    return NextResponse.json(
      { error: 'Call GET /claim-psbt first to get the PSBT' },
      { status: 400 }
    );
  }

  const body = (await req.json()) as { psbtBase64: string };
  if (!body.psbtBase64) {
    return NextResponse.json({ error: 'Missing psbtBase64' }, { status: 400 });
  }

  try {
    if (state.winner === 'draw' && !state.claimPartialPsbtBase64) {
      await updateGame(id, { claimPartialPsbtBase64: body.psbtBase64 });
      const next = await getGame(id);
      return NextResponse.json({ ...next, message: 'Alice signed. Bob must sign now.' });
    }
    const txid = await finalizeAndBroadcast(
      body.psbtBase64,
      state.contract,
      state.winner,
      state.aliceReveal,
      state.bobReveal,
      dest
    );
    await updateGame(id, { status: 'claimed', claimTxid: txid });
    const next = await getGame(id);
    return NextResponse.json(next);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: 'Claim failed', details: message },
      { status: 502 }
    );
  }
}
