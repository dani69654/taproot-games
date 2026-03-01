import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getOrCreateWallet } from '@/lib/wallet-store';
import { rpc, getBalanceForAddress } from '@/lib/rpc';

const COOKIE_NAME = 'wallet_session';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
const DEFAULT_AMOUNT = 0.01; // BTC

export async function POST(req: Request) {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(COOKIE_NAME)?.value ?? null;
  const { sessionId: sid, wallet } = await getOrCreateWallet(sessionId);

  const body = await req.json().catch(() => ({}));
  const amount = typeof body.amount === 'number' && body.amount > 0 ? body.amount : DEFAULT_AMOUNT;

  try {
    await rpc('sendtoaddress', [wallet.address, amount]);
    const mineTo = (await rpc('getnewaddress')) as string;
    await rpc('generatetoaddress', [1, mineTo]);
    const balance = await getBalanceForAddress(wallet.address);
    const res = NextResponse.json({ balance, funded: amount });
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
    const message = e instanceof Error ? e.message : String(e);
    return NextResponse.json(
      { error: 'Faucet non disponibile. Regtest attivo?', details: message },
      { status: 502 }
    );
  }
}
