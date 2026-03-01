const RPC_URL = process.env.BITCOIN_RPC_URL ?? 'http://127.0.0.1:18443';
const RPC_USER = process.env.BITCOIN_RPC_USER ?? 'user';
const RPC_PASS = process.env.BITCOIN_RPC_PASS ?? 'password';

export async function rpc(method: string, params: unknown[] = []): Promise<unknown> {
  const auth = Buffer.from(`${RPC_USER}:${RPC_PASS}`).toString('base64');
  const response = await fetch(RPC_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${auth}`,
    },
    body: JSON.stringify({
      jsonrpc: '1.0',
      id: 'coinflip-app',
      method,
      params,
    }),
  });
  const data = (await response.json()) as { result?: unknown; error?: { message: string } };
  if (data.error) {
    throw new Error(`Bitcoin RPC: ${data.error.message ?? JSON.stringify(data.error)}`);
  }
  return data.result;
}

/** Returns total unspent amount for address (in BTC). */
export async function getBalanceForAddress(address: string): Promise<number> {
  const result = (await rpc('scantxoutset', ['start', [`addr(${address})`]])) as {
    total_amount?: number;
  };
  return result?.total_amount ?? 0;
}

export interface UnspentOutput {
  txid: string;
  vout: number;
  scriptPubKey: string;
  amount: number; // BTC
}

/** Returns unspent outputs for address (for building transactions). */
export async function getUnspentsForAddress(address: string): Promise<UnspentOutput[]> {
  const result = (await rpc('scantxoutset', ['start', [`addr(${address})`]])) as {
    unspents?: Array<{ txid: string; vout: number; scriptPubKey: string; amount: number }>;
  };
  return result?.unspents ?? [];
}
