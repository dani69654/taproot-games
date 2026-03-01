'use client';

import * as secp from '@noble/secp256k1';
import { sha256 } from '@noble/hashes/sha256';
import type { Choice } from './types';

// @noble/secp256k1 requires hashes.sha256 (e.g. for PSBT signing)
secp.hashes.sha256 = (msg: Uint8Array) => sha256(msg);
secp.hashes.sha256Async = async (msg: Uint8Array) => sha256(msg);

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const arr = hex.match(/.{1,2}/g) ?? [];
  return new Uint8Array(arr.map((b) => parseInt(b, 16)));
}

export function generateNonceHex(): string {
  const bytes = new Uint8Array(32);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  }
  return bytesToHex(bytes);
}

/** Browser: SHA256(choice || nonce) as hex */
export async function makeCommitHexBrowser(choice: Choice, nonceHex: string): Promise<string> {
  const nonce = hexToBytes(nonceHex);
  const data = new Uint8Array(1 + nonce.length);
  data[0] = choice;
  data.set(nonce, 1);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(hash));
}

export interface CommitPayload {
  publicKey: string;
  commitTesta: string;
  commitCroce: string;
  nonceHex: string;
  choice: Choice;
  privateKeyHex: string;
}

/** Generate keypair (using @noble/secp256k1), nonce, commits. */
export async function createCommitPayload(choice: Choice): Promise<CommitPayload> {
  const privateKey = secp.utils.randomSecretKey();
  const publicKey = secp.getPublicKey(privateKey, true);
  const nonceHex = generateNonceHex();

  const commitTesta = await makeCommitHexBrowser(1, nonceHex);
  const commitCroce = await makeCommitHexBrowser(0, nonceHex);

  return {
    publicKey: bytesToHex(publicKey),
    commitTesta,
    commitCroce,
    nonceHex,
    choice,
    privateKeyHex: bytesToHex(privateKey),
  };
}

/** Sign the claim PSBT in the browser using @noble/secp256k1 (no WASM). */
export async function signClaimPsbt(
  psbtBase64: string,
  privateKeyHex: string,
  signerRole: 'alice' | 'bob' | 'both'
): Promise<string> {
  void signerRole;
  const bitcoin = await import('bitcoinjs-lib');
  const privateKey = hexToBytes(privateKeyHex);
  const publicKey = secp.getPublicKey(privateKey, true);

  const signer = {
    publicKey,
    sign(): Uint8Array {
      throw new Error('Taproot uses signSchnorr only');
    },
    signSchnorr(hash: Uint8Array): Uint8Array {
      return secp.schnorr.sign(hash, privateKey);
    },
  };

  const psbt = bitcoin.Psbt.fromBase64(psbtBase64);
  psbt.signInput(0, signer);
  return psbt.toBase64();
}
