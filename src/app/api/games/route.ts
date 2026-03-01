import { NextResponse } from 'next/server';
import { createGame } from '@/lib/store';

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const stakeSats = typeof body.stakeSats === 'number' && body.stakeSats > 0
    ? Math.round(body.stakeSats)
    : undefined;
  const state = await createGame(stakeSats != null ? { stakeSats } : undefined);
  return NextResponse.json({ gameId: state.id, status: state.status, stakeSats: state.stakeSats });
}
