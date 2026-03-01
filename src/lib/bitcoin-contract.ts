import * as bitcoin from 'bitcoinjs-lib';
import * as ecc from 'tiny-secp256k1';
import type { PlayerCommit } from './types';
import type { Taptree } from 'bitcoinjs-lib/src/types';

bitcoin.initEccLib(ecc);

const TIMEOUT_BLOCKS = 10;

function buf(hex: string): Buffer {
  return Buffer.from(hex, 'hex');
}

export function buildContract(alice: PlayerCommit, bob: PlayerCommit) {
  const alicePubkey = buf(alice.publicKey).length === 33 ? buf(alice.publicKey).slice(1) : buf(alice.publicKey);
  const bobPubkey = buf(bob.publicKey).length === 33 ? buf(bob.publicKey).slice(1) : buf(bob.publicKey);
  const commitA_testa = buf(alice.commitTesta);
  const commitA_croce = buf(alice.commitCroce);
  const commitB_testa = buf(bob.commitTesta);
  const commitB_croce = buf(bob.commitCroce);

  const scriptAliceWins = bitcoin.script.compile([
    bitcoin.opcodes.OP_SHA256,
    commitA_testa,
    bitcoin.opcodes.OP_EQUALVERIFY,
    bitcoin.opcodes.OP_SHA256,
    commitB_croce,
    bitcoin.opcodes.OP_EQUALVERIFY,
    alicePubkey,
    bitcoin.opcodes.OP_CHECKSIG,
  ]);

  const scriptBobWins = bitcoin.script.compile([
    bitcoin.opcodes.OP_SHA256,
    commitA_croce,
    bitcoin.opcodes.OP_EQUALVERIFY,
    bitcoin.opcodes.OP_SHA256,
    commitB_testa,
    bitcoin.opcodes.OP_EQUALVERIFY,
    bobPubkey,
    bitcoin.opcodes.OP_CHECKSIG,
  ]);

  const scriptDrawTT = bitcoin.script.compile([
    bitcoin.opcodes.OP_SHA256,
    commitA_testa,
    bitcoin.opcodes.OP_EQUALVERIFY,
    bitcoin.opcodes.OP_SHA256,
    commitB_testa,
    bitcoin.opcodes.OP_EQUALVERIFY,
    alicePubkey,
    bitcoin.opcodes.OP_CHECKSIGVERIFY,
    bobPubkey,
    bitcoin.opcodes.OP_CHECKSIG,
  ]);

  const scriptDrawCC = bitcoin.script.compile([
    bitcoin.opcodes.OP_SHA256,
    commitA_croce,
    bitcoin.opcodes.OP_EQUALVERIFY,
    bitcoin.opcodes.OP_SHA256,
    commitB_croce,
    bitcoin.opcodes.OP_EQUALVERIFY,
    alicePubkey,
    bitcoin.opcodes.OP_CHECKSIGVERIFY,
    bobPubkey,
    bitcoin.opcodes.OP_CHECKSIG,
  ]);

  const scriptTimeoutAlice = bitcoin.script.compile([
    bitcoin.script.number.encode(TIMEOUT_BLOCKS),
    bitcoin.opcodes.OP_CHECKSEQUENCEVERIFY,
    bitcoin.opcodes.OP_DROP,
    alicePubkey,
    bitcoin.opcodes.OP_CHECKSIG,
  ]);

  const scriptTimeoutBob = bitcoin.script.compile([
    bitcoin.script.number.encode(TIMEOUT_BLOCKS),
    bitcoin.opcodes.OP_CHECKSEQUENCEVERIFY,
    bitcoin.opcodes.OP_DROP,
    bobPubkey,
    bitcoin.opcodes.OP_CHECKSIG,
  ]);

  const scriptTree: Taptree = [
    [{ output: scriptAliceWins }, { output: scriptBobWins }],
    [
      [{ output: scriptDrawTT }, { output: scriptDrawCC }],
      [{ output: scriptTimeoutAlice }, { output: scriptTimeoutBob }],
    ],
  ];

  const internalKey = alicePubkey;
  const network = bitcoin.networks.regtest;
  const p2tr = bitcoin.payments.p2tr({
    internalPubkey: internalKey,
    scriptTree,
    network,
  });

  const toHex = (b: Uint8Array | Buffer) => Buffer.from(b).toString('hex');
  return {
    address: p2tr.address!,
    scriptPubKey: toHex(p2tr.output!),
    internalKey: toHex(internalKey),
    scriptAliceWins: toHex(scriptAliceWins),
    scriptBobWins: toHex(scriptBobWins),
    scriptDrawTT: toHex(scriptDrawTT),
    scriptDrawCC: toHex(scriptDrawCC),
    scriptTimeoutAlice: toHex(scriptTimeoutAlice),
    scriptTimeoutBob: toHex(scriptTimeoutBob),
    scriptTree,
    p2tr,
    timeoutBlocks: TIMEOUT_BLOCKS,
  };
}
