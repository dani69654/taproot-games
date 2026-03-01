import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getGame, updateGame } from '@/lib/store';
import { getOrCreateWallet } from '@/lib/wallet-store';
import type { PlayerCommit } from '@/lib/types';

const COOKIE_NAME = 'wallet_session';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const state = await getGame(id);
  if (!state) {
    return NextResponse.json({ error: 'Game not found' }, { status: 404 });
  }
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(COOKIE_NAME)?.value ?? null;
  const { sessionId: sid, wallet: _wallet } = await getOrCreateWallet(sessionId);

  const body = (await req.json()) as {
    player: 'alice' | 'bob';
    publicKey: string;
    commitTesta: string;
    commitCroce: string;
  };
  const { player, publicKey, commitTesta, commitCroce } = body;
  if (!player || !publicKey || !commitTesta || !commitCroce) {
    return NextResponse.json(
      { error: 'Missing player, publicKey, commitTesta or commitCroce' },
      { status: 400 }
    );
  }
  const commit: PlayerCommit = { publicKey, commitTesta, commitCroce };
  if (player === 'alice') {
    if (state.alice) {
      return NextResponse.json({ error: 'Alice already committed' }, { status: 400 });
    }
    const next = await updateGame(id, {
      alice: commit,
      aliceSessionId: sid,
      status: 'waiting_bob',
    });
    return NextResponse.json(next);
  } else {
    if (state.bob) {
      return NextResponse.json({ error: 'Bob already committed' }, { status: 400 });
    }
    if (!state.alice) {
      return NextResponse.json({ error: 'Alice must commit first' }, { status: 400 });
    }
    const next = await updateGame(id, {
      bob: commit,
      bobSessionId: sid,
      status: 'commits_done',
    });
    return NextResponse.json(next);
  }
}
