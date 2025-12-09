const axios = require('axios');
const AIRTABLE_PAT = process.env.AIRTABLE_PAT;
const baseId = 'appj1kL8Y0iLT89dV';
const webhookId = 'achgeEl00I00Qwj2d';

axios.post(`https://api.airtable.com/v0/bases/${baseId}/webhooks/${webhookId}/refresh`, {}, {
    headers: {
        'Authorization': `Bearer ${token}`
    }
})
.then(response => {
    console.log('✅ Webhook refreshed successfully!');
    console.log('New expiration:', response.data.expirationTime);
    console.log('Webhook is now active and will receive notifications.');
})
.catch(error => {
    console.error('❌ Error refreshing webhook:', error.response?.data || error.message);
    if (error.response?.status === 404) {
        console.log('Webhook not found - may need to re-register');
    }
});

