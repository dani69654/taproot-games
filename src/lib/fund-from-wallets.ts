import * as bitcoin from 'bitcoinjs-lib';
import * as ecc from 'tiny-secp256k1';
import type { UnspentOutput } from './rpc';
import { keypairFromPrivateKeyHex } from './wallet-utils';

bitcoin.initEccLib(ecc);
const NETWORK = bitcoin.networks.regtest;

const FEE_SATS = 500;

/** Seleziona UTXOs che sommano almeno targetBtc (ordine: più grandi prima). */
function selectUtxos(unspents: UnspentOutput[], targetBtc: number): UnspentOutput[] {
  const sorted = [...unspents].sort((a, b) => b.amount - a.amount);
  let sum = 0;
  const selected: UnspentOutput[] = [];
  for (const u of sorted) {
    selected.push(u);
    sum += u.amount;
    if (sum >= targetBtc) break;
  }
  return sum >= targetBtc ? selected : [];
}

export interface FundingInput {
  unspents: UnspentOutput[];
  privateKeyHex: string;
  address: string;
}

/**
 * Costruisce e firma la tx che finanzia il contratto da due wallet.
 * stakeSatsPerPlayer = sats a testa; ognuno paga questa cifra (+ metà fee). Il contratto riceve il doppio.
 */
export function buildAndSignFundingTx(
  contractAddress: string,
  stakeSatsPerPlayer: number,
  aliceInput: FundingInput,
  bobInput: FundingInput
): string {
  const totalPotSats = stakeSatsPerPlayer * 2;
  const halfFee = Math.floor(FEE_SATS / 2);
  const targetPerPlayerBtc = (stakeSatsPerPlayer + halfFee) / 1e8;

  const aliceUtxos = selectUtxos(aliceInput.unspents, targetPerPlayerBtc);
  const bobUtxos = selectUtxos(bobInput.unspents, targetPerPlayerBtc);

  if (aliceUtxos.length === 0) {
    throw new Error('Alice non ha abbastanza fondi. Usa "Aggiungi fondi" per caricare il wallet.');
  }
  if (bobUtxos.length === 0) {
    throw new Error('Bob non ha abbastanza fondi. Usa "Aggiungi fondi" per caricare il wallet.');
  }

  const aliceInputSats = Math.round(aliceUtxos.reduce((s, u) => s + u.amount * 1e8, 0));
  const bobInputSats = Math.round(bobUtxos.reduce((s, u) => s + u.amount * 1e8, 0));
  const aliceChangeSats = aliceInputSats - stakeSatsPerPlayer - halfFee;
  const bobChangeSats = bobInputSats - stakeSatsPerPlayer - halfFee;

  const psbt = new bitcoin.Psbt({ network: NETWORK });

  for (const u of aliceUtxos) {
    psbt.addInput({
      hash: u.txid,
      index: u.vout,
      witnessUtxo: {
        script: Buffer.from(u.scriptPubKey, 'hex'),
        value: BigInt(Math.round(u.amount * 1e8)),
      },
    });
  }
  for (const u of bobUtxos) {
    psbt.addInput({
      hash: u.txid,
      index: u.vout,
      witnessUtxo: {
        script: Buffer.from(u.scriptPubKey, 'hex'),
        value: BigInt(Math.round(u.amount * 1e8)),
      },
    });
  }

  psbt.addOutput({
    address: contractAddress,
    value: BigInt(totalPotSats),
  });
  if (aliceChangeSats > 0) {
    psbt.addOutput({
      address: aliceInput.address,
      value: BigInt(aliceChangeSats),
    });
  }
  if (bobChangeSats > 0) {
    psbt.addOutput({
      address: bobInput.address,
      value: BigInt(bobChangeSats),
    });
  }

  const aliceKey = keypairFromPrivateKeyHex(aliceInput.privateKeyHex);
  const bobKey = keypairFromPrivateKeyHex(bobInput.privateKeyHex);

  let idx = 0;
  for (let i = 0; i < aliceUtxos.length; i++) {
    psbt.signInput(idx, aliceKey);
    idx++;
  }
  for (let i = 0; i < bobUtxos.length; i++) {
    psbt.signInput(idx, bobKey);
    idx++;
  }

  psbt.finalizeAllInputs();
  const tx = psbt.extractTransaction(true);
  return tx.toHex();
}
