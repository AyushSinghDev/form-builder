const AIRTABLE_PAT = process.env.AIRTABLE_PAT;
const axios = require('axios');
const baseId = 'appj1kL8Y0iLT89dV';
const webhookId = 'achgeEl00I00Qwj2d';

async function checkPayloads() {
    try {
        const response = await axios.get(
            `https://api.airtable.com/v0/bases/${baseId}/webhooks/${webhookId}/payloads`,
            {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            }
        );
        
        console.log('Total payloads:', response.data.payloads?.length || 0);
        
        if (response.data.payloads && response.data.payloads.length > 0) {
            console.log('\n=== Latest Payload ===');
            const latest = response.data.payloads[0];
            console.log('Cursor:', latest.cursor);
            console.log('Changed tables:', Object.keys(latest.changedTablesById || {}).length);
            
            for (const [tableId, changes] of Object.entries(latest.changedTablesById || {})) {
                console.log(`\nTable ${tableId}:`);
                console.log('  Created:', Object.keys(changes.createdRecordsById || {}).length);
                console.log('  Changed:', Object.keys(changes.changedRecordsById || {}).length);
                console.log('  Destroyed:', (changes.destroyedRecordIds || []).length);
                if (changes.destroyedRecordIds && changes.destroyedRecordIds.length > 0) {
                    console.log('  Destroyed IDs:', changes.destroyedRecordIds);
                }
            }
        } else {
            console.log('No pending payloads. Airtable may have already sent notifications.');
        }
    } catch (error) {
        console.error('Error:', error.response?.data || error.message);
    }
}

checkPayloads();

