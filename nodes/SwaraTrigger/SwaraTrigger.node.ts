import type {
	IDataObject,
	IHookFunctions,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { getAgents, swara } from '../shared';
import { signed } from './signature';

type Endpoint = { id: string; url: string };

export class SwaraTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Swara Trigger',
		name: 'swaraTrigger',
		icon: { light: 'file:../../icons/swara.svg', dark: 'file:../../icons/swara.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: 'When a call ends',
		description: 'Starts the workflow when a Swara call ends',
		defaults: { name: 'Swara Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'swaraApi', required: true }],
		webhooks: [
			{ name: 'default', httpMethod: 'POST', responseMode: 'onReceived', path: 'webhook' },
		],
		properties: [
			{
				displayName:
					'Runs when a call ends, with its transcript, summary, captured details and recording link. Your n8n must be reachable from the internet.',
				name: 'notice',
				type: 'notice',
				default: '',
			},
			{
				displayName: 'Filters',
				name: 'filters',
				type: 'collection',
				placeholder: 'Add Filter',
				default: {},
				options: [
					{
						displayName: 'Agent Names or IDs',
						name: 'agents',
						type: 'multiOptions',
						typeOptions: { loadOptionsMethod: 'getAgents' },
						default: [],
						description:
							'Only calls handled by these agents. Leave empty for every agent. Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
					},
					{
						displayName: 'Call Results',
						name: 'statuses',
						type: 'multiOptions',
						options: [
							{ name: 'Busy', value: 'busy' },
							{
								name: 'Connected',
								value: 'completed',
								description: 'A person or a machine answered',
							},
							{ name: 'Failed', value: 'failed' },
							{ name: 'No Answer', value: 'no_answer' },
						],
						default: [],
						description: 'Only calls that ended this way. Leave empty for every call.',
					},
				],
			},
		],
	};

	methods = { loadOptions: { getAgents } };

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				if (!data.webhookId || !data.secret) return false;
				const { webhooks } = (await swara.call(this, 'GET', '/v1/webhooks')) as {
					webhooks: Endpoint[];
				};
				const url = this.getNodeWebhookUrl('default');
				return webhooks.some((w) => w.id === data.webhookId && w.url === url);
			},

			async create(this: IHookFunctions): Promise<boolean> {
				const url = this.getNodeWebhookUrl('default');
				// The signing secret is only shown once, so an endpoint left behind for this URL is replaced.
				const { webhooks } = (await swara.call(this, 'GET', '/v1/webhooks')) as {
					webhooks: Endpoint[];
				};
				for (const old of webhooks.filter((w) => w.url === url)) {
					await swara.call(this, 'DELETE', `/v1/webhooks/${encodeURIComponent(old.id)}`);
				}
				const name = `n8n: ${this.getWorkflow().name ?? 'workflow'}`.slice(0, 80);
				const made = (await swara.call(this, 'POST', '/v1/webhooks', {
					body: { name, url },
				})) as IDataObject;
				if (!made.secret) {
					throw new NodeOperationError(this.getNode(), 'Swara did not return a signing secret');
				}
				const data = this.getWorkflowStaticData('node');
				data.webhookId = made.id as string;
				data.secret = made.secret as string;
				return true;
			},

			async delete(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				if (data.webhookId) {
					try {
						await swara.call(
							this,
							'DELETE',
							`/v1/webhooks/${encodeURIComponent(data.webhookId as string)}`,
						);
					} catch (error) {
						// Already removed in the dashboard is as good as removed here.
						if ((error as { httpCode?: string }).httpCode !== '404') return false;
					}
				}
				delete data.webhookId;
				delete data.secret;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const request = this.getRequestObject();
		const secret = this.getWorkflowStaticData('node').secret as string | undefined;
		const header = String(this.getHeaderData()['x-webhook-signature'] ?? '');
		if (!secret || !request.rawBody || !signed(secret, header, request.rawBody)) {
			this.getResponseObject().status(401).json({ error: 'Invalid signature' });
			return { noWebhookResponse: true };
		}

		const { call, delivery_id } = this.getBodyData() as {
			call?: IDataObject;
			delivery_id?: string;
		};
		const { agents = [], statuses = [] } = this.getNodeParameter('filters', {}) as {
			agents?: string[];
			statuses?: string[];
		};
		if (
			!call || // the dashboard's "Send test"
			(agents.length && !agents.includes(call.agent_id as string)) ||
			(statuses.length && !statuses.includes(call.status as string))
		) {
			return { webhookResponse: { ok: true } };
		}
		return { workflowData: [this.helpers.returnJsonArray({ ...call, delivery_id })] };
	}
}
