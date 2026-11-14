import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const data = JSON.parse(readFileSync(new URL('../src/liturgy/us-2026.json', import.meta.url)));
assert.equal(data.entries.length, 365);
assert.equal(new Set(data.entries.map((e) => e.date)).size, 365);
for (let i = 0; i < 365; i++) {
  const day = new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10);
  const e = data.entries.find((e) => e.date === day);
  assert(e, 'Missing ' + day);
  assert(e.title.trim());
  assert(!/\d+$/.test(e.title));
  assert([null, 'Solemnity', 'Feast', 'Memorial'].includes(e.rank));
  assert(!JSON.stringify(e).match(/https?:\/\/(?!www\.usccb)/));
}
assert.equal(
  data.entries.find((e) => e.date === '2026-04-05').title,
  'EASTER SUNDAY OF THE RESURRECTION OF THE LORD',
);
assert.equal(data.entries.find((e) => e.date === '2026-05-14').variants.length, 1);
assert.equal(data.entries.find((e) => e.date === '2026-08-15').holyDayOfObligation, false);
assert(
  data.entries
    .find((e) => e.date === '2026-10-09')
    .optionalMemorials.join()
    .includes('Newman'),
);
console.log('Validated 365 U.S. 2026 dates, provenance and jurisdiction-sensitive fixtures.');
