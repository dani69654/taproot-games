import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getOrCreateWallet } from '@/lib/wallet-store';
import { getBalanceForAddress } from '@/lib/rpc';

const COOKIE_NAME = 'wallet_session';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export async function GET() {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(COOKIE_NAME)?.value ?? null;
  const { sessionId: sid, wallet } = await getOrCreateWallet(sessionId);
  try {
    const balance = await getBalanceForAddress(wallet.address);
    const res = NextResponse.json({ balance });
    if (sid !== sessionId) {
      res.cookies.set(COOKIE_NAME, sid, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: COOKIE_MAX_AGE,
        path: '/',
      });
    }
    return res;
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'RPC error' },
      { status: 502 }
    );
  }
}
