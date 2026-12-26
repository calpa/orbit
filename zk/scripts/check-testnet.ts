// Read-only. Compare Testnet history to the exact bytes retained for this run.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
	Address,
	Networks,
	rpc,
	scValToNative,
	Transaction,
} from "@stellar/stellar-sdk";
import evidence from "../policy-attestation/testnet-evidence.json" with {
	type: "json",
};

const client = new rpc.Server("https://soroban-testnet.stellar.org");
assert.equal(evidence.network, Networks.TESTNET);
assert.equal(evidence.verifier.flavour, 1);

function artifact(name: keyof typeof evidence.artifactSha256) {
	const bytes = readFileSync(
		new URL(`../policy-attestation/artifacts/${name}`, import.meta.url),
	);
	assert.equal(
		createHash("sha256").update(bytes).digest("hex"),
		evidence.artifactSha256[name],
	);
	return bytes;
}

async function transaction(which: "deployment" | "verification") {
	const record = evidence[which];
	const result = await client.getTransaction(record.txHash);
	let tx: Transaction;
	if (result.status === "NOT_FOUND") {
		// Horizon can retain the envelope after the RPC history window expires.
		const response = await fetch(
			`https://horizon-testnet.stellar.org/transactions/${record.txHash}`,
		);
		assert(response.ok, `Testnet history unavailable for ${record.txHash}`);
		const history = await response.json();
		assert.equal(history.successful, true);
		assert.equal(history.ledger, record.ledger);
		assert.equal(new Date(history.created_at).toISOString(), record.timestamp);
		tx = new Transaction(history.envelope_xdr, Networks.TESTNET);
		console.log("Horizon fallback. RPC return value unavailable.");
	} else {
		assert.equal(result.status, "SUCCESS");
		assert.equal(result.ledger, record.ledger);
		assert.equal(
			new Date(Number(result.createdAt) * 1000).toISOString(),
			record.timestamp,
		);
		assert(result.returnValue);
		assert.equal(
			scValToNative(result.returnValue),
			which === "deployment" ? evidence.contractId : null,
		);
		tx = new Transaction(result.envelopeXdr, Networks.TESTNET);
	}
	assert.equal(record.status, "SUCCESS");
	assert.equal(Buffer.from(tx.hash()).toString("hex"), record.txHash);
	assert.equal(tx.source, evidence.sourceAccount);
	assert.equal(tx.operations.length, 1);
	const op = tx.operations[0];
	assert(op.type === "invokeHostFunction");
	console.log(which, record.status, record.ledger, record.txHash);
	return op.func;
}

const deploy = await transaction("deployment");
assert(deploy.type === "hostFunctionTypeCreateContractV2");
const { executable, constructorArgs } = deploy.createContractV2;
assert(executable.type === "contractExecutableWasm");
assert.equal(
	Buffer.from(executable.wasmHash.value).toString("hex"),
	evidence.verifier.wasmSha256,
);
assert.deepEqual(
	Buffer.from(scValToNative(constructorArgs[0])),
	artifact("vk"),
);
assert.equal(scValToNative(constructorArgs[1]), evidence.verifier.flavour);
assert.equal(artifact("vk_hash").toString("hex"), evidence.bbVkHash);

const call = await transaction("verification");
assert(call.type === "hostFunctionTypeInvokeContract");
const { contractAddress, functionName, args } = call.invokeContract;
assert.equal(
	Address.fromScAddress(contractAddress).toString(),
	evidence.contractId,
);
assert.equal(functionName.toString(), "verify_proof");
const inputs = artifact("public_inputs");
assert.deepEqual(Buffer.from(scValToNative(args[0])), inputs);
assert.deepEqual(Buffer.from(scValToNative(args[1])), artifact("proof"));
const { tx_cap, day_cap, allowlist_root, receipts_commitment } =
	evidence.publicInputs;
const halves = (digest: string) => [digest.slice(2, 34), digest.slice(34)];
const words = [
	tx_cap.toString(16),
	day_cap.toString(16),
	...halves(allowlist_root),
	...halves(receipts_commitment),
];
assert.equal(
	inputs.toString("hex"),
	words.map((w) => w.padStart(64, "0")).join(""),
);
console.log(
	"Matched verifier Wasm hash, VK, ZK flavour, public inputs and proof.",
);
