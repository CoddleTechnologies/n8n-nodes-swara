import { DateTime } from 'luxon';
import type {
	IDataObject,
	IExecuteFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	INodeListSearchResult,
	INodePropertyOptions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

type Context = IExecuteFunctions | IHookFunctions | ILoadOptionsFunctions;

/** Calls the Swara API; a refusal becomes a node error carrying Swara's own message. */
export async function swara(
	this: Context,
	method: IHttpRequestMethods,
	path: string,
	options: Partial<IHttpRequestOptions> = {},
	itemIndex = 0,
) {
	const { baseUrl } = await this.getCredentials<{ baseUrl: string }>('swaraApi');
	try {
		return await this.helpers.httpRequestWithAuthentication.call(this, 'swaraApi', {
			method,
			url: baseUrl.replace(/\/+$/, '') + path,
			json: true,
			// Every write needs a content type, even one without a body.
			...(method === 'GET' ? {} : { headers: { 'Content-Type': 'application/json' } }),
			...options,
		});
	} catch (error) {
		const { httpCode, context } = error as { httpCode?: string; context?: { data?: unknown } };
		const message = refusal(context?.data);
		if (!message) throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex });
		throw new NodeApiError(this.getNode(), { message }, { message, httpCode, itemIndex });
	}
}

/** Swara's `{"error": "…"}`, also when it answers a request for audio. */
function refusal(data: unknown) {
	try {
		const body = Buffer.isBuffer(data) ? (JSON.parse(data.toString()) as unknown) : data;
		return (body as { error?: string } | undefined)?.error;
	} catch {
		return undefined;
	}
}

/** Reads a paged list (`next_offset`) until it ends or `limit` rows are in hand. */
export async function pages(
	this: Context,
	path: string,
	key: string,
	qs: IDataObject,
	limit: number,
	itemIndex: number,
) {
	const rows: IDataObject[] = [];
	let offset: number | null = 0;
	while (offset !== null && rows.length < limit) {
		const page = (await swara.call(
			this,
			'GET',
			path,
			{ qs: { ...qs, offset } },
			itemIndex,
		)) as IDataObject;
		rows.push(...(page[key] as IDataObject[]));
		offset = page.next_offset as number | null;
	}
	return rows.slice(0, limit);
}

/** The value for an ISO 8601 field: a time without a zone is in the workflow's. */
export function isoTime(value: unknown, zone: string) {
	return DateTime.fromISO(String(value), { zone }).toUTC().toISO({ suppressMilliseconds: true });
}

/** One CSV for the contacts endpoint. The phone column goes first: Swara calls the first phone-like one. */
export function contactsCsv(contacts: Array<{ phone: string; variables: Record<string, string> }>) {
	const names = [...new Set(contacts.flatMap((c) => Object.keys(c.variables)))].filter(
		(n) => n !== 'phone',
	);
	const row = (cells: string[]) => cells.map((c) => `"${c.replace(/"/g, '""')}"`).join(',');
	return [
		row(['phone', ...names]),
		...contacts.map((c) => row([c.phone, ...names.map((n) => c.variables[n] ?? '')])),
	].join('\n');
}

const SIMPLE: { [resource: string]: string[] } = {
	call: [
		'id',
		'from',
		'to',
		'status',
		'started_at',
		'summary',
		'details',
		'success',
		'turns',
		'recording_url',
	],
	campaign: [
		'id',
		'name',
		'status',
		'counts',
		'live',
		'agent_id',
		'agent_name',
		'starts_at',
		'pause_reason',
		'created_at',
	],
	agent: [
		'id',
		'name',
		'description',
		'system_prompt',
		'first_message',
		'language',
		'voice_id',
		'turn_taking',
		'engine',
		'version',
	],
};

/** The most used fields of a record, at most ten as n8n asks; other resources are short already. */
export function simplify(resource: string, record: IDataObject): IDataObject {
	const keys = SIMPLE[resource];
	if (!keys) return record;
	return Object.fromEntries(keys.filter((k) => k in record).map((k) => [k, record[k]]));
}

const search = (path: string, key: string) =>
	async function (this: ILoadOptionsFunctions, filter = ''): Promise<INodeListSearchResult> {
		const rows = (await swara.call(this, 'GET', path)) as {
			[k: string]: Array<{ id: string; name: string }>;
		};
		return {
			results: rows[key]
				.filter((r) => r.name.toLowerCase().includes(filter.toLowerCase()))
				.map((r) => ({ name: r.name, value: r.id })),
		};
	};

export const searchAgents = search('/v1/agents', 'agents');
export const searchCampaigns = search('/v1/campaigns', 'campaigns');

export async function getAgents(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	return (await searchAgents.call(this)).results;
}

export async function getNumbers(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	const { numbers } = (await swara.call(this, 'GET', '/v1/numbers')) as {
		numbers: Array<{ number: string; default_outbound: boolean }>;
	};
	return numbers.map((n) => ({
		name: n.default_outbound ? `${n.number} (Default)` : n.number,
		value: n.number,
	}));
}

export async function getVoices(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
	const { voices } = (await swara.call(this, 'GET', '/v1/voices')) as {
		voices: Array<{ id: string; name: string; gender: string; description: string }>;
	};
	return voices.map((v) => ({
		name: `${v.name} (${v.gender})`,
		value: v.id,
		description: v.description,
	}));
}
