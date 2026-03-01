import { NextResponse } from 'next/server';
import { getGame, updateGame } from '@/lib/store';
import { verifyCommit, determineWinner } from '@/lib/game-logic';
import type { PlayerReveal } from '@/lib/types';
import type { Winner, GameStatus } from '@/lib/types';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const state = await getGame(id);
  if (!state) {
    return NextResponse.json({ error: 'Game not found' }, { status: 404 });
  }
  if (state.status !== 'funded' || !state.alice || !state.bob) {
    return NextResponse.json(
      { error: 'Game must be funded and both must have committed' },
      { status: 400 }
    );
  }

  const body = (await req.json()) as {
    player: 'alice' | 'bob';
    choice: 0 | 1;
    nonce: string;
  };
  const { player, choice, nonce } = body;
  if (player === undefined || choice === undefined || nonce === undefined) {
    return NextResponse.json(
      { error: 'Missing player, choice or nonce' },
      { status: 400 }
    );
  }

  const commit = player === 'alice' ? state.alice : state.bob;
  const commitHex = choice === 1 ? commit.commitTesta : commit.commitCroce;
  if (!(await verifyCommit(commitHex, choice, nonce))) {
    return NextResponse.json({ error: 'Reveal does not match commit' }, { status: 400 });
  }

  const reveal: PlayerReveal = { choice, nonce };
  let aliceReveal = state.aliceReveal;
  let bobReveal = state.bobReveal;
  if (player === 'alice') {
    if (aliceReveal) {
      return NextResponse.json({ error: 'Alice already revealed' }, { status: 400 });
    }
    aliceReveal = reveal;
  } else {
    if (bobReveal) {
      return NextResponse.json({ error: 'Bob already revealed' }, { status: 400 });
    }
    bobReveal = reveal;
  }

  let winner: Winner | undefined;
  let status: GameStatus = state.status;
  if (aliceReveal && bobReveal) {
    winner = determineWinner(aliceReveal.choice, bobReveal.choice);
    status = 'revealed';
  }

  const next = await updateGame(id, {
    aliceReveal,
    bobReveal,
    winner,
    status,
  });
  return NextResponse.json(next);
}
