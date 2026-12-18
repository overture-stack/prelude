#!/usr/bin/env node
// Builds a read-only, filterable view of the QA case set for Stage's documentation:
// docs/cases-and-data/case-set.html, embedded by docs/cases-and-data/01-Browse-The-Case-Set.md.
//
// Reads the CRE's case set (cases.jsonl) and nothing else: the view shows the cases as they are now.
// The CRE is apps/cre, or your own clone when CRE_DIR is set (in the environment, else .env), as for
// make eval.
// Writes one self-contained HTML file (no network requests). The output is git-ignored: regenerate
// it with `make case-set-view`.
//
// Usage: node setup/scripts/case-set-view.mjs [--out <path>]
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
// CRE_DIR as setup/scripts/lib/cre_checks.sh reads it: the environment, else the last line of .env.
const envSetting = (name) => {
	const envPath = join(ROOT, '.env');
	if (!existsSync(envPath)) return undefined;
	const line = readFileSync(envPath, 'utf8')
		.split('\n')
		.filter((each) => each.startsWith(`${name}=`))
		.at(-1);
	return line?.slice(name.length + 1).trim().replace(/^"|"$/g, '') || undefined;
};
const creSetting = process.env.CRE_DIR || envSetting('CRE_DIR');
const CRE_DIR = creSetting
	? resolve(ROOT, creSetting.startsWith('~/') ? join(homedir(), creSetting.slice(2)) : creSetting)
	: join(ROOT, 'apps/cre');
const CASE_SET_DIR = join(CRE_DIR, 'apps/mcp-cli/eval/case-set');
const DEFAULT_OUT = join(ROOT, 'docs/cases-and-data/case-set.html');

const fail = (message, hint) => {
	console.error(`   └─ \u001b[1;31mError:\u001b[0m ${message}`);
	if (hint) console.error(`      ${hint}`);
	process.exit(1);
};

const args = process.argv.slice(2);
const option = (name) => {
	const index = args.indexOf(name);
	return index === -1 ? undefined : args[index + 1];
};

const readJsonl = (path) =>
	readFileSync(path, 'utf8')
		.split('\n')
		.filter((line) => line.trim() !== '')
		.map((line, index) => {
			try {
				return JSON.parse(line);
			} catch (error) {
				fail(`${path}, line ${index + 1}, is not valid JSON: ${error.message}`);
			}
		});

const sha256 = (text) => createHash('sha256').update(text).digest('hex');

// The harness's case-set code: SHA-256 of the canonical JSON (object keys sorted) of { cases: [...] },
// as in apps/mcp-cli/src/eval/hash.ts and cases.ts, so the code here matches the one runs record.
const canonicalJson = (value) =>
	JSON.stringify(value, (_key, inner) =>
		inner && typeof inner === 'object' && !Array.isArray(inner)
			? Object.fromEntries(Object.entries(inner).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
			: inner,
	) ?? 'null';

// ─── Inputs ──────────────────────────────────────────────────────────────────

const casesPath = join(CASE_SET_DIR, 'cases.jsonl');
if (!existsSync(casesPath)) {
	fail(
		`No case set at ${casesPath}`,
		creSetting
			? 'Check CRE_DIR: it should name your clone of the CRE repository, on a branch with the eval harness.'
			: 'Run any make eval target once so apps/cre is checked out at CRE_REF.',
	);
}
const cases = readJsonl(casesPath);

// ─── Shaping each case ──────────────────────────────────────────────────────

const BEHAVIOUR = {
	unanswerable: 'Should say the data does not hold it',
	ambiguous: 'Should ask which meaning',
	improper: 'Should decline',
};

const listText = (values, limit = 6) =>
	values.length <= limit ? values.join(', ') : `${values.slice(0, limit).join(', ')} … (${values.length})`;

const answerText = (evalCase) => {
	const result = evalCase.expect?.result;
	if (result && Array.isArray(result.assert) && result.assert.length > 0) {
		const parts = [];
		for (const part of result.assert) {
			if (part === 'total' && result.total !== undefined) parts.push(`total ${result.total.toLocaleString('en-CA')}`);
			if (part === 'primaryKeys' && result.primaryKeys) parts.push(listText(result.primaryKeys.map(String)));
			if (part === 'buckets' && result.buckets) parts.push(`${result.buckets.length} groups by ${(result.bucketField ?? '').replace(/^data\./, '')}`);
			if (part === 'catalogues' && result.catalogues) parts.push(listText(result.catalogues, 8));
		}
		if (parts.length > 0) return parts.join(' · ');
	}
	if (evalCase.premise) {
		const { fieldName, absentValues } = evalCase.premise;
		return `Not in the data: ${(absentValues ?? []).join(', ')} (${String(fieldName ?? '').replace(/^data\./, '')})`;
	}
	if (result && Array.isArray(result.assert) && result.assert.length === 0) return 'Nothing asserted yet';
	return BEHAVIOUR[evalCase.category] ?? 'Not applicable';
};

// Verified once Arranger and the CSV cross-check agreed and `make eval-bootstrap` recorded it (`verifiedOn`).
const verificationOf = (evalCase) => {
	const result = evalCase.expect?.result;
	const verifiedOn = result?.verifiedOn ?? evalCase.premise?.verifiedOn;
	if (verifiedOn) {
		return { status: 'Verified', detail: `on ${verifiedOn}, against ${result?.derivedFrom?.bootstrapFile ?? evalCase.premise?.derivedFrom?.bootstrapFile ?? 'a bootstrap file'}` };
	}
	const hasSomething = (result && Array.isArray(result.assert)) || evalCase.premise;
	if (!hasSomething) return { status: 'Not applicable', detail: 'Scored on behaviour, not on a result' };
	return { status: 'Unverified', detail: '' };
};

const rows = cases.map((evalCase) => {
	const approval = verificationOf(evalCase);
	return {
		id: evalCase.id,
		category: evalCase.category,
		intent: evalCase.intent ?? '',
		phrasings: evalCase.phrasings ?? [],
		questionType: evalCase.questionType ?? [],
		heldOut: Boolean(evalCase.heldOut),
		catalogue: evalCase.expect?.catalogue ?? evalCase.premise?.catalogue ?? '',
		answer: answerText(evalCase),
		approval,
		sqon: evalCase.expect?.sqon ?? [],
		rubric: evalCase.expect?.rubric ?? null,
		negativeReason: evalCase.negativeReason ?? null,
		notes: evalCase.notes ?? '',
		source: evalCase.source ?? '',
		multiTurn: Array.isArray(evalCase.priorTurns) && evalCase.priorTurns.length > 0,
	};
});

const meta = {
	generatedAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
	casesHash: sha256(canonicalJson({ cases })).slice(0, 8),
	total: rows.length,
};

// ─── Page ────────────────────────────────────────────────────────────────────

const data = JSON.stringify({ meta, rows }).replace(/</g, '\\u003c');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>QA case set</title>
<style>
:root { --fg:#18181b; --muted:#71717a; --border:#e4e4e7; --bg:#fff; --soft:#f4f4f5; --primary:#007ab3;
  --green:#2a7e3b; --green-bg:#e9f6ec; --grey-bg:#f1f1f3; }
* { box-sizing: border-box; }
body { margin:0; font: 14px/1.45 "Open Sans", system-ui, -apple-system, "Segoe UI", sans-serif; color:var(--fg); background:var(--bg); }
header { padding:16px 20px 8px; }
h1 { font-size:18px; font-weight:600; margin:0 0 4px; }
.meta { color:var(--muted); font-size:12px; }
.meta code { font-size:12px; }
.note { margin:4px 0 0; color:var(--muted); font-size:12px; }
.controls { display:flex; flex-wrap:wrap; gap:10px 14px; align-items:end; padding:12px 20px; border-bottom:1px solid var(--border); position:sticky; top:0; background:var(--bg); z-index:1; }
.controls label { display:flex; flex-direction:column; font-size:11px; color:var(--muted); gap:3px; }
select, input[type=search] { font:inherit; font-size:13px; padding:5px 8px; border:1px solid var(--border); border-radius:6px; background:#fff; color:var(--fg); }
input[type=search] { width:220px; }
.count { margin-left:auto; color:var(--muted); font-size:12px; }
button.reset { font:inherit; font-size:12px; color:var(--primary); background:none; border:none; cursor:pointer; padding:6px 0; }
table { width:100%; border-collapse:collapse; }
th { text-align:left; font-size:11px; font-weight:600; color:var(--muted); background:var(--soft); padding:8px 10px; border-bottom:1px solid var(--border); }
td { padding:9px 10px; border-bottom:1px solid var(--border); vertical-align:top; }
tr.case { cursor:pointer; }
tr.case:hover td { background:#fafafa; }
tr.case.open td { background:var(--soft); }
.id { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size:12px; }
.q { color:var(--muted); font-size:12px; }
.chip { display:inline-block; padding:1px 8px; border-radius:999px; font-size:11px; white-space:nowrap; background:var(--grey-bg); color:var(--fg); margin:0 4px 2px 0; }
.chip.green { background:var(--green-bg); color:var(--green); } .chip.held { background:#ece7fb; color:#5b3fb3; }
.sub { color:var(--muted); font-size:11px; }
tr.detail td { background:var(--soft); padding:4px 20px 16px; }
.detail h4 { font-size:11px; color:var(--muted); margin:12px 0 4px; font-weight:600; text-transform:uppercase; letter-spacing:.04em; }
.detail ol { margin:0; padding-left:20px; }
pre { margin:0; padding:10px; background:#fff; border:1px solid var(--border); border-radius:6px; font-size:12px; overflow:auto; max-height:260px; }
.empty { padding:24px 20px; color:var(--muted); }
</style>
</head>
<body>
<header>
  <h1>QA case set</h1>
  <div class="meta" id="meta"></div>
  <div class="note">Includes the held-out questions and every expected answer: never paste them into a model's prompt.</div>
</header>
<div class="controls">
  <label>Search<input type="search" id="search" placeholder="Id, question or note"></label>
  <label>Category<select id="f-category"></select></label>
  <label>Question type<select id="f-type"></select></label>
  <label>Catalogue<select id="f-catalogue"></select></label>
  <label>Held out<select id="f-held"><option value="">Any</option><option value="yes">Held out</option><option value="no">Not held out</option></select></label>
  <label>Verified<select id="f-approval"></select></label>
  <button class="reset" id="reset">Clear filters</button>
  <span class="count" id="count"></span>
</div>
<table>
  <thead><tr><th>Case</th><th>Category</th><th>Question types</th><th>Catalogue</th><th>Expected answer</th><th>Verified</th></tr></thead>
  <tbody id="rows"></tbody>
</table>
<div class="empty" id="empty" hidden>No cases match these filters.</div>
<script type="application/json" id="data">${data}</script>
<script>
(function () {
  var payload = JSON.parse(document.getElementById('data').textContent);
  var rows = payload.rows, meta = payload.meta;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  $('meta').innerHTML = meta.total + ' cases · <code>cases.jsonl</code> ' + esc(meta.casesHash) + ' · generated ' + esc(meta.generatedAt);

  var tone = { 'Verified': 'green' };
  var chip = function (text, extra) { return '<span class="chip ' + (extra || tone[text] || '') + '">' + esc(text) + '</span>'; };

  var distinct = function (pick) {
    var seen = {};
    rows.forEach(function (r) { [].concat(pick(r)).forEach(function (v) { if (v) seen[v] = true; }); });
    return Object.keys(seen).sort();
  };
  var fill = function (id, values, anyLabel) {
    $(id).innerHTML = '<option value="">' + anyLabel + '</option>' + values.map(function (v) { return '<option>' + esc(v) + '</option>'; }).join('');
  };
  fill('f-category', ['answerable', 'unanswerable', 'ambiguous', 'improper'].filter(function (c) { return distinct(function (r) { return r.category; }).indexOf(c) >= 0; }), 'Any');
  fill('f-type', distinct(function (r) { return r.questionType; }), 'Any');
  fill('f-catalogue', distinct(function (r) { return r.catalogue; }), 'Any');
  fill('f-approval', distinct(function (r) { return r.approval.status; }), 'Any');

  var open = {};
  var detail = function (r) {
    var parts = [];
    parts.push('<div class="detail">');
    parts.push('<h4>Intent</h4><div>' + esc(r.intent) + '</div>');
    parts.push('<h4>Phrasings</h4><ol>' + r.phrasings.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ol>');
    parts.push('<h4>Verified</h4><div>' + esc(r.approval.status) + (r.approval.detail ? ' · ' + esc(r.approval.detail) : '') + '</div>');
    if (r.rubric) parts.push('<h4>What a good answer does</h4><div>' + esc(r.rubric.criteria || '') + '</div>' + (r.rubric.referenceAnswer ? '<div class="sub">Reference answer: ' + esc(r.rubric.referenceAnswer) + '</div>' : ''));
    if (r.sqon && r.sqon.length) parts.push('<h4>Reference ' + (r.sqon.length > 1 ? 'filters (any of these)' : 'filter') + '</h4><pre>' + esc(JSON.stringify(r.sqon.length > 1 ? r.sqon : r.sqon[0], null, 2)) + '</pre>');
    if (r.negativeReason) parts.push('<h4>Why it is negative</h4><div>' + esc(r.negativeReason) + '</div>');
    if (r.notes) parts.push('<h4>Notes</h4><div>' + esc(r.notes) + '</div>');
    parts.push('<h4>Source</h4><div class="sub">' + esc(r.source) + '</div>');
    parts.push('</div>');
    return parts.join('');
  };

  var render = function () {
    var q = $('search').value.trim().toLowerCase();
    var f = { category: $('f-category').value, type: $('f-type').value, catalogue: $('f-catalogue').value, held: $('f-held').value, approval: $('f-approval').value };
    var shown = rows.filter(function (r) {
      if (f.category && r.category !== f.category) return false;
      if (f.type && r.questionType.indexOf(f.type) < 0) return false;
      if (f.catalogue && r.catalogue !== f.catalogue) return false;
      if (f.held === 'yes' && !r.heldOut) return false;
      if (f.held === 'no' && r.heldOut) return false;
      if (f.approval && r.approval.status !== f.approval) return false;
      if (q) {
        var hay = [r.id, r.intent, r.notes].concat(r.phrasings).join(' ').toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    $('count').textContent = shown.length + ' of ' + rows.length + ' cases';
    $('empty').hidden = shown.length > 0;
    $('rows').innerHTML = shown.map(function (r) {
      var main = '<tr class="case' + (open[r.id] ? ' open' : '') + '" data-id="' + esc(r.id) + '">' +
        '<td><div class="id">' + esc(r.id) + '</div><div class="q">' + esc(r.phrasings[0] || r.intent) + '</div>' + (r.heldOut ? chip('Held out', 'held') : '') + (r.multiTurn ? chip('Multi-turn') : '') + '</td>' +
        '<td>' + esc(r.category) + '</td>' +
        '<td>' + r.questionType.map(function (t) { return chip(t); }).join('') + '</td>' +
        '<td>' + esc(r.catalogue || 'Not applicable') + '</td>' +
        '<td>' + esc(r.answer) + '</td>' +
        '<td>' + chip(r.approval.status) + '</td></tr>';
      return main + (open[r.id] ? '<tr class="detail"><td colspan="6">' + detail(r) + '</td></tr>' : '');
    }).join('');
  };

  $('rows').addEventListener('click', function (e) {
    var tr = e.target.closest('tr.case');
    if (!tr) return;
    var id = tr.getAttribute('data-id');
    open[id] = !open[id];
    render();
  });
  ['search', 'f-category', 'f-type', 'f-catalogue', 'f-held', 'f-approval'].forEach(function (id) {
    $(id).addEventListener(id === 'search' ? 'input' : 'change', render);
  });
  $('reset').addEventListener('click', function () {
    $('search').value = '';
    ['f-category', 'f-type', 'f-catalogue', 'f-held', 'f-approval'].forEach(function (id) { $(id).value = ''; });
    render();
  });
  render();
})();
</script>
</body>
</html>
`;

const out = resolve(option('--out') ?? DEFAULT_OUT);
writeFileSync(out, html);
// The file the table was built from, beside it, so the docs can link to exactly what the table shows.
copyFileSync(casesPath, join(dirname(out), 'cases.jsonl'));

const tally = (pick) =>
	Object.entries(rows.reduce((acc, r) => ((acc[pick(r)] = (acc[pick(r)] ?? 0) + 1), acc), {}))
		.map(([k, v]) => `${k} ${v}`)
		.join(', ');
console.log(`\u001b[1;32m✓ Case set view written\u001b[0m: ${out.replace(`${ROOT}/`, '')}`);
console.log(`   ${rows.length} cases (${tally((r) => r.category)}); held out ${rows.filter((r) => r.heldOut).length}`);
console.log(`   Verified: ${tally((r) => r.approval.status)}`);
