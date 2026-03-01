export type Choice = 0 | 1; // 0 = croce, 1 = testa
export type Winner = 'A' | 'B' | 'draw';

export type GameStatus =
  | 'waiting_alice'
  | 'waiting_bob'
  | 'commits_done'
  | 'funded'
  | 'revealed'
  | 'claimed';

export interface PlayerCommit {
  publicKey: string;   // hex
  commitTesta: string; // hex
  commitCroce: string; // hex
}

export interface PlayerReveal {
  choice: Choice;
  nonce: string; // hex
}

export interface ContractInfo {
  address: string;
  scriptPubKey: string;
  internalKey: string;
  scriptAliceWins: string;
  scriptBobWins: string;
  scriptDrawTT: string;
  scriptDrawCC: string;
  scriptTimeoutAlice: string;
  scriptTimeoutBob: string;
  txid: string;
  vout: number;
  valueSats: number;
  timeoutBlocks: number;
}

export interface GameState {
  id: string;
  status: GameStatus;
  stakeSats?: number;
  aliceSessionId?: string;
  bobSessionId?: string;
  alice?: PlayerCommit;
  bob?: PlayerCommit;
  contract?: ContractInfo;
  aliceReveal?: PlayerReveal;
  bobReveal?: PlayerReveal;
  winner?: Winner;
  claimTxid?: string;
  claimDestinationAddress?: string;
  claimPartialPsbtBase64?: string; // for draw: after first signer submits
  createdAt: number;
}
