import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class SwaraApi implements ICredentialType {
	name = 'swaraApi';

	displayName = 'Swara API';

	icon: Icon = { light: 'file:../icons/swara.svg', dark: 'file:../icons/swara.dark.svg' };

	documentationUrl = 'https://github.com/CoddleTechnologies/n8n-nodes-swara?tab=readme-ov-file#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			placeholder: 'sk_live_...',
			description:
				'Create one in your Swara dashboard under API keys. Leave everything under "Can use" ticked to use every action.',
		},
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			required: true,
			default: 'https://voice.swara-ai.com',
			description: 'Leave as it is unless Swara gave you a different address',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl.replace(/\\/+$/, "")}}',
			url: '/v1/numbers',
		},
	};
}
