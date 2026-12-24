import { expect, test } from "vitest";
import { findSecrets } from "../scripts/audit.ts";

test("secret audit detects seed and provider tokens without flagging public IDs", () => {
	const seed = `S${"A".repeat(55)}`;
	const token = `sk-${"1".repeat(24)}`;
	expect(findSecrets(`ORBIT_SECRET_KEY=${seed}`)).toEqual([seed]);
	expect(findSecrets(`token=${token}`)).toEqual([token]);
	expect(findSecrets(`G${"A".repeat(55)}`)).toEqual([]);
	expect(findSecrets("a".repeat(64))).toEqual([]);
	expect(findSecrets("ORBIT_SECRET_KEY is documented by name only")).toEqual(
		[],
	);
});
