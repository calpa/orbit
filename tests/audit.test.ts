import { afterEach, expect, test, vi } from "vitest";
import { XLM } from "../packages/schemas/index.ts";
import { reconcile, warning } from "../packages/sdk/audit.ts";
import { config } from "../packages/sdk/index.ts";

afterEach(() => vi.unstubAllEnvs());
test("warn throughout the reclaim window, including the boundary", () => {
	expect(warning(3, null, 1n)).toBeNull();
	expect(warning(3, 5, 1n)).toContain("2 ledgers");
	expect(warning(5, 5, 1n)).toContain("now");
	expect(warning(6, 5, 0n)).toBeNull();
});
test("audit detects wrong amounts, missing proofs, unsettled vouchers and unavailable income without mutation", async () => {
	for (const [k, v] of Object.entries({
		ORBIT_DB: ":memory:",
		ORBIT_SIMULATE: "0",
		ORBIT_BUYER: "buyer",
		ORBIT_PAY_TO: "p",
		ORBIT_PROVIDERS: "p",
		ORBIT_ASSET: XLM,
	}))
		vi.stubEnv(k, v);
	const options = config(),
		l = options.ledger,
		job = l.job("audit", 10);
	l.finish(l.reserve(job, "api", "p", 2), 2, ["tx"]);
	l.reserve(job, "api", "p", 1);
	l.finish(l.reserve(job, "voucher", "p", 1), 1, ["voucher:p:3"]);
	l.credit("missing", 1);
	const before = l.stats();
	const result = await reconcile(
		options,
		async (ref) => {
			if (ref === "missing") throw Error("NOT_FOUND");
			return {
				contract: undefined,
				method: null,
				args: undefined,
				transfers: [{ from: "buyer", to: "p", amount: 1n, token: XLM }],
				feeSource: "relayer",
				feeCharged: 1n,
			};
		},
		async (id) => ({
			id,
			from: "buyer",
			to: "p",
			token: XLM,
			withdrawn: "0",
			balance: "5",
			latestLedger: 42,
			waitingLedgers: 50,
			deadline: null,
			warning: null,
		}),
	);
	expect(result.checked).toBe(4);
	expect(result.mismatches.map((m) => m.reason.split(" ")[0])).toEqual([
		"Transfer",
		"Pending",
		"Incomplete",
		"Cumulative",
		"Channel",
		"missing",
	]);
	expect(l.stats()).toEqual(before);
});

test.each([true, false])(
	"refund checks both transfers with delivery=%s",
	async (delivered) => {
		const { createHash } = await import("node:crypto");
		for (const [k, v] of Object.entries({
			ORBIT_DB: ":memory:",
			ORBIT_SIMULATE: "0",
			ORBIT_BUYER: "buyer",
			ORBIT_ESCROW: "escrow",
			ORBIT_PROVIDERS: "p",
			ORBIT_ASSET: XLM,
		}))
			vi.stubEnv(k, v);
		const options = config(),
			l = options.ledger;
		const id = l.reserve(l.job("timeout", 1), "hire", "p", 1);
		const refs = delivered ? ["fund", "deliver", "refund"] : ["fund", "refund"];
		l.finish(id, 0, refs);
		l.finish(id, 0, refs);
		const read = async (method: string) => ({
			contract: "escrow",
			method,
			feeSource: "escrow",
			feeCharged: 1n,
			args: [createHash("sha256").update(id).digest()],
			transfers:
				method === "deliver"
					? []
					: [
							{
								from: method === "fund" ? "buyer" : "escrow",
								to: method === "fund" ? "escrow" : "buyer",
								amount: 1n,
								token: XLM,
							},
						],
		});
		expect(await reconcile(options, read)).toEqual({
			checked: 1,
			mismatches: [],
		});
		expect(l.stats()).toMatchObject({ pending: 0, spend: 0 });
		expect(
			(
				await reconcile(options, async (method) =>
					read(method === "refund" ? "accept" : method),
				)
			).mismatches,
		).toHaveLength(1);
	},
);
