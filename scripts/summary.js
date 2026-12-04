const fs = require('fs');

const report = JSON.parse(fs.readFileSync('results.json', 'utf8'));
const rows = [];

const stripAnsi = (s = '') => s.replace(/\u001b\[[0-9;]*m/g, '');
const cell = (s = '') => s.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

function walk(suite, parents = []) {
  const path = suite.title === suite.file ? parents : [...parents, suite.title];
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests) {
      const duration = t.results.reduce((sum, r) => sum + r.duration, 0);
      const last = t.results[t.results.length - 1] ?? {};
      const message = stripAnsi(last.error?.message ?? '').split('\n')[0].slice(0, 150);
      rows.push({
        name: [...path, spec.title].join(' › '),
        status: t.status,
        duration,
        error: t.status === 'unexpected' ? message : '',
      });
    }
  }
  for (const child of suite.suites ?? []) walk(child, path);
}

for (const s of report.suites ?? []) walk(s);

const icon = {
  expected: '✅ Passed',
  unexpected: '❌ Failed',
  flaky: '⚠️ Flaky',
  skipped: '⏭️ Skipped',
};

const count = (k) => rows.filter((r) => r.status === k).length;
const totalTime = ((report.stats?.duration ?? 0) / 1000).toFixed(1);

let md = '## Test results\n\n';
md += `**Status:** ${count('unexpected') ? '❌ Failed' : '✅ Passed'} | `;
md += `**Total time:** ${totalTime}s | `;
md += `✅ ${count('expected')} passed, ❌ ${count('unexpected')} failed, `;
md += `⏭️ ${count('skipped')} skipped`;
if (count('flaky')) md += `, ⚠️ ${count('flaky')} flaky`;
md += '\n\n| Status | Test | Duration | Error |\n|---|---|---|---|\n';

for (const r of rows) {
  md += `| ${icon[r.status] ?? r.status} | \`${cell(r.name)}\` | ${(r.duration / 1000).toFixed(2)}s | ${cell(r.error)} |\n`;
}

fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);