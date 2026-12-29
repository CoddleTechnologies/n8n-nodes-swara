# @swara-ai/n8n-nodes-swara

This is an n8n community node for [Swara](https://voice.swara-ai.com), AI voice agents that make and answer phone calls. Place calls, run calling campaigns, manage agents and turn text into speech from your workflows, and start a workflow when a call ends.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.

[Installation](#installation) · [Credentials](#credentials) · [Operations](#operations) · [Trigger](#trigger) · [Example workflows](#example-workflows) · [Good to know](#good-to-know) · [Compatibility](#compatibility) · [Resources](#resources)

## Installation

In n8n, open **Settings → Community nodes → Install** and enter `@swara-ai/n8n-nodes-swara`. See n8n's [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) for other ways.

## Credentials

1. In your Swara dashboard, open **API keys** and create a key. Leave everything under **Can use** ticked to use every action.
2. In n8n, create a **Swara API** credential and paste the key. Leave **Base URL** as it is.

| To use        | The key needs                                              |
| ------------- | ---------------------------------------------------------- |
| Call          | Calls (and Agents, to pick an agent from the list)         |
| Campaign      | Campaigns (and Agents, to pick an agent from the list)     |
| Agent         | Agents (and Text to speech, to pick a voice from the list) |
| Speech, Voice | Text to speech                                             |
| Phone Number  | Calls, Agents or Campaigns                                 |
| Swara Trigger | Webhooks (and Agents, to filter by agent)                  |

n8n's connection test lists your phone numbers, so it shows an error for a key that only has Text to speech or Webhooks. Such a key still works for those actions.

## Operations

| Resource     | Operations                                                                              |
| ------------ | --------------------------------------------------------------------------------------- |
| Call         | Make, Get, Get Many                                                                     |
| Campaign     | Create, Update, Delete, Get, Get Many, Add Contacts, Get Contacts, Start, Pause, Cancel |
| Agent        | Create, Update, Delete, Get, Get Many                                                   |
| Phone Number | Get Many                                                                                |
| Speech       | Create (an audio file)                                                                  |
| Voice        | Get Many                                                                                |

- **Variables** fill the placeholders in your agent. A variable named `customer_name` replaces `{{customer_name}}` in its instructions and messages.
- **Update** changes only the fields you add.
- **Simplify** (on by default for Get and Get Many) returns up to 10 of the most used fields of a call, campaign or agent. Turn it off for the full record.
- **Add Contacts** sends all input items together, and returns one item per campaign with how many were added.

## Trigger

**Swara Trigger** starts the workflow when a call ends, with the transcript, summary, captured details and a recording link that works for 24 hours. It adds a webhook to your Swara account when you activate the workflow and removes it when you deactivate it. Every request's signature is checked.

- Your n8n must be reachable from the internet over a public address.
- Swara allows 10 webhooks per account. Each active workflow with this trigger uses one.
- An agent with its **Post-call webhook** set to skip all-agents webhooks doesn't reach the trigger.
- Swara sends an event again if n8n doesn't answer, so the same call can occasionally arrive twice. `delivery_id` is the same each time.
- **Send test** in the Swara dashboard checks the connection but doesn't start the workflow. To try a workflow, listen for a test event in n8n and make a call.

## Example workflows

**Call new leads:** Google Sheets Trigger (row added) → Swara (Call: Make), with **To** set to `{{ $json.phone }}` and a variable `customer_name` set to `{{ $json.name }}`.

**Save every call's result:** Swara Trigger → Google Sheets (append row) with `{{ $json.to }}`, `{{ $json.summary }}` and `{{ $json.details }}`.

**Run a daily campaign:** Schedule Trigger → Swara (Campaign: Create) → your contact list → Swara (Campaign: Add Contacts) → Swara (Campaign: Start).

## Good to know

- Calls and speech are charged to your Swara balance as usual. Try a workflow with one item before running it on a full list.
- Be careful with **Retry On Fail** on Call: Make. If a call was placed but the answer got lost, a retry calls the person again.
- An account can have 5 outbound calls ringing or in progress at once. For a longer list, use a campaign.
- Call handling settings such as captured details, answering hours and success rules are edited in the Swara dashboard. Updating an agent from n8n leaves them as they are.

## Compatibility

Tested with n8n 3.7.6 and 2.50.21.

## Resources

- [Swara API documentation](https://voice.swara-ai.com/docs/api)
- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)

## License

[MIT](LICENSE.md)
