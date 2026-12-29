const test = require('node:test');
const assert = require('node:assert');
const { createHmac } = require('node:crypto');

const { signed } = require('../dist/nodes/SwaraTrigger/signature.js');
const { contactsCsv, isoTime, simplify } = require('../dist/nodes/shared.js');

test('a webhook is trusted only with a fresh signature of its exact body', () => {
	const now = 1_800_000_000;
	const body = Buffer.from('{"event":"call.ended","name":"आशा"}');
	const sign = (t, secret = 'whsec_a') =>
		`t=${t},v1=${createHmac('sha256', secret).update(`${t}.`).update(body).digest('hex')}`;
	assert.ok(signed('whsec_a', sign(now), body, now));
	assert.ok(!signed('whsec_a', sign(now), Buffer.concat([body, Buffer.from(' ')]), now));
	assert.ok(!signed('whsec_a', sign(now, 'whsec_b'), body, now));
	assert.ok(!signed('whsec_a', sign(now - 301), body, now));
	for (const bad of [
		'',
		't=1',
		`t=${now}`,
		`t=${now},v1=`,
		`t=${now},v1=zz`,
		`v1=${'0'.repeat(64)}`,
	]) {
		assert.ok(!signed('whsec_a', bad, body, now), bad);
	}
});

test('contacts with different variables share one CSV', () => {
	const csv = contactsCsv([
		{ phone: '+919812345678', variables: { name: 'Asha "A", Rao' } },
		{ phone: '+919876543210', variables: { time: '4 pm\ntomorrow', phone: 'ignored' } },
	]);
	assert.equal(
		csv,
		'"phone","name","time"\n"+919812345678","Asha ""A"", Rao",""\n"+919876543210","","4 pm\ntomorrow"',
	);
});

test('a time without a zone is in the workflow time zone', () => {
	assert.equal(isoTime('2026-12-29T10:00:00', 'Asia/Kolkata'), '2026-12-29T04:30:00Z');
	assert.equal(isoTime('2026-12-29T10:00:00Z', 'Asia/Kolkata'), '2026-12-29T10:00:00Z');
});

test('simplify keeps at most ten fields, and only those the record has', () => {
	const raw = { id: 'c1', status: 'completed', external_id: 'x', success: false, details: null };
	assert.deepEqual(simplify('call', raw), {
		id: 'c1',
		status: 'completed',
		details: null,
		success: false,
	});
	assert.deepEqual(simplify('voice', raw), raw);
	const all = new Proxy({}, { has: () => true, get: () => 1 });
	for (const r of ['call', 'campaign', 'agent'])
		assert.equal(Object.keys(simplify(r, all)).length, 10, r);
});
