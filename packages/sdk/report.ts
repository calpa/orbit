import { writeFile } from "node:fs/promises";
import type { OrbitOptions } from "./index.ts";

const escapeHtml = (value: unknown) =>
	String(value ?? "").replace(
		/[&<>"']/g,
		(character) =>
			({
				"&": "&amp;",
				"<": "&lt;",
				">": "&gt;",
				'"': "&quot;",
				"'": "&#39;",
			})[character] ?? character,
	);

export function reportData(options: OrbitOptions) {
	const jobs = options.ledger.db
		.prepare("SELECT id,task,cap FROM jobs ORDER BY rowid DESC LIMIT 50")
		.all();
	const lines = options.ledger.db
		.prepare(
			"SELECT id,job,kind,provider,reserved,actual,tokens,fee_payer,fee FROM lines ORDER BY rowid DESC LIMIT 200",
		)
		.all();
	return {
		generatedAt: new Date().toISOString(),
		simulation: options.sim,
		asset: options.token,
		policy: options.ledger.policy,
		stats: options.ledger.stats(),
		jobs,
		lines,
	};
}

export function reportHtml(data: ReturnType<typeof reportData>) {
	const stats = Object.entries(data.stats)
		.map(
			([key, value]) =>
				`<tr><th>${escapeHtml(key)}</th><td>${escapeHtml(value)}</td></tr>`,
		)
		.join("\n");
	const jobs = data.jobs
		.map(
			(job) =>
				`<tr><td>${escapeHtml(job.id)}</td><td>${escapeHtml(job.task)}</td><td>${escapeHtml(job.cap)}</td></tr>`,
		)
		.join("\n");
	const lines = data.lines
		.map(
			(line) =>
				`<tr>${["id", "job", "kind", "provider", "reserved", "actual", "tokens", "fee_payer", "fee"].map((key) => `<td>${escapeHtml(line[key])}</td>`).join("")}</tr>`,
		)
		.join("\n");
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Orbit ledger report — ${escapeHtml(data.generatedAt)}</title>
<style>
body { font-family: system-ui, sans-serif; margin: 2rem; color: #0f172a; background: #f8fafc; }
main { max-width: 1100px; margin: 0 auto; }
h1, h2 { margin-top: 1.5rem; }
table { border-collapse: collapse; width: 100%; background: #fff; margin: 1rem 0; }
th, td { border: 1px solid #cbd5e1; padding: .4rem .6rem; text-align: left; font-size: .9rem; }
th { background: #e2e8f0; }
.meta { color: #475569; }
</style>
</head>
<body>
<main>
<h1>Orbit ledger report</h1>
<p class="meta">Generated ${escapeHtml(data.generatedAt)} · ${escapeHtml(data.asset)} · ${data.simulation ? "simulation" : "live configuration"} · local ledger only; no keys or secrets are included.</p>
<h2>Summary</h2>
<table><tbody>${stats}</tbody></table>
<h2>Policy</h2>
<pre>${escapeHtml(JSON.stringify(data.policy, null, 2))}</pre>
<h2>Recent jobs</h2>
<table><thead><tr><th>ID</th><th>Task</th><th>Cap</th></tr></thead><tbody>${jobs}</tbody></table>
<h2>Recent lines</h2>
<table><thead><tr><th>ID</th><th>Job</th><th>Kind</th><th>Provider</th><th>Reserved</th><th>Actual</th><th>Tokens</th><th>Fee payer</th><th>Fee</th></tr></thead><tbody>${lines}</tbody></table>
</main>
</body>
</html>
`;
}

export async function writeReport(
	options: OrbitOptions,
	path = "orbit-report.html",
) {
	const data = reportData(options);
	await writeFile(path, reportHtml(data), "utf8");
	return {
		path,
		generatedAt: data.generatedAt,
		asset: data.asset,
		stats: data.stats,
		jobs: data.jobs.length,
		lines: data.lines.length,
	};
}
