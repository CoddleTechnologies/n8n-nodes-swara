import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

type Show = { resource: string[]; operation: string[] };
const show = (resource: string | string[], ...operation: string[]): { show: Show } => ({
	show: { resource: [resource].flat(), operation },
});

const operations = (
	resource: string,
	options: INodePropertyOptions[],
	value: string,
): INodeProperties => ({
	displayName: 'Operation',
	name: 'operation',
	type: 'options',
	noDataExpression: true,
	displayOptions: { show: { resource: [resource] } },
	options,
	default: value,
});

const picker = (
	displayName: string,
	name: string,
	searchListMethod: string,
	displayOptions: INodeProperties['displayOptions'],
): INodeProperties => ({
	displayName,
	name,
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	required: true,
	displayOptions,
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			typeOptions: { searchListMethod, searchable: true },
		},
		{
			displayName: 'By ID',
			name: 'id',
			type: 'string',
			placeholder: 'e.g. 3f6c2a0e-8d1b-4c55-9a7e-2b1f0c9d4e21',
		},
	],
});

const variables = (displayOptions: INodeProperties['displayOptions']): INodeProperties => ({
	displayName: 'Variables',
	name: 'variables',
	type: 'fixedCollection',
	typeOptions: { multipleValues: true },
	placeholder: 'Add Variable',
	default: {},
	displayOptions,
	description:
		'Values for this call. A variable named customer_name fills {{customer_name}} in the agent.',
	options: [
		{
			displayName: 'Variable',
			name: 'variable',
			values: [
				{
					displayName: 'Name',
					name: 'name',
					type: 'string',
					default: '',
					placeholder: 'e.g. customer_name',
				},
				{ displayName: 'Value', name: 'value', type: 'string', default: '' },
			],
		},
	],
});

const agentFields: INodeProperties[] = [
	{
		displayName: 'Consent Message',
		name: 'consent_message',
		type: 'string',
		default: '',
		description: 'Said before the first message when recording is on. Empty says nothing.',
	},
	{
		displayName: 'Description',
		name: 'description',
		type: 'string',
		default: '',
		description: 'A note for your team',
	},
	{
		displayName: 'Detect Answering Machines',
		name: 'amd_enabled',
		type: 'boolean',
		default: false,
		description: 'Whether to detect voicemail on outbound calls',
	},
	{
		displayName: 'First Message',
		name: 'first_message',
		type: 'string',
		typeOptions: { rows: 2 },
		default: '',
		description: 'What the agent says first',
	},
	{
		displayName: 'Instructions',
		name: 'system_prompt',
		type: 'string',
		typeOptions: { rows: 6 },
		default: '',
		description: 'Who the agent is, what it does, and what it must and must not say',
	},
	{
		displayName: 'Keep Transcripts',
		name: 'transcription_enabled',
		type: 'boolean',
		default: true,
		description: 'Whether to keep transcripts. Without them, calls have no captured details.',
	},
	{
		displayName: 'Language',
		name: 'language',
		type: 'string',
		default: 'en-IN',
		placeholder: 'e.g. hi-IN',
		description: 'Code of the language the agent starts in',
	},
	{
		displayName: 'Record Calls',
		name: 'recording_enabled',
		type: 'boolean',
		default: true,
		description: 'Whether to record calls',
	},
	{
		displayName: 'Turn Taking',
		name: 'turn_taking',
		type: 'options',
		options: [
			{ name: 'Balanced', value: 'balanced' },
			{ name: 'Fast', value: 'fast' },
			{ name: 'Patient', value: 'patient' },
		],
		default: 'balanced',
		description: 'How quickly the agent answers when the caller stops talking',
	},
	{
		displayName: 'Voice Engine',
		name: 'engine',
		type: 'options',
		options: [
			{ name: 'Economy', value: 'economy' },
			{ name: 'Pro', value: 'pro' },
			{ name: 'Standard', value: 'standard' },
		],
		default: 'standard',
		description: 'Which voice engine to use, as your plan offers',
	},
	{
		displayName: 'Voice Name or ID',
		name: 'voice_id',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getVoices' },
		default: '',
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
	},
];

const hoursFields: INodeProperties[] = [
	{
		displayName: 'Days',
		name: 'days',
		type: 'multiOptions',
		options: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(
			(name, value) => ({
				name,
				value,
			}),
		),
		default: [1, 2, 3, 4, 5, 6],
	},
	{
		displayName: 'From',
		name: 'open',
		type: 'string',
		default: '10:00',
		placeholder: 'e.g. 10:00',
	},
	{ displayName: 'Time Zone', name: 'timezone', type: 'string', default: 'Asia/Kolkata' },
	{
		displayName: 'Until',
		name: 'close',
		type: 'string',
		default: '19:00',
		placeholder: 'e.g. 19:00',
	},
];

const campaignFields: INodeProperties[] = [
	{
		displayName: 'Call From Names or IDs',
		name: 'from_numbers',
		type: 'multiOptions',
		typeOptions: { loadOptionsMethod: 'getNumbers' },
		default: [],
		description:
			'Your Swara numbers to call from, in turn. Empty uses your default outbound number. Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
	},
	{
		displayName: 'Calls at Once',
		name: 'max_concurrent',
		type: 'number',
		typeOptions: { minValue: 1, maxValue: 5 },
		default: 2,
	},
	{
		displayName: 'Calls Per Contact',
		name: 'max_attempts',
		type: 'number',
		typeOptions: { minValue: 1, maxValue: 6 },
		default: 3,
		description: 'How many times to call each contact at most',
	},
	{
		displayName: 'Retry After (Minutes)',
		name: 'retry_minutes',
		type: 'number',
		typeOptions: { minValue: 5, maxValue: 2880 },
		default: 60,
	},
	{
		displayName: 'Retry On',
		name: 'retry_on',
		type: 'multiOptions',
		options: [
			{ name: 'Answering Machine', value: 'machine' },
			{ name: 'Busy', value: 'busy' },
			{ name: 'Failed', value: 'failed' },
			{ name: 'No Answer', value: 'no_answer' },
		],
		default: ['machine', 'busy', 'failed', 'no_answer'],
	},
	{
		displayName: 'Start Time',
		name: 'starts_at',
		type: 'dateTime',
		default: '',
		description: 'A started campaign places no calls before this time',
	},
];

export const properties: INodeProperties[] = [
	{
		displayName: 'Resource',
		name: 'resource',
		type: 'options',
		noDataExpression: true,
		options: [
			{ name: 'Agent', value: 'agent' },
			{ name: 'Call', value: 'call' },
			{ name: 'Campaign', value: 'campaign' },
			{ name: 'Phone Number', value: 'number' },
			{ name: 'Speech', value: 'speech' },
			{ name: 'Voice', value: 'voice' },
		],
		default: 'call',
	},

	operations(
		'call',
		[
			{
				name: 'Get',
				value: 'get',
				action: 'Get call',
				description: 'Retrieve a call with its transcript and summary',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many calls',
				description: 'Retrieve a list of calls, newest first',
			},
			{
				name: 'Make',
				value: 'create',
				action: 'Make call',
				description: 'Have an agent call a phone number',
			},
		],
		'create',
	),
	operations(
		'campaign',
		[
			{
				name: 'Add Contacts',
				value: 'addContacts',
				action: 'Add contacts to campaign',
				description: 'Add each input item as a contact',
			},
			{
				name: 'Cancel',
				value: 'cancel',
				action: 'Cancel campaign',
				description: 'Stop a campaign permanently',
			},
			{
				name: 'Create',
				value: 'create',
				action: 'Create campaign',
				description: 'Create a new campaign as a draft',
			},
			{
				name: 'Delete',
				value: 'delete',
				action: 'Delete campaign',
				description: 'Delete a campaign permanently. It must not be running.',
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get campaign',
				description: 'Retrieve a campaign with its progress',
			},
			{
				name: 'Get Contacts',
				value: 'getContacts',
				action: 'Get contacts of campaign',
				description: 'Retrieve a list of contacts in a campaign and how their calls went',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many campaigns',
				description: 'Retrieve a list of campaigns',
			},
			{
				name: 'Pause',
				value: 'pause',
				action: 'Pause campaign',
				description: 'Place no new calls until started again',
			},
			{
				name: 'Start',
				value: 'start',
				action: 'Start campaign',
				description: 'Start or resume a campaign',
			},
			{
				name: 'Update',
				value: 'update',
				action: 'Update campaign',
				description: 'Change some of the settings of a campaign',
			},
		],
		'create',
	),
	operations(
		'agent',
		[
			{
				name: 'Create',
				value: 'create',
				action: 'Create agent',
				description: 'Create a new agent',
			},
			{
				name: 'Delete',
				value: 'delete',
				action: 'Delete agent',
				description: 'Delete an agent permanently',
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get agent',
				description: 'Retrieve an agent with its settings',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many agents',
				description: 'Retrieve a list of agents',
			},
			{
				name: 'Update',
				value: 'update',
				action: 'Update agent',
				description: 'Change some of the settings of an agent',
			},
		],
		'getAll',
	),
	operations(
		'number',
		[
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many phone numbers',
				description: 'Retrieve a list of your phone numbers',
			},
		],
		'getAll',
	),
	operations(
		'voice',
		[
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many voices',
				description: 'Retrieve a list of voices',
			},
		],
		'getAll',
	),
	operations(
		'speech',
		[
			{
				name: 'Create',
				value: 'create',
				action: 'Turn text into speech',
				description: 'Make an audio file from text',
			},
		],
		'create',
	),

	// Calls
	picker('Agent', 'agentId', 'searchAgents', show('call', 'create')),
	{
		displayName: 'To',
		name: 'to',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. +919812345678',
		displayOptions: show('call', 'create'),
		description: 'The number to call, in international format',
	},
	variables(show('call', 'create')),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show('call', 'create'),
		options: [
			{
				displayName: 'From Name or ID',
				name: 'from',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getNumbers' },
				default: '',
				description:
					'Your Swara number to call from. Left out, your default outbound number is used. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
			},
		],
	},
	{
		displayName: 'Call ID',
		name: 'callId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: show('call', 'get'),
	},

	// Campaigns
	picker('Campaign', 'campaignId', 'searchCampaigns', {
		show: {
			resource: ['campaign'],
			operation: [
				'addContacts',
				'cancel',
				'delete',
				'get',
				'getContacts',
				'pause',
				'start',
				'update',
			],
		},
	}),
	{
		displayName: 'Phone Number',
		name: 'phone',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. +919812345678',
		displayOptions: show('campaign', 'addContacts'),
		description: 'The number to call. All input items are added in one go.',
	},
	variables(show('campaign', 'addContacts')),
	{
		displayName: 'Name',
		name: 'name',
		type: 'string',
		required: true,
		default: '',
		displayOptions: { show: { resource: ['campaign', 'agent'], operation: ['create'] } },
	},
	picker('Agent', 'agentId', 'searchAgents', show('campaign', 'create')),
	{
		displayName: 'Calling Hours',
		name: 'hours',
		type: 'collection',
		placeholder: 'Add Field',
		default: { days: [1, 2, 3, 4, 5, 6], open: '10:00', close: '19:00', timezone: 'Asia/Kolkata' },
		displayOptions: show('campaign', 'create'),
		description: 'Calls are only placed inside these hours',
		options: hoursFields,
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show('campaign', 'create'),
		options: campaignFields,
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show('campaign', 'update'),
		options: [
			{
				displayName: 'Agent Name or ID',
				name: 'agent_id',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getAgents' },
				default: '',
				description:
					'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
			},
			...campaignFields,
			{ displayName: 'Name', name: 'name', type: 'string', default: '' },
		],
	},
	{
		displayName: 'Calling Hours',
		name: 'hours',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show('campaign', 'update'),
		description: 'The parts you leave out stay as they are',
		options: hoursFields,
	},

	// Agents
	picker('Agent', 'agentId', 'searchAgents', show('agent', 'delete', 'get', 'update')),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show('agent', 'create'),
		options: agentFields,
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show('agent', 'update'),
		options: [...agentFields, { displayName: 'Name', name: 'name', type: 'string', default: '' }],
	},

	// Speech
	{
		displayName: 'Text',
		name: 'text',
		type: 'string',
		typeOptions: { rows: 4 },
		required: true,
		default: '',
		displayOptions: show('speech', 'create'),
		description: 'The text to speak, up to 5,000 characters',
	},
	{
		displayName: 'Voice Name or ID',
		name: 'voice',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getVoices' },
		required: true,
		default: '',
		displayOptions: show('speech', 'create'),
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show('speech', 'create'),
		options: [
			{
				displayName: 'Format',
				name: 'format',
				type: 'options',
				options: [
					{ name: 'Mu-Law', value: 'mulaw' },
					{ name: 'PCM', value: 'pcm' },
					{ name: 'WAV', value: 'wav' },
				],
				default: 'wav',
			},
			{
				displayName: 'Put Output File in Field',
				name: 'binaryPropertyName',
				type: 'string',
				default: 'data',
				hint: 'The name of the output binary field to put the file in',
			},
			{
				displayName: 'Style',
				name: 'style',
				type: 'string',
				default: '',
				placeholder: 'e.g. calm and reassuring',
				description: 'How to say the text, in a few words',
			},
		],
	},

	// Lists
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		displayOptions: { show: { operation: ['getAll', 'getContacts'] } },
		description: 'Whether to return all results or only up to a given limit',
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		displayOptions: { show: { operation: ['getAll', 'getContacts'], returnAll: [false] } },
		description: 'Max number of results to return',
	},
	{
		displayName: 'Simplify',
		name: 'simplify',
		type: 'boolean',
		default: true,
		displayOptions: show(['call', 'campaign', 'agent'], 'get', 'getAll'),
		description: 'Whether to return a simplified version of the response instead of the raw data',
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show('call', 'getAll'),
		options: [
			{
				displayName: 'Agent Name or ID',
				name: 'agent',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getAgents' },
				default: '',
				description:
					'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
			},
			{
				displayName: 'Answered By',
				name: 'answered_by',
				type: 'options',
				options: [
					{ name: 'Answering Machine', value: 'machine' },
					{ name: 'Person', value: 'human' },
				],
				default: 'human',
			},
			{
				displayName: 'Direction',
				name: 'direction',
				type: 'options',
				options: [
					{ name: 'Inbound', value: 'inbound' },
					{ name: 'Outbound', value: 'outbound' },
				],
				default: 'outbound',
			},
			{
				displayName: 'Met the Success Rule',
				name: 'success',
				type: 'options',
				options: [
					{ name: 'No', value: 'no' },
					{ name: 'Yes', value: 'yes' },
				],
				default: 'yes',
			},
			{
				displayName: 'Phone Number',
				name: 'number',
				type: 'string',
				default: '',
				description: 'Digits to find in the calling or the called number',
			},
			{ displayName: 'Started After', name: 'from', type: 'dateTime', default: '' },
			{ displayName: 'Started Before', name: 'to', type: 'dateTime', default: '' },
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				options: [
					{ name: 'Busy', value: 'busy' },
					{ name: 'Completed', value: 'completed' },
					{ name: 'Failed', value: 'failed' },
					{ name: 'In Progress', value: 'in_progress' },
					{ name: 'No Answer', value: 'no_answer' },
					{ name: 'Ringing', value: 'ringing' },
				],
				default: 'completed',
			},
		],
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show('campaign', 'getContacts'),
		options: [
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				options: [
					{ name: 'Calling', value: 'calling' },
					{ name: 'Cancelled', value: 'cancelled' },
					{ name: 'Done', value: 'done' },
					{ name: 'Failed', value: 'failed' },
					{ name: 'Pending', value: 'pending' },
					{ name: 'Skipped', value: 'skipped' },
				],
				default: 'done',
			},
		],
	},
];
