const mongoose = require('mongoose');
const Form = require('./models/Form');
const Response = require('./models/Response');
const User = require('./models/User');
const airtableService = require('./services/airtableService');
require('dotenv').config();

const baseId = 'appj1kL8Y0iLT89dV';
const webhookId = 'achgeEl00I00Qwj2d';
const tableId = 'tblOmf1jPuVHkAY6U';

async function processAllPayloads() {
    try {
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/formbuilder');
        
        let form = await Form.findOne({ webhookId }).populate('owner');
        if (!form) {
            form = await Form.findOne({ airtableBaseId: baseId }).populate('owner');
        }
        if (!form || !form.owner) {
            console.log('Form not found or has no owner');
            return;
        }
        
        const accessToken = form.owner.getDecryptedAccessToken();
        
        let allPayloads = [];
        let cursor = null;
        let hasMore = true;
        
        while (hasMore) {
            const payloads = await airtableService.getWebhookPayloads(
                accessToken,
                baseId,
                webhookId,
                cursor
            );
            
            if (payloads?.payloads && payloads.payloads.length > 0) {
                allPayloads = allPayloads.concat(payloads.payloads);
            }
            
            cursor = payloads?.cursor;
            hasMore = !!cursor;
        }
        
        console.log(`Found ${allPayloads.length} total payloads`);
        
        let totalDestroyed = 0;
        for (const payload of allPayloads) {
            const { changedTablesById } = payload;
            if (!changedTablesById) continue;
            
            for (const [tableIdKey, tableChanges] of Object.entries(changedTablesById)) {
                if (tableIdKey !== tableId) continue;
                
                if (tableChanges.destroyedRecordIds && tableChanges.destroyedRecordIds.length > 0) {
                    console.log(`\nFound ${tableChanges.destroyedRecordIds.length} destroyed records in payload`);
                    for (const recordId of tableChanges.destroyedRecordIds) {
                        console.log('  Destroyed:', recordId);
                        const response = await Response.findOneAndUpdate(
                            { airtableRecordId: recordId, formId: form._id },
                            { status: 'deletedInAirtable' },
                            { new: true }
                        );
                        if (response) {
                            console.log(`  ✅ Updated response ${response._id} to deletedInAirtable`);
                            totalDestroyed++;
                        } else {
                            console.log(`  ❌ No response found for ${recordId}`);
                        }
                    }
                }
            }
        }
        
        console.log(`\n✅ Processed ${totalDestroyed} deleted records`);
        await mongoose.disconnect();
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

processAllPayloads();

