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
export const SPEND_POLICY_ID =
  "CAVRDZJTQAUX3QYKPLQG44XUSRIC4TGKFBDCFC5NRG4W75FNA2SU2KB7";
export const POLICY_VAULT_ID =
  "CDBKZJFTFIMGPT7QHKFV672ZLCV3DYQXOM3ITTIZMR3I2XYHAJ2UXICV";
export const ZK_VERIFIER_ID =
  "CDR6N6E5A4TBQXTF6IQX3TLC3Q77Z2LAZ2OQG62YZCBU5AAEVQHCHHIC";
export const USDC_CHANNEL_ID =
  "CCHEGZIFHWRF5SUSU2U55XMUVUZXVGJMHZBRTNUFFJYBLFCA5KIPJ5GN";
export const AUDIT_ANCHOR_TX =
  "97ff2e350b8b29e110a1eba3a8f6dc786d4ce64b336d0ee78c74d2844fde68ea";

export const short = (h: string): string => `${h.slice(0, 8)}…${h.slice(-4)}`;

export const ENTERPRISE_RUN_TXS: EvidenceTx[] = [
  {
    n: "01",
    title: "USDC path payment",
    desc: "10,000 base units (0.001 USDC) delivered to the buyer through the classic DEX path payment.",
    hash: "87a782c85613a8d5d0b5c62632792649d75fe477f0f622d4d77c75cdecf5ab88",
  },
  {
    n: "02",
    title: "SpendPolicy initialize",
    desc: "Owner, 10-base-unit transaction cap, 100-base-unit daily cap, provider + channel allowlist.",
    hash: "180b38e85d67fc00eaf758ab155c5bc438071b984fc5e326ce1e75c287e08540",
  },
  {
    n: "03",
    title: "Policy authorize · x402 inference",
    desc: "SpendPolicy.authorize confirms 1 base unit before the payment signature leaves the client.",
    hash: "2169086189be4ac765b2be6e9d0e167f70d51a6863650cb4ac3e9f837be42529",
  },
  {
    n: "04",
    title: "x402 inference",
    desc: "1 base unit buyer → provider through the public facilitator.",
    hash: "fcffa282ae8afa53c509e6d3574cac2aa408eba19ce1166783293dba27a248ef",
  },
  {
    n: "05",
    title: "Escrow fund",
    desc: "1 base unit buyer → task escrow, guarded by an on-chain policy check.",
    hash: "797e92096ce40c0ba26db575a07171c72b8bde26cbc4d29d159973f2180111a7",
  },
  {
    n: "06",
    title: "Escrow accept",
    desc: "1 base unit escrow → provider after delivery.",
    hash: "7587eb616296d59a8c54517e49ae67465aac71473a0f1abe963fb18f41e465e3",
  },
  {
    n: "07",
    title: "Channel close",
    desc: "Cumulative vouchers settle: 4 base units to provider, 96 base units back to buyer.",
    hash: "2c25ee8dd7d176cfe531653b5661029ff153043e2b91d7069b78e084a817f3dc",
  },
  {
    n: "08",
    title: "PolicyVault deposit",
    desc: "5,000 base units (0.0005 USDC) deposited into the OpenZeppelin-based custody vault.",
    hash: "6ed551cbcbd6cb4315c293ffcb01a5a653ebb4f5c615b02af765542433913afa",
  },
  {
    n: "09",
    title: "PolicyVault operator pay",
    desc: "Operator pays 100 base units to an allowlisted provider inside per-tx and daily caps.",
    hash: "27ac61b37ff1cf4015ef6e863d081e4bd11265343dd0064ee5601c63e72a28dc",
  },
  {
    n: "10",
    title: "PolicyVault owner withdraw",
    desc: "Owner withdraws the remaining 4,900 base units.",
    hash: "0cdaf0fb23af52b789e0c5ae4470a76080004dbe48d51abbbbfeb4759701b848",
  },
  {
    n: "11",
    title: "Audit export anchor",
    desc: "ManageData transaction anchors the 28-entry SHA-256 audit bundle head.",
    hash: "97ff2e350b8b29e110a1eba3a8f6dc786d4ce64b336d0ee78c74d2844fde68ea",
  },
  {
    n: "12",
    title: "Noir verifier deploy",
    desc: "rs-soroban-ultrahonk verifier deployed with UltraKeccakZKFlavor.",
    hash: "5a88bed4c75f0f58622d14493babe79833d34b89d29fbf1e8190e29f066aa81f",
  },
  {
    n: "13",
    title: "Noir proof verified",
    desc: "UltraHonk ZK proof accepted on Testnet for four synthetic receipts.",
    hash: "0d595a231fa0a15e54e77f966891b3ec119814537b92aaf6c4d98ba72d0d240d",
  },
];

export const XLM_RUN: { label: string; hash: string }[] = [
  {
    label: "2026-12-23 guided run — channel deployment",
    hash: "e0dc633b26a61179996cc8cd2d8f206c0e005d22d748d9334ec748ca32b52c7c",
  },
  {
    label: "2026-12-23 guided run — x402 inference",
    hash: "defaa6d3ae30f0113c6ec691566317cc0278a38b0279d241c0362c18f278346c",
  },
  {
    label: "2026-12-23 guided run — x402 API call",
    hash: "d50cb077879508dfc056875d0b748e0efc016e172963ca329c2f30fba1e2d8cd",
  },
  {
    label: "2026-12-23 guided run — escrow fund",
    hash: "c86098e8fd91791471a191d0d90d3d502595aee79bd1e72e371e24387a13bd63",
  },
  {
    label: "2026-12-23 guided run — escrow deliver",
    hash: "f04a98c5aca674adab2eccec77c79ae3ec4ff7aefb09b9972bacb0283699e85e",
  },
  {
    label: "2026-12-23 guided run — escrow accept",
    hash: "00cc722a896eb0dad4e7dc4e1efe8b07253dc2d3fcbd40220e8265f9dd433cd1",
  },
  {
    label: "2026-12-23 guided run — channel close",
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

export const VERIFY_RESULT = {
  date: "2026-12-27",
  verified: 59,
  outside: 55,
  transfersInWindow: "43 / 43",
  totalRecorded: 114,
  totalTransfers: 92,
  tests: 211,
  testFiles: 21,
  rustTests: 13,
};

export const explorerTx = (hash: string): string =>
  `https://stellar.expert/explorer/testnet/tx/${hash}`;
export const explorerContract = (id: string): string =>
  `https://stellar.expert/explorer/testnet/contract/${id}`;
