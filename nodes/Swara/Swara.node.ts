import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import {
	contactsCsv,
	getAgents,
	getNumbers,
	getVoices,
	isoTime,
	pages,
	searchAgents,
	searchCampaigns,
	simplify,
	swara,
} from '../shared';
import { properties } from './fields';

// PUT replaces these agent fields, so an update sends them back; the rest stay when left out.
const REPLACED = [
	'name',
	'description',
	'system_prompt',
	'first_message',
	'language',
	'voice_id',
	'turn_taking',
	'engine',
	'recording_enabled',
	'consent_message',
];

function id(this: IExecuteFunctions, name: string, i: number) {
	const value = String(this.getNodeParameter(name, i, '', { extractValue: true })).trim();
	if (!value)
		throw new NodeOperationError(this.getNode(), `Choose the ${name.replace('Id', '')}`, {
			itemIndex: i,
		});
	return value;
}

function variables(this: IExecuteFunctions, i: number) {
	const rows = this.getNodeParameter('variables.variable', i, []) as Array<{
		name: string;
		value: unknown;
	}>;
	return Object.fromEntries(rows.filter((v) => v.name).map((v) => [v.name, String(v.value ?? '')]));
}

/** `fields` with the time in `key`, when set, as the API wants it. */
function timed(this: IExecuteFunctions, fields: IDataObject, ...keys: string[]) {
	const out = { ...fields };
	for (const key of keys) {
		if (out[key]) out[key] = isoTime(out[key], this.getTimezone());
		else delete out[key];
	}
	return out;
}

async function run(
	this: IExecuteFunctions,
	resource: string,
	operation: string,
	i: number,
): Promise<IDataObject | IDataObject[]> {
	const call = async (
		method: 'GET' | 'POST' | 'PUT' | 'DELETE',
		path: string,
		body?: IDataObject,
	) => (await swara.call(this, method, path, body && { body }, i)) as IDataObject;
	const limit = () =>
		this.getNodeParameter('returnAll', i, false)
			? Infinity
			: (this.getNodeParameter('limit', i, 50) as number);
	const fields = (name: string) => this.getNodeParameter(name, i, {}) as IDataObject;

	if (operation === 'getAll' && resource !== 'call') {
		const list = (await call('GET', `/v1/${resource}s`))[`${resource}s`] as IDataObject[];
		return list.slice(0, limit());
	}

	if (resource === 'call') {
		if (operation === 'get')
			return await call('GET', `/v1/calls/${encodeURIComponent(id.call(this, 'callId', i))}`);
		if (operation === 'getAll') {
			const filters = timed.call(this, fields('filters'), 'from', 'to');
			return await pages.call(
				this,
				'/v1/calls',
				'calls',
				{ ...filters, limit: Math.min(limit(), 100) },
				limit(),
				i,
			);
		}
		const { from } = fields('additionalFields');
		return await call('POST', '/v1/calls', {
			agent_id: id.call(this, 'agentId', i),
			to: String(this.getNodeParameter('to', i)).trim(),
			variables: variables.call(this, i),
			...(from ? { from } : {}),
		});
	}

	if (resource === 'agent') {
		if (operation === 'create') {
			return await call('POST', '/v1/agents', {
				name: this.getNodeParameter('name', i) as string,
				...fields('additionalFields'),
			});
		}
		const path = `/v1/agents/${encodeURIComponent(id.call(this, 'agentId', i))}`;
		if (operation === 'get') return await call('GET', path);
		if (operation === 'update') {
			const now = await call('GET', path);
			const kept = Object.fromEntries(REPLACED.map((k) => [k, now[k]]));
			return await call('PUT', path, { ...kept, ...fields('updateFields') });
		}
		await call('DELETE', path);
		return { deleted: true };
	}

	// Campaigns
	if (operation === 'create') {
		return await call('POST', '/v1/campaigns', {
			name: this.getNodeParameter('name', i) as string,
			agent_id: id.call(this, 'agentId', i),
			hours: fields('hours'),
			...timed.call(this, fields('additionalFields'), 'starts_at'),
		});
	}
	const path = `/v1/campaigns/${encodeURIComponent(id.call(this, 'campaignId', i))}`;
	if (operation === 'get') return await call('GET', path);
	if (operation === 'getContacts') {
		return await pages.call(this, `${path}/contacts`, 'contacts', fields('filters'), limit(), i);
	}
	if (operation === 'update') {
		const now = await call('GET', path);
		return await call('PUT', path, {
			...now,
			...timed.call(this, fields('updateFields'), 'starts_at'),
			hours: { ...(now.hours as IDataObject), ...fields('hours') },
		});
	}
	if (operation === 'delete') {
		await call('DELETE', path);
		return { deleted: true };
	}
	return await call('POST', `${path}/${operation}`); // start, pause or cancel
}

/** Uploads the input items as contacts, one file per campaign, however many items there are. */
async function addContacts(this: IExecuteFunctions, count: number) {
	const byCampaign = new Map<
		string,
		{ items: number[]; contacts: Parameters<typeof contactsCsv>[0] }
	>();
	for (let i = 0; i < count; i++) {
		const campaign = id.call(this, 'campaignId', i);
		const group = byCampaign.get(campaign) ?? { items: [], contacts: [] };
		group.items.push(i);
		group.contacts.push({
			phone: String(this.getNodeParameter('phone', i) ?? '').trim(),
			variables: variables.call(this, i),
		});
		byCampaign.set(campaign, group);
	}
	const out: INodeExecutionData[] = [];
	for (const [campaign, { items, contacts }] of byCampaign) {
		const pairedItem = items.map((item) => ({ item }));
		try {
			const body = contactsCsv(contacts);
			const path = `/v1/campaigns/${encodeURIComponent(campaign)}/contacts`;
			const options = { body, headers: { 'Content-Type': 'text/csv' } };
			const result = (await swara.call(this, 'PUT', path, options, items[0])) as IDataObject;
			out.push({ json: { campaign_id: campaign, ...result }, pairedItem });
		} catch (error) {
			if (!this.continueOnFail()) throw new NodeApiError(this.getNode(), error as JsonObject);
			out.push({ json: { campaign_id: campaign, error: (error as Error).message }, pairedItem });
		}
	}
	return out;
}

async function speak(this: IExecuteFunctions, i: number): Promise<INodeExecutionData> {
	const { binaryPropertyName = 'data', ...options } = this.getNodeParameter(
		'additionalFields',
		i,
		{},
	) as IDataObject;
	const body = {
		text: this.getNodeParameter('text', i),
		voice: this.getNodeParameter('voice', i),
		...options,
	} as IDataObject;
	const audio = (await swara.call(
		this,
		'POST',
		'/v1/speech',
		{ body, encoding: 'arraybuffer' },
		i,
	)) as Buffer;
	const format = String(options.format ?? 'wav');
	const mime = { wav: 'audio/wav', mulaw: 'audio/basic' }[format] ?? 'application/octet-stream';
	const file = await this.helpers.prepareBinaryData(Buffer.from(audio), `speech.${format}`, mime);
	return { json: {}, binary: { [String(binaryPropertyName)]: file }, pairedItem: { item: i } };
}

export class Swara implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Swara',
		name: 'swara',
		icon: { light: 'file:../../icons/swara.svg', dark: 'file:../../icons/swara.dark.svg' },
		group: ['output'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Place calls, run campaigns and manage AI voice agents with Swara',
		defaults: { name: 'Swara' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'swaraApi', required: true }],
		properties,
	};

	methods = {
		listSearch: { searchAgents, searchCampaigns },
		loadOptions: { getAgents, getNumbers, getVoices },
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const resource = this.getNodeParameter('resource', 0) as string;
		const operation = this.getNodeParameter('operation', 0) as string;
		if (operation === 'addContacts') return [await addContacts.call(this, items.length)];

		const out: INodeExecutionData[] = [];
		for (let i = 0; i < items.length; i++) {
			try {
				if (resource === 'speech') {
					out.push(await speak.call(this, i));
					continue;
				}
				const result = await run.call(this, resource, operation, i);
				const simple =
					['get', 'getAll'].includes(operation) && this.getNodeParameter('simplify', i, false);
				for (const json of Array.isArray(result) ? result : [result])
					out.push({ json: simple ? simplify(resource, json) : json, pairedItem: { item: i } });
			} catch (error) {
				if (this.continueOnFail()) {
					out.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				if (error instanceof NodeOperationError)
					throw new NodeOperationError(this.getNode(), error);
				throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
			}
		}
		return [out];
	}
}
