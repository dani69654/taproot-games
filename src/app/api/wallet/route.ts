import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getOrCreateWallet } from '@/lib/wallet-store';
import { getBalanceForAddress } from '@/lib/rpc';

const COOKIE_NAME = 'wallet_session';
const MAX_AGE = 60 * 60 * 24 * 365; // 1 year

export async function GET() {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(COOKIE_NAME)?.value ?? null;
  const { sessionId: sid, wallet } = await getOrCreateWallet(sessionId);

  let balance = 0;
  try {
    balance = await getBalanceForAddress(wallet.address);
  } catch {
    // regtest non disponibile, balance resta 0
  }

  const res = NextResponse.json({
    address: wallet.address,
    balance,
  });

  if (sid !== sessionId) {
    res.cookies.set(COOKIE_NAME, sid, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: MAX_AGE,
      path: '/',
    });
  }

  return res;
}
