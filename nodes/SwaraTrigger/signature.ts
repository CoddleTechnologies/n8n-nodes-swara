import { createHmac, timingSafeEqual } from 'crypto';

/** Whether `header` ("t=<unix>,v1=<hex>") signs `body` with `secret`, within 5 minutes of now. */
export function signed(secret: string, header: string, body: Buffer, now = Date.now() / 1000) {
	const parts = Object.fromEntries(
		header.split(',').map((p) => p.split('=', 2) as [string, string]),
	);
	if (!/^\d+$/.test(parts.t ?? '') || Math.abs(now - Number(parts.t)) > 300) return false;
	const expected = createHmac('sha256', secret).update(`${parts.t}.`).update(body).digest();
	const got = Buffer.from(parts.v1 ?? '', 'hex');
	return got.length === expected.length && timingSafeEqual(expected, got);
}
