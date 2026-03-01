import * as bitcoin from 'bitcoinjs-lib';
import * as ecc from 'tiny-secp256k1';
import type { ContractInfo } from './types';
import type { PlayerReveal } from './types';
import type { Winner } from './types';
import { rpc } from './rpc';

bitcoin.initEccLib(ecc);

import { witnessStackToScriptWitness } from 'bitcoinjs-lib/src/psbt/psbtutils';
import { Taptree } from 'bitcoinjs-lib/src/types';

const NETWORK = bitcoin.networks.regtest;
const FEE_SATS = 500;

function buf(hex: string): Buffer {
  return Buffer.from(hex, 'hex');
}

export function buildClaimPsbt(
  contract: ContractInfo,
  winner: Winner,
  aliceReveal: PlayerReveal,
  bobReveal: PlayerReveal,
  destinationAddress: string
): { psbt: bitcoin.Psbt; winnerScript: Buffer; controlBlock: Buffer; preimageA: Buffer; preimageB: Buffer } {
  const scriptAliceWins = buf(contract.scriptAliceWins);
  const scriptBobWins = buf(contract.scriptBobWins);
  const scriptDrawTT = buf(contract.scriptDrawTT);
  const scriptDrawCC = buf(contract.scriptDrawCC);
  const scriptTimeoutAlice = buf(contract.scriptTimeoutAlice);
  const scriptTimeoutBob = buf(contract.scriptTimeoutBob);
  const internalKey = buf(contract.internalKey);

  const scriptTree: Taptree = [
    [{ output: scriptAliceWins }, { output: scriptBobWins }],
    [
      [{ output: scriptDrawTT }, { output: scriptDrawCC }],
      [{ output: scriptTimeoutAlice }, { output: scriptTimeoutBob }],
    ],
  ];

  const nonceA = buf(aliceReveal.nonce);
  const nonceB = buf(bobReveal.nonce);
  const choiceA = aliceReveal.choice;
  const choiceB = bobReveal.choice;

  let winnerScript: Buffer;
  const preimageA = Buffer.concat([Buffer.from([choiceA]), nonceA]);
  const preimageB = Buffer.concat([Buffer.from([choiceB]), nonceB]);

  if (winner === 'A') {
    winnerScript = scriptAliceWins;
  } else if (winner === 'B') {
    winnerScript = scriptBobWins;
  } else {
    winnerScript = choiceA === 1 ? scriptDrawTT : scriptDrawCC;
  }

  const p2trWinner = bitcoin.payments.p2tr({
    internalPubkey: internalKey,
    scriptTree,
    redeem: { output: winnerScript, redeemVersion: 0xc0 },
    network: NETWORK,
  });
  const controlBlock = Buffer.from(p2trWinner.witness![p2trWinner.witness!.length - 1]);

  const psbt = new bitcoin.Psbt({ network: NETWORK });
  psbt.addInput({
    hash: contract.txid,
    index: contract.vout,
    witnessUtxo: {
      value: BigInt(contract.valueSats),
      script: new Uint8Array(buf(contract.scriptPubKey)),
    },
    tapLeafScript: [
      {
        leafVersion: 0xc0,
        script: new Uint8Array(winnerScript),
        controlBlock: new Uint8Array(controlBlock),
      },
    ],
  });

  psbt.addOutput({
    address: destinationAddress,
    value: BigInt(contract.valueSats - FEE_SATS),
  });

  return { psbt, winnerScript, controlBlock, preimageA, preimageB };
}

export async function finalizeAndBroadcast(
  psbtBase64: string,
  contract: ContractInfo,
  winner: Winner,
  aliceReveal: PlayerReveal,
  bobReveal: PlayerReveal,
  destinationAddress: string
): Promise<string> {
  const { winnerScript, controlBlock, preimageA, preimageB } = buildClaimPsbt(
    contract,
    winner,
    aliceReveal,
    bobReveal,
    destinationAddress
  );

  const signedPsbt = bitcoin.Psbt.fromBase64(psbtBase64);
  const input = signedPsbt.data.inputs[0];
  const sigs = input.tapScriptSig ?? [];

  if (winner === 'draw') {
    if (sigs.length < 2) throw new Error('Draw requires both signatures');
    signedPsbt.finalizeInput(0, () => ({
      finalScriptWitness: witnessStackToScriptWitness([
        sigs[0].signature,
        sigs[1].signature,
        preimageB,
        preimageA,
        winnerScript,
        controlBlock,
      ]),
    }));
  } else {
    if (sigs.length < 1) throw new Error('Missing winner signature');
    signedPsbt.finalizeInput(0, () => ({
      finalScriptWitness: witnessStackToScriptWitness([
        sigs[0].signature,
        preimageB,
        preimageA,
        winnerScript,
        controlBlock,
      ]),
    }));
  }

  const tx = signedPsbt.extractTransaction(true);
  const txid = (await rpc('sendrawtransaction', [tx.toHex()])) as string;
  const walletAddress = (await rpc('getnewaddress')) as string;
  await rpc('generatetoaddress', [1, walletAddress]);
  return txid;
}

export async function getClaimDestinationAddress(): Promise<string> {
  return (await rpc('getnewaddress')) as string;
}
