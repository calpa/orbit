export type EvidenceTx = {
  n: string;
  title: string;
  desc: string;
  hash: string;
};

export const CONTRACT_ID =
  "CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF";
export const CONTRACT_DEPLOY_TX =
  "9161dfead4ce0ae0f3067a4946e2bfcbb3300853aa7e16df921cb63961988777";

export const short = (h: string): string => `${h.slice(0, 8)}…${h.slice(-4)}`;

export const GUIDED_RUN_TXS: EvidenceTx[] = [
  {
    n: "01",
    title: "Channel deployment",
    desc: "A fresh one-way channel funded with 100 stroops.",
    hash: "e0dc633b26a61179996cc8cd2d8f206c0e005d22d748d9334ec748ca32b52c7c",
  },
  {
    n: "02",
    title: "x402 inference",
    desc: "One stroop paid to a provider through the public facilitator.",
    hash: "defaa6d3ae30f0113c6ec691566317cc0278a38b0279d241c0362c18f278346c",
  },
  {
    n: "03",
    title: "x402 API call",
    desc: "One stroop paid for a metered API call.",
    hash: "d50cb077879508dfc056875d0b748e0efc016e172963ca329c2f30fba1e2d8cd",
  },
  {
    n: "04",
    title: "Escrow fund",
    desc: "One stroop moves from buyer to the task escrow contract.",
    hash: "c86098e8fd91791471a191d0d90d3d502595aee79bd1e72e371e24387a13bd63",
  },
  {
    n: "05",
    title: "Escrow deliver",
    desc: "Work delivery is a separate state transition; no token moves.",
    hash: "f04a98c5aca674adab2eccec77c79ae3ec4ff7aefb09b9972bacb0283699e85e",
  },
  {
    n: "06",
    title: "Escrow accept",
    desc: "Acceptance releases one stroop to the provider.",
    hash: "00cc722a896eb0dad4e7dc4e1efe8b07253dc2d3fcbd40220e8265f9dd433cd1",
  },
  {
    n: "07",
    title: "Channel close",
    desc: "Four cumulative vouchers settle in one close; 96 stroops return to the buyer.",
    hash: "d1a8e09731b7ee1d03e92a9c66105a360c3a057f412cddb2f07ca1aa0875ce60",
  },
];

export const EXTRA_PATHS: { label: string; hash: string }[] = [
  {
    label: "x402 buyer-paid fee retry — inference",
    hash: "6d04e254d964102379f3fb805cecb7d2458a3f4132f79c566944ad0dbfe83386",
  },
  {
    label: "x402 buyer-paid fee retry — API call",
    hash: "d3f5747b46944ae0179f2b5a614de77e68bc22ef7ca940f55eece34ed8d09678",
  },
  {
    label: "Real MLX Qwen3-0.6B stream — aggregate close",
    hash: "be49991ab8bdc635cff5362a37d7ea240bb939b85a2bf753d01971b6d82dbca6",
  },
  {
    label: "Automatic recipient close during buyer close-start",
    hash: "789ab9744af4bf1597d7aa99a997db75c3879ffaca527c39a0e79a6f5f286541",
  },
  {
    label: "Buyer reclaim after close-start deadline",
    hash: "8f83c09f59534f67b56dec16764b1277005df14476150e4f9465039b6b21b561",
  },
];

// What `pnpm verify` reported from a clean checkout on Testnet. The public
// Soroban RPC keeps about seven days: inside it the transfers are rebuilt and
// compared one by one, outside it Horizon must confirm each hash exists and
// succeeded, and the envelope says whether it ties back to Orbit.
export const VERIFY_RESULT = {
  date: "2026-12-27",
  verified: 32,
  transfersInWindow: "30 / 30",
  totalRecorded: 87,
  totalTransfers: 79,
  transfersMatchedOnHorizon: 13,
  tiedToOrbit: 40,
  notTied: 2,
  tests: 160,
  testFiles: 14,
};

export const explorerTx = (hash: string): string =>
  `https://stellar.expert/explorer/testnet/tx/${hash}`;
export const explorerContract = (id: string): string =>
  `https://stellar.expert/explorer/testnet/contract/${id}`;
