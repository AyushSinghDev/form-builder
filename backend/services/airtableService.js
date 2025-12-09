const axios = require('axios');
const AIRTABLE_API_BASE = 'https://api.airtable.com/v0';
const AIRTABLE_META_BASE = 'https://api.airtable.com/v0/meta';
const SUPPORTED_FIELD_TYPES = [
    'singleLineText',
    'multilineText',
    'singleSelect',
    'multipleSelects',
    'multipleAttachments'
];

function createAirtableClient(accessToken) {
    return axios.create({
        baseURL: AIRTABLE_API_BASE,
        headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
        }
    });
}

function createMetaClient(accessToken) {
    return axios.create({
        baseURL: AIRTABLE_META_BASE,
        headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
        }
    });
}

async function getBases(accessToken) {
    const client = createMetaClient(accessToken);
    const response = await client.get('/bases');
    return response.data.bases;
}

async function getBaseSchema(accessToken, baseId) {
    const client = createMetaClient(accessToken);
    const response = await client.get(`/bases/${baseId}/tables`);
    return response.data.tables;
}

async function getTableFields(accessToken, baseId, tableId) {
    const tables = await getBaseSchema(accessToken, baseId);
    const table = tables.find(t => t.id === tableId);

    if (!table) {
        throw new Error('Table not found');
    }
    const supportedFields = table.fields.filter(field =>
        SUPPORTED_FIELD_TYPES.includes(field.type)
    );

    return supportedFields.map(field => ({
        id: field.id,
        name: field.name,
        type: field.type,
        options: field.options?.choices?.map(c => c.name) || []
    }));
}
async function createRecord(accessToken, baseId, tableId, fields) {
    const client = createAirtableClient(accessToken);
    const response = await client.post(`/${baseId}/${tableId}`, {
        fields,
        typecast: true
    });
    return response.data;
}

async function getRecord(accessToken, baseId, tableId, recordId) {
    const client = createAirtableClient(accessToken);
    const response = await client.get(`/${baseId}/${tableId}/${recordId}`);
    return response.data;
}

async function updateRecord(accessToken, baseId, tableId, recordId, fields) {
    const client = createAirtableClient(accessToken);
    const response = await client.patch(`/${baseId}/${tableId}/${recordId}`, {
        fields,
        typecast: true
    });
    return response.data;
}

async function getUserInfo(accessToken) {
    const response = await axios.get('https://api.airtable.com/v0/meta/whoami', {
        headers: {
            'Authorization': `Bearer ${accessToken}`
        }
    });
    return response.data;
}

async function registerWebhook(accessToken, baseId, notificationUrl, tableId) {
    const response = await axios.post(
        `https://api.airtable.com/v0/bases/${baseId}/webhooks`,
        {
            notificationUrl,
            specification: {
                options: {
                    filters: {
                        dataTypes: ['tableData'],
                        recordChangeScope: tableId
                    }
                }
            }
        },
        {
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json'
            }
        }
    );
    return response.data;
}

async function listWebhooks(accessToken, baseId) {
    const response = await axios.get(
        `https://api.airtable.com/v0/bases/${baseId}/webhooks`,
        {
            headers: {
                'Authorization': `Bearer ${accessToken}`
            }
        }
    );
    return response.data.webhooks;
}

async function getWebhookPayloads(accessToken, baseId, webhookId, cursor) {
    let url = `https://api.airtable.com/v0/bases/${baseId}/webhooks/${webhookId}/payloads`;
    if (cursor) {
        url += `?cursor=${cursor}`;
    }

    const response = await axios.get(url, {
        headers: {
            'Authorization': `Bearer ${accessToken}`
        }
    });
    return response.data;
}

module.exports = {
    SUPPORTED_FIELD_TYPES,
    getBases,
    getBaseSchema,
    getTableFields,
    createRecord,
    getRecord,
    updateRecord,
    getUserInfo,
    registerWebhook,
    listWebhooks,
    getWebhookPayloads
};
