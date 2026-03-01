import type { Choice, Winner } from './types';

export function determineWinner(choiceA: Choice, choiceB: Choice): Winner {
  if (choiceA === choiceB) return 'draw';
  if (choiceA === 1 && choiceB === 0) return 'A';
  return 'B';
}

/** Verify that commit === SHA256(choice || nonce). Recomputes and compares. */
export async function verifyCommit(
  commitHex: string,
  choice: Choice,
  nonceHex: string
): Promise<boolean> {
  const expected = await makeCommitHex(choice, nonceHex);
  return commitHex.toLowerCase() === expected.toLowerCase();
}

/** SHA256(choice || nonce) as hex - for server-side verification (Node crypto). */
export async function makeCommitHex(choice: Choice, nonceHex: string): Promise<string> {
  const nodeCrypto = await import('crypto');
  const nonce = Buffer.from(nonceHex, 'hex');
  const data = Buffer.concat([Buffer.from([choice]), nonce]);
  return nodeCrypto.createHash('sha256').update(data).digest('hex');
}
