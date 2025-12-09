const axios = require('axios');
const AIRTABLE_PAT = process.env.AIRTABLE_PAT;
const baseId = 'appj1kL8Y0iLT89dV';
const webhookId = 'achgeEl00I00Qwj2d';

axios.get(`https://api.airtable.com/v0/bases/${baseId}/webhooks`, {
    headers: {
        'Authorization': `Bearer ${token}`
    }
})
.then(response => {
    const webhook = response.data.webhooks.find(w => w.id === webhookId);
    if (webhook) {
        console.log('Webhook Status:');
        console.log('  ID:', webhook.id);
        console.log('  Enabled:', webhook.isEnabled);
        console.log('  Expires:', webhook.expirationTime);
        console.log('  URL:', webhook.notificationUrl);
        console.log('  Last notification:', webhook.lastNotificationResult?.timestamp);
    } else {
        console.log('Webhook not found! Need to re-register.');
    }
})
.catch(error => {
    console.error('Error:', error.response?.data || error.message);
});

