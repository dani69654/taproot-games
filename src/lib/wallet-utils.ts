import * as bitcoin from 'bitcoinjs-lib';
import * as ecc from 'tiny-secp256k1';
import { ECPairFactory } from 'ecpair';
import type { ECPairAPI } from 'ecpair';

bitcoin.initEccLib(ecc);
const ECPair = ECPairFactory(ecc);
const NETWORK = bitcoin.networks.regtest;

export interface WalletKeys {
  address: string;
  privateKeyHex: string;
  publicKeyHex: string;
}

export function createWallet(): WalletKeys {
  const keypair = ECPair.makeRandom({ network: NETWORK });
  const pubkey = keypair.publicKey;
  if (!pubkey) throw new Error('No public key');
  const payment = bitcoin.payments.p2wpkh({ pubkey, network: NETWORK });
  const address = payment.address;
  if (!address) throw new Error('No address');
  const priv = keypair.privateKey;
  if (!priv) throw new Error('No private key');
  return {
    address,
    privateKeyHex: Buffer.from(priv).toString('hex'),
    publicKeyHex: Buffer.from(pubkey).toString('hex'),
  };
}

/** Restituisce una ECPair da privateKeyHex (per firmare tx dal server). */
export function keypairFromPrivateKeyHex(privateKeyHex: string): ReturnType<ECPairAPI['fromPrivateKey']> {
  const keypair = ECPair.fromPrivateKey(Buffer.from(privateKeyHex, 'hex'), { network: NETWORK });
  return keypair;
}
