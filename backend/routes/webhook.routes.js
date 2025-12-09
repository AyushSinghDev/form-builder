//This was my first time working with Webhook so took help of AI for the webhook part

const express = require('express');
const Response = require('../models/Response');
const Form = require('../models/Form');
const airtableService = require('../services/airtableService');

const router = express.Router();

/**
 * @route   
 * @desc    
 */
router.post('/airtable', async (req, res) => {
    try {
        const { base, webhook, timestamp } = req.body;

        console.log('Webhook received:', { base: base?.id, webhook: webhook?.id, timestamp });

        if (!base || !webhook) {
            return res.status(200).json({ message: 'Webhook acknowledged' });
        }

        const baseId = base.id;
        const webhookId = webhook.id;

        let form = await Form.findOne({ webhookId }).populate('owner');

        if (!form) {
            form = await Form.findOne({ airtableBaseId: baseId }).populate('owner');
            if (!form) {
                console.log('No form found for webhook:', webhookId);
                return res.status(200).json({ message: 'No form associated' });
            }
            if (!form.webhookId) {
                form.webhookId = webhookId;
                await form.save();
                console.log('Persisted webhookId on form', form._id.toString());
            }
        }

        if (!form.owner) {
            console.error('Form has no owner; cannot decrypt token');
            return res.status(200).json({ message: 'No form owner' });
        }

        const accessToken = form ? form.owner.getDecryptedAccessToken() : null;

        if (!accessToken) {
            console.error('No access token available');
            return res.status(200).json({ message: 'No access token' });
        }
        try {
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

                if (hasMore) {
                    console.log('Fetching more payloads, cursor:', cursor);
                }
            }
            console.log('Total webhook payloads to process:', allPayloads.length);
            for (const payload of allPayloads) {
                console.log('Processing payload cursor:', payload?.cursor);
                await processWebhookPayload(payload, form);
            }

        } catch (payloadError) {
            console.error('Error fetching payloads:', payloadError.response?.data || payloadError.message);
        }

        res.status(200).json({ message: 'Webhook processed' });

    } catch (error) {
        console.error('Webhook error:', error);
        res.status(200).json({ message: 'Webhook received with errors' });
    }
});

async function processWebhookPayload(payload, form) {
    const { changedTablesById } = payload;

    if (!changedTablesById) {
        console.log('No changed tables in payload');
        return;
    }
    const fieldIdToQuestionKey = {};
    for (const q of form.questions || []) {
        if (q.airtableFieldId && q.questionKey) {
            fieldIdToQuestionKey[q.airtableFieldId] = q.questionKey;
        }
    }

    for (const [tableId, tableChanges] of Object.entries(changedTablesById)) {
        console.log('Processing table changes', {
            tableId,
            expectedTable: form.airtableTableId,
            created: Object.keys(tableChanges.createdRecordsById || {}).length,
            changed: Object.keys(tableChanges.changedRecordsById || {}).length,
            destroyed: (tableChanges.destroyedRecordIds || []).length
        });
        if (form.airtableTableId && tableId !== form.airtableTableId) {
            console.log('Skipping table (not the configured one for this form)');
            continue;
        }
        if (tableChanges.createdRecordsById) {
            for (const [recordId, record] of Object.entries(tableChanges.createdRecordsById)) {
                console.log('Record created in Airtable:', recordId);
            }
        }
        if (tableChanges.changedRecordsById) {
            for (const [recordId, changes] of Object.entries(tableChanges.changedRecordsById)) {
                console.log('Record changed in Airtable:', recordId);
                const response = await Response.findOne({
                    airtableRecordId: recordId,
                    formId: form._id
                });

                if (response) {
                    if (changes.current?.cellValuesByFieldId) {
                        const cells = changes.current.cellValuesByFieldId;
                        let didUpdate = false;

                        for (const [fieldId, value] of Object.entries(cells)) {
                            const questionKey = fieldIdToQuestionKey[fieldId];
                            if (!questionKey) continue;
                            response.answers = response.answers || {};
                            response.answers[questionKey] = value;
                            didUpdate = true;
                        }

                        if (didUpdate) {
                            response.updatedAt = new Date();
                            await response.save();
                            console.log('Updated response:', response._id);
                        }
                    } else {
                        console.log('No cellValuesByFieldId for changed record', recordId);
                    }
                } else {
                    console.log('No local response found for changed record', recordId);
                }
            }
        }

        if (tableChanges.destroyedRecordIds && tableChanges.destroyedRecordIds.length > 0) {
            console.log('Found destroyed records:', tableChanges.destroyedRecordIds);
            const updateResult = await Response.updateMany(
                {
                    airtableRecordId: { $in: tableChanges.destroyedRecordIds },
                    formId: form._id
                },
                {
                    status: 'deletedInAirtable'
                }
            );

            console.log(`Marked ${updateResult.modifiedCount} responses as deleted for records:`, tableChanges.destroyedRecordIds);
        }
    }
}

/**
 * @route   
 * @desc    
 */
router.get('/airtable/test', (req, res) => {
    res.json({
        message: 'Webhook endpoint is active',
        timestamp: new Date().toISOString()
    });
});

module.exports = router;
