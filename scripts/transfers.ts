import { USDC, XLM } from "../packages/schemas/index.ts";

const streamChannel =
	"CASSE3RFML77C5ZPYHELYXH7RQHENMDNL57GIWSFYLOTYM7JTPF2FDGW";
const upstreamChannel =
	"CB4VLCWNVISY432K657WKYOEY2WZDHGEMUQVTOVU2QFJSC6J6O6K6MZT";
const baselineChannel =
	"CC22AMHHA3EBPC6BA2D5335KKBNLYLBFZCTOLDI2AKYLWAG4XTYY74VP";
const escrow = "CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF";
const typedEscrow = "CCFJUMGXFC4D2Q6TVAQBWPCZEPMJMT7EH7WHYCNVRAJ7UYAV3KKXHQ6P";
const previousEscrow =
	"CCPLJ23JT4F4AUX4KEHGJLBU54XOB6PQUG5SB727EGYKTLWZFVEYFJ54";
const scriptedChannel =
	"CDVQD5PFR35HDXZJLUVBHXGY4HXGRSGCUWJ5EML5BFKROFTCIMEFCPKX";
const walkthroughChannel =
	"CAI2QVN3TGFDTLUQFPRHGMQLIZDMIBXKQJGWWWWN6SPWNKJD67QMBAYJ";
const reclaimChannel =
	"CAA743WRLMJ33B3SIS3SLX4R4XTWEJEF6PKW3QOWSTED47Q4KELJ6B4Y";
const watchedChannel =
	"CB5HRYGLYXQE26K4SUL4CKJXCCWH3RNREDEPRA2VVPN24H2PXLV5POT3";
const guidedChannel =
	"CAJIGUHLLG7LEQAGEO6JOR54Z3BJCA7HCAIHIMQCEQQWK632GRQE6VY6";
const upstreamProvider =
	"GADGK65BW6DYXWGTTRTYPRE3ARVRLNX24DIXRJ7UQ473GIPLCMX6C6VF";
const buyer = "GAN7A7TQTENHW45T6LS7565OHNXQV24WVRV3OMFDM4NMN4Y5DLRADEI6";
const provider = "GCFH7SVY4MXPGYHVHLKMJDUHYBWS3QTDJP2BINK3OLLY7LSV3IC5VJLF";
const firstProvider =
	"GCGJ47GGPVWRCJT4VQQ7OZ5YX5KUSTEAP2APPVQO5CF7JZPPQKP4PUZF";
const upstreamBuyer =
	"GD5R73W4QMDFWAUDFRHMXQJ7XFZSFYXTCXIVZIUOWZZRZSJIVVKJO7CR";
const firstBuyer = "GDHKEVRLZ3GWMJTH6HXRTBO22WEROU44S7RC6FVHB3T6I7VPNQRPUE76";
const submissionBuyer =
	"GA62R272GPRDTF532CC2VIC2QUV6FVNIU3FBZWXHZO2KJ36WT7GXUAYU";
const submissionProvider =
	"GCRI2AMCPKZF5VX5QI4FRKCBEQAETTRS25MDWE7NJGMLO54EBFNGXPDB";
const guidedBuyer = "GAG5XKO2FU4YHE5M66UIB5EC2YGAUIIACTNOYCZZB2KZSIJ77VYG6T4P";
const guidedProvider =
	"GCYK3QA5E6QWEAUUCESMDXGLWZZ2EO7PQA7QZEGPTVNPGQRDYYZSGQM2";
const feeRouteBuyer =
	"GDQ6OXVRWYHPCIVO46C4CBEAJSKDARMMTSEGW5YXPXBVKXKVV5JH6VCB";
const feeRouteProvider =
	"GCNSSJNYQDX5VTR5QB3IPTZGSGH5SBFQ4LEINQMTZDKGTFT24FWDQUPY";
// The close-ceiling round: a guided run whose close was priced before any payment.
const pricedBuyer = "GAP33ZGYVPABSRG76BEU6AFANKAEB4OF2MCMOJ4GYJ2A2CLXK4TYN3DX";
const pricedProvider =
	"GDUAKLUXQXUJZVQHLGYHBTOSUXL25YLJNZD2VVXD3M7U7DROFHH2FV3Y";
const pricedChannel =
	"CC5QOG4ZMVG4LQKTYFN446VPVK7KGXHOCKBY4YAOEYAS6EJ4PENTHHTS";
// The evidence round: the guided run of main 09c551a78c80 on 2026-12-23.
const evidenceBuyer =
	"GDXE3JHRV3YMWB2QM6W3YSRFLINVLLBHD23PERMSVLHDOQKFTXGNTSSX";
const evidenceProvider =
	"GCMCB7MSJPKGLDJOU32NJNJKFASHAKDENO6VXHUK6KEKGESX2ODYZT4D";
const evidenceChannel =
	"CCGDAGGBJIHFSYB4Y7YXKN6QKNNQ2GX7MO3DGASTHDQLTS6OHBCUZ7LU";
// The enterprise upgrade round of 2026-12-27: USDC, on-chain SpendPolicy,
// OpenZeppelin PolicyVault, Noir verifier and the anchored audit export.
const usdcBuyer = "GDLWYLRU2T7JY4VRCBAHJV5SGINY4PXOL7KC4YFPII65LN7WEDT3ACMH";
const usdcProvider = "GCPZ5QUJBUIZI6KDADWISSLEJM4F6J5ZRZ2PEQR6DGFLX5YP5HUDRBVT";
const usdcChannel = "CCHEGZIFHWRF5SUSU2U55XMUVUZXVGJMHZBRTNUFFJYBLFCA5KIPJ5GN";
const spendPolicy = "CAVRDZJTQAUX3QYKPLQG44XUSRIC4TGKFBDCFC5NRG4W75FNA2SU2KB7";
const policyVault = "CDBKZJFTFIMGPT7QHKFV672ZLCV3DYQXOM3ITTIZMR3I2XYHAJ2UXICV";
const zkVerifier = "CDR6N6E5A4TBQXTF6IQX3TLC3Q77Z2LAZ2OQG62YZCBU5AAEVQHCHHIC";
const pool = "LBGND5W67ORDP3WLYX7P4JM7RHV4JNPN2SIRNPVVKNWEANH4JDLD7Q7I";
// Public Testnet evidence in log order. Empty arrays explicitly require no transfers.
export type Transfer = readonly [
	payer: string,
	payee: string,
	asset: string,
	amount: bigint,
];
// Every contract the evidence table records a call to: the two tokens, the
// payment channels and the escrows. `scripts/verify.ts` accepts a recorded
// transaction outside the RPC retention window as Orbit's only when it calls
// one of them.
export const contracts = new Set([
	XLM,
	USDC,
	streamChannel,
	upstreamChannel,
	baselineChannel,
	escrow,
	typedEscrow,
	previousEscrow,
	scriptedChannel,
	walkthroughChannel,
	reclaimChannel,
	watchedChannel,
	guidedChannel,
	pricedChannel,
	evidenceChannel,
	usdcChannel,
	spendPolicy,
	policyVault,
	zkVerifier,
]);

export const expected: Record<string, Transfer[]> = {
	"3cf778bbc68383d53d7c2bccd4f7db558454ca8f7a26a9b82a7a4696f61e9336": [],
	"78ef968c5dbad875b7dce1bf53cca797779b1c59c4124c7c7cc4daef2dd18973": [
		[firstBuyer, firstProvider, XLM, 1n],
	],
	"274febaf0cffb81cae8c4797d463cfa16eb44030ac8a7853642c061f7bdbbd76": [],
	"334f211e8a5d13ffe46fbd113f736460c89c330f65a0cc6e00dc0e30eaffeb47": [
		[upstreamBuyer, upstreamChannel, XLM, 10000000n],
	],
	ada1b68194fecb2e0224c29a65f399736122b7dd8e477196caa6a43f0e3282ed: [
		[upstreamChannel, upstreamProvider, XLM, 3000000n],
		[upstreamChannel, upstreamBuyer, XLM, 7000000n],
	],
	"2811f70d329d69836f831d7fe8f906051813be7f8dcf7b2c97f2f20bde1dd7b2": [
		[firstBuyer, firstProvider, XLM, 1n],
	],
	"131c5431e1c4d238005e07528509cd5dff1ed8eb8c8b9a0a3bc126cc6838ed29": [
		[firstBuyer, firstProvider, XLM, 1n],
	],
	"7fd728a7eceea5154046d7656fc996560db358e0f80014127e86b01abb74eeab": [
		[firstBuyer, previousEscrow, XLM, 1n],
	],
	"3f34025bd4df6d178404920444e2a611fdb6c105bb13d92773a0ce69dc4d98c2": [],
	"716087f9217117e2b9c36067b2902308e18b1ed3c7b0cd31bf25372e2cad97c2": [
		[previousEscrow, firstProvider, XLM, 1n],
	],
	"8dd33457644cccb88e2f39b6cececd7e83b6160025cdb215291ff4281b5ea5f8": [
		[firstBuyer, scriptedChannel, XLM, 10n],
	],
	"902315562ad9e33935cc7573a1077b9e00844b03459c1b52a825dc307a59e5a7": [
		[scriptedChannel, firstProvider, XLM, 2n],
		[scriptedChannel, firstBuyer, XLM, 8n],
	],
	"52164cb3975b91707d37374e9d6ddc9249fc506c7dd6584a07df246f7f92bd77": [
		[firstBuyer, previousEscrow, XLM, 1n],
	],
	"33cd806a5b5c85413e50dbdf6f3cf228c66a71c864435a757f5b158955cc1ddc": [
		[previousEscrow, firstBuyer, XLM, 1n],
	],
	e75f8ddef6edcb2453361f10b024fa309d795776bb05b89523e2b9a3457cf4a4: [
		[buyer, baselineChannel, XLM, 100n],
	],
	f361c34338ee59717be69674a815eb0c36cf00c6c55ffdf98d115d69f7760c5f: [
		[baselineChannel, provider, XLM, 2n],
		[baselineChannel, buyer, XLM, 98n],
	],
	"8439e590b2804be36b69e50a96c4a5a97945672dc732efdb4649dddb5453527d": [],
	afca4660b536bde66ca73a5d215e6876ccb37de1286a027e12e201d0c888dc3a: [
		[buyer, pool, XLM, 4501n],
		[pool, buyer, USDC, 10000n],
		[buyer, buyer, USDC, 10000n],
	],
	"24b2c5a891a2afe6c854da9ed143f5eb7ee55c80c3db5700219bd9a67873bf45": [
		[buyer, provider, USDC, 1n],
	],
	"5b000b4330de4150f04647c728f4cf4c18ca28b4e53f43ccef7f73fb1dd24026": [
		[buyer, provider, USDC, 1n],
	],
	cde798167480baec0c9cb231de77fe8be8fa155f527c5593dbcd47149249f260: [
		[buyer, previousEscrow, USDC, 1n],
	],
	"2c886b8da64ec3cb320c5ba8b95900d55a3737f18d2f70c0eb49d4b5f253c37f": [],
	d3c54206814980f8bd3e4a982152b49552b5e1f36cc87633a4c29277b3ed92b8: [
		[previousEscrow, provider, USDC, 1n],
	],
	"8b446cd54aaee188bf6c57175b2e4fd4052394b62feb097d09a5785607aa01bc": [
		[buyer, streamChannel, XLM, 100n],
	],
	be49991ab8bdc635cff5362a37d7ea240bb939b85a2bf753d01971b6d82dbca6: [
		[streamChannel, provider, XLM, 4n],
		[streamChannel, buyer, XLM, 96n],
	],
	"9bb7fd8470ecff55eacb35221e4d8c8b5e6660f73115fc5fb67a4fda63cde929": [
		[buyer, previousEscrow, USDC, 1n],
	],
	"938d08b7354c7f68b5dc581381c9c0119a2f02d7a09b07142441cdc505619aca": [],
	"4e97b3c4105cad9714bd98d7b0f999b91772c694951f4c05e539a91bd5a3189d": [
		[previousEscrow, buyer, USDC, 1n],
	],
	"7c77ce7dabe5f26b4522f9eb593eb471fb25a4f58e0ea2d6b18fb6bd64d4c1d2": [],
	"091d7f17340208e011ad3a7750f59bf5b784cf4d34ac99599d4fc93ae6fd493f": [],
	"84c8f524700b9e0c9a6fbe1d17f2fa7b7d641f560ca6eaaf591fb14508d90c6e": [
		[buyer, typedEscrow, USDC, 1n],
	],
	"83febfbbf8dbd2ce555adabe626548301fb1e6848bc831e7f2e4254c5592ce1c": [],
	"528df7423b3812df8774ea21ed9a8d391f9347e1bfe6919dfb89442a182d2916": [
		[typedEscrow, buyer, USDC, 1n],
	],
	"89800c1dc4f723787b776df2f9c463c8cfabd527a2c3fa8c3ade10877d4d7129": [
		[buyer, provider, USDC, 1n],
	],
	"65e2734c81d8bf9817cdcb05fe1f47a74b60e054b9b787337f33818ab63ba93f": [
		[buyer, provider, USDC, 1n],
	],
	"8aa3b52be7e6a9566c18f521a5b691be1af235897158944288f392a04f8fbdaf": [
		[buyer, typedEscrow, USDC, 1n],
	],
	"68e96f4a759413de903ec3d31946dc42a43cc8d1f14a04e2892087266d782d12": [],
	a1c484ab45814cf7ebec9a8d9c4464bf7a724cbcf88edf671c106c6fd9a03435: [
		[typedEscrow, provider, USDC, 1n],
	],
	"1cd9686c7206b81d8fb39c8d1a8d894269dd0cce56fb0b9f79dc920e7a44cdbc": [
		[buyer, provider, XLM, 1n],
	],
	da86177956fbfeab51d0d7438d502a2aecdfac17173fda6449847fe9038d4cc2: [
		[buyer, provider, XLM, 1n],
	],
	"8e61d9fcf3b0e348c2d756a156b48816d2ed74108e7f8f7f80f0b18e2101b2b2": [
		[buyer, typedEscrow, XLM, 1n],
	],
	"2430e20d415b46833d5c4e3eceb6be5d0bfa0470f9a7f5f45cf677dd0ad38207": [],
	f8b74f7f77be9e64728676ec6da96ae21464ed76f648d85c092c08df60ab5804: [
		[typedEscrow, provider, XLM, 1n],
	],
	f35d1d3b9048550de4ee153d5938c62f8d67e4d23e68700cd0370c52ac08c6f2: [
		[buyer, typedEscrow, XLM, 1n],
	],
	"793a0ea2250c0cfe81992951edd3fcc38db88e4a99ce41394bc1db026b2da780": [
		[typedEscrow, buyer, XLM, 1n],
	],
	"17911cf918d6d4940d07414e16d33c2f26e07fe0f87e387040e38de6bf1801ff": [],
	"9161dfead4ce0ae0f3067a4946e2bfcbb3300853aa7e16df921cb63961988777": [],
	"82ee254fcb920f72bfca5fd7b200ca71e023c13a83982acf4ef7cf560faf8330": [
		[buyer, escrow, XLM, 1n],
	],
	"3cf62bce1a43a4dbc03f1184f74fe40acf883a899f09e71627daf1d608b8d021": [
		[escrow, buyer, XLM, 1n],
	],
	"14484fc0d0c981c2d3432b37c46665a8844e6549fb5c17c83f0cc2a61c39cfc6": [
		[buyer, provider, XLM, 1n],
	],
	a71346847b1bf6be82bb85191e02b9dfcdf7d5bcdf1f31d721324620df9913b0: [
		[buyer, provider, XLM, 1n],
	],
	"09d0f4e1c759fc47364fbf7d0e60399a9c002b833e02478553c17e390a50515f": [
		[buyer, provider, XLM, 1n],
	],
	"088978d25fbc84e4ae897c872a668429784f9745704d39ad22a74ecfe046e1e6": [
		[buyer, provider, XLM, 1n],
	],
	"5ac1292d22c7ff48361f919cb611193945e1d830c2928239b08f1cdc92f02660": [
		[buyer, walkthroughChannel, XLM, 100n],
	],
	a9bc5f296b2bcb444c382070d41e8f46e7d33c8a5e91a590e5f0698e748395b2: [
		[walkthroughChannel, provider, XLM, 4n],
		[walkthroughChannel, buyer, XLM, 96n],
	],
	"0e1c32874b3c46a04f12f3f70ff10e1b1e7cd1fee30b33ff4b534720a948bcaa": [
		[submissionBuyer, reclaimChannel, XLM, 100n],
	],
	"93a163bac88d85aeb92edd512d12ccd08d4c0c6520d170388ff6205e6a464b32": [],
	"8f83c09f59534f67b56dec16764b1277005df14476150e4f9465039b6b21b561": [
		[reclaimChannel, submissionBuyer, XLM, 100n],
	],
	"7b1c2bf49e014f7398cbb1f819a71cb846147ad735e0c90477ad6ff5d320bc26": [
		[submissionBuyer, watchedChannel, XLM, 100n],
	],
	"793db4b6c1c2977b53646d769e377ea3e41b356d7fbbb96dc602faa8bccae03f": [],
	"789ab9744af4bf1597d7aa99a997db75c3879ffaca527c39a0e79a6f5f286541": [
		[watchedChannel, submissionProvider, XLM, 2n],
		[watchedChannel, submissionBuyer, XLM, 98n],
	],
	"3e391367338a435af7c75080940eeda011ad216dbd491899af30bc8dab1b9154": [
		[guidedBuyer, guidedChannel, XLM, 100n],
	],
	d153a2c8e248cfe61810d337c88b43d3e4d235c5cefff15b11465cb3aaee6e0e: [
		[guidedBuyer, guidedProvider, XLM, 1n],
	],
	"0d83df7307882b24e3453f49367a26dc5f87fe8f45e88dc379a0167a59d8867b": [
		[guidedBuyer, guidedProvider, XLM, 1n],
	],
	"783fe5f5a5f26f02dfaed1921d27be84e68f8c089edaee7c9420fc5503fed4e8": [
		[guidedBuyer, escrow, XLM, 1n],
	],
	"1d2f2e506028f4cb571e2ea355db12b565f4a4e84ac04bbeb3f58a62242e19d6": [],
	"95077ea16b2391e895294c26a02f5a794ad665560883dbdab00f3e5e02e9605f": [
		[escrow, guidedProvider, XLM, 1n],
	],
	"58269582e70bef7ba8a912d76a2cd2adcbfaacc23ee0ece30c2f341ef67773d9": [
		[guidedChannel, guidedProvider, XLM, 4n],
		[guidedChannel, guidedBuyer, XLM, 96n],
	],
	"6d04e254d964102379f3fb805cecb7d2458a3f4132f79c566944ad0dbfe83386": [
		[feeRouteBuyer, feeRouteProvider, XLM, 1n],
	],
	d3f5747b46944ae0179f2b5a614de77e68bc22ef7ca940f55eece34ed8d09678: [
		[feeRouteBuyer, feeRouteProvider, XLM, 1n],
	],
	"81de4e6e38e088e6d7904608e81c11a248596a5190b025496b6622a50fbae65f": [
		[feeRouteBuyer, escrow, XLM, 1n],
	],
	a3e1e15a8f98db68f1fb09f9afe445efe2d49ac48eb748505c821e3f2eb3f7e1: [],
	"21df70b4b63c4bfcecb1ec70ad7ba32b8c0e4f8262a19c15f7072bb4e9711bb3": [
		[escrow, feeRouteProvider, XLM, 1n],
	],
	"5ce31c06d62fbb8954f1c94ee5a8545269019475165e2bd64c16505e9a0994a7": [
		[pricedBuyer, pricedChannel, XLM, 100n],
	],
	"4e063f9e40f872a04d1da835b62488b1111bed0b1e64da54f30fb45e27c5067d": [
		[pricedBuyer, pricedProvider, XLM, 1n],
	],
	"805b9c17cd49941d302d93d44630fc29b0f34e08b40ddfa791c6eacb1f92159a": [
		[pricedBuyer, pricedProvider, XLM, 1n],
	],
	"98f417b3f426ee8ccccfa8a00e1450fd12aa464d9c8921514a4d697f636d8ebf": [
		[pricedBuyer, escrow, XLM, 1n],
	],
	be14d1eac745d450338b1c5f05c0586b6b7bc2bbe7fbc19ce081014ff93219dc: [],
	"3266a6466fa92c189620527634e7c5eef7dd0517b14da93e99cdbf9faf46e352": [
		[escrow, pricedProvider, XLM, 1n],
	],
	"2dc390706dfde17db46b5a5f6d901b8a5571479f1f5fc7f9a07ecbbfa97d35ec": [
		[pricedChannel, pricedProvider, XLM, 4n],
		[pricedChannel, pricedBuyer, XLM, 96n],
	],
	e0dc633b26a61179996cc8cd2d8f206c0e005d22d748d9334ec748ca32b52c7c: [
		[evidenceBuyer, evidenceChannel, XLM, 100n],
	],
	defaa6d3ae30f0113c6ec691566317cc0278a38b0279d241c0362c18f278346c: [
		[evidenceBuyer, evidenceProvider, XLM, 1n],
	],
	d50cb077879508dfc056875d0b748e0efc016e172963ca329c2f30fba1e2d8cd: [
		[evidenceBuyer, evidenceProvider, XLM, 1n],
	],
	c86098e8fd91791471a191d0d90d3d502595aee79bd1e72e371e24387a13bd63: [
		[evidenceBuyer, escrow, XLM, 1n],
	],
	f04a98c5aca674adab2eccec77c79ae3ec4ff7aefb09b9972bacb0283699e85e: [],
	"00cc722a896eb0dad4e7dc4e1efe8b07253dc2d3fcbd40220e8265f9dd433cd1": [
		[escrow, evidenceProvider, XLM, 1n],
	],
	d1a8e09731b7ee1d03e92a9c66105a360c3a057f412cddb2f07ca1aa0875ce60: [
		[evidenceChannel, evidenceProvider, XLM, 4n],
		[evidenceChannel, evidenceBuyer, XLM, 96n],
	],
	"87a782c85613a8d5d0b5c62632792649d75fe477f0f622d4d77c75cdecf5ab88": [
		[usdcBuyer, pool, XLM, 5929n],
		[pool, usdcBuyer, USDC, 10000n],
		[usdcBuyer, usdcBuyer, USDC, 10000n],
	],
	"1e4d8fa46e968ef41e4cd786f86df8b0cb6f314c3397c0d5781b2a79f0762d59": [
		[usdcBuyer, usdcChannel, USDC, 100n],
	],
	f140b20a72df7068e10240449f8df82e15a4d8a169e14a69e9eb65d71d7da0ed: [],
	f58d97ee64af89bedb2327aca0c18b212ee0d7cfed8eae4808e36d6ab201b4e4: [],
	"180b38e85d67fc00eaf758ab155c5bc438071b984fc5e326ce1e75c287e08540": [],
	"2169086189be4ac765b2be6e9d0e167f70d51a6863650cb4ac3e9f837be42529": [],
	fcffa282ae8afa53c509e6d3574cac2aa408eba19ce1166783293dba27a248ef: [
		[usdcBuyer, usdcProvider, USDC, 1n],
	],
	ae3679602aa852bdee29db876924f506f7a599a6e419fed4b62f127588add893: [],
	"64800b0e693796de6217fb26bc93e955d4a406f59d37616880d0191753f1197e": [
		[usdcBuyer, usdcProvider, USDC, 1n],
	],
	"188af4fec30d0d66591077f7afee3eee87cb1bafd2a229f838dbb7b14085d713": [],
	"797e92096ce40c0ba26db575a07171c72b8bde26cbc4d29d159973f2180111a7": [
		[usdcBuyer, escrow, USDC, 1n],
	],
	dc9c5460175474361d05d0e23c1b7abb1fe74c9ba180b6d65352dc805df2ec44: [],
	"7587eb616296d59a8c54517e49ae67465aac71473a0f1abe963fb18f41e465e3": [
		[escrow, usdcProvider, USDC, 1n],
	],
	a42bb5d863f551b1f84559387f22c30b73e0fa1788c400f3cfdc3d8cc3adb0c8: [],
	"6e4c541022782caf499330faf5f32bd66c9b0ba4d26ba15286a9b084b19c1aa7": [],
	"0477537a5092290b8ee4ce9f20e5973a024b4efd7ce1cec033e85253cad31424": [],
	"29f178270652ee12222785bbf77db78c5c0c0085a7365c65936b2205fb96c44b": [],
	"2c25ee8dd7d176cfe531653b5661029ff153043e2b91d7069b78e084a817f3dc": [
		[usdcChannel, usdcProvider, USDC, 4n],
		[usdcChannel, usdcBuyer, USDC, 96n],
	],
	"7ac812948f0bf7613002ba45bd143d32b6d49cdf18ed74aad1afec5d2d68bf37": [],
	"7746a950e39df73bbefcddcf3e4089315ff2e10376e8f99f86252161d6e23833": [],
	"6ed551cbcbd6cb4315c293ffcb01a5a653ebb4f5c615b02af765542433913afa": [
		[usdcBuyer, policyVault, USDC, 5000n],
	],
	"3b6fa9d0afef9f934d06a84a3a53b2984d62292ba41b74b24971e91677ad935d": [],
	"27ac61b37ff1cf4015ef6e863d081e4bd11265343dd0064ee5601c63e72a28dc": [
		[policyVault, usdcProvider, USDC, 100n],
	],
	"0cdaf0fb23af52b789e0c5ae4470a76080004dbe48d51abbbbfeb4759701b848": [
		[policyVault, usdcBuyer, USDC, 4900n],
	],
	"97ff2e350b8b29e110a1eba3a8f6dc786d4ce64b336d0ee78c74d2844fde68ea": [],
	"5a88bed4c75f0f58622d14493babe79833d34b89d29fbf1e8190e29f066aa81f": [],
	"0d595a231fa0a15e54e77f966891b3ec119814537b92aaf6c4d98ba72d0d240d": [],
};
