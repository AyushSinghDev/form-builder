const express = require('express');
const Form = require('../models/Form');
const Response = require('../models/Response');
const User = require('../models/User');
const airtableService = require('../services/airtableService');
const { validateRequiredFields, validateSelectOptions, getVisibleQuestions } = require('../utils/conditionalLogic');

const router = express.Router();

/**
 * @route  
 * @desc 
 */
router.post('/:formId/responses', async (req, res) => {
    try {
        const { answers } = req.body;

        if (!answers || typeof answers !== 'object') {
            return res.status(400).json({ message: 'Answers are required' });
        }
        const form = await Form.findById(req.params.formId).populate('owner');

        if (!form) {
            return res.status(404).json({ message: 'Form not found' });
        }

        if (!form.isPublished) {
            return res.status(400).json({ message: 'Form is not published' });
        }

        const visibleQuestions = getVisibleQuestions(form.questions, answers);


        const requiredValidation = validateRequiredFields(form.questions, answers);
        if (!requiredValidation.isValid) {
            return res.status(400).json({
                message: 'Validation failed',
                errors: requiredValidation.errors
            });
        }
        const selectValidation = validateSelectOptions(form.questions, answers);
        if (!selectValidation.isValid) {
            return res.status(400).json({
                message: 'Validation failed',
                errors: selectValidation.errors
            });
        }

        const airtableFields = {};
        for (const question of visibleQuestions) {
            const answer = answers[question.questionKey];
            if (answer !== undefined && answer !== null && answer !== '') {
                // Handle attachment fields - format for Airtable API
                if (question.type === 'multipleAttachments' && Array.isArray(answer)) {
                    // Airtable expects: [{ url: "...", filename: "..." }]
                    airtableFields[question.airtableFieldName] = answer.map(att => ({
                        url: att.url,
                        filename: att.filename || 'file'
                    }));
                }else{
                    airtableFields[question.airtableFieldName] = answer;
                }
            }
        }

        const accessToken = form.owner.getDecryptedAccessToken();

        if (form.owner.isTokenExpired()) {
            try {
                const refreshToken = form.owner.getDecryptedRefreshToken();
                const axios = require('axios');

                const tokenResponse = await axios.post(
                    'https://airtable.com/oauth2/v1/token',
                    new URLSearchParams({
                        grant_type: 'refresh_token',
                        refresh_token: refreshToken,
                        client_id: process.env.AIRTABLE_CLIENT_ID
                    }).toString(),
                    {
                        headers: {
                            'Content-Type': 'application/x-www-form-urlencoded',
                            'Authorization': `Basic ${Buffer.from(
                                `${process.env.AIRTABLE_CLIENT_ID}:${process.env.AIRTABLE_CLIENT_SECRET}`
                            ).toString('base64')}`
                        }
                    }
                );

                form.owner.accessToken = tokenResponse.data.access_token;
                form.owner.refreshToken = tokenResponse.data.refresh_token;
                form.owner.tokenExpiresAt = new Date(Date.now() + tokenResponse.data.expires_in * 1000);
                await form.owner.save();
            } catch (refreshError) {
                console.error('Token refresh failed:', refreshError.message);
                return res.status(500).json({ message: 'Form owner authentication expired' });
            }
        }

        let airtableRecord;
        try {
            airtableRecord = await airtableService.createRecord(
                form.owner.getDecryptedAccessToken(),
                form.airtableBaseId,
                form.airtableTableId,
                airtableFields
            );
        } catch (airtableError) {
            console.error('Airtable create error:', airtableError.response?.data || airtableError.message);
            return res.status(500).json({
                message: 'Failed to save to Airtable',
                details: airtableError.response?.data?.error?.message || airtableError.message
            });
        }

        const response = await Response.create({
            formId: form._id,
            airtableRecordId: airtableRecord.id,
            answers,
            status: 'active'
        });

        res.status(201).json({
            message: 'Response submitted successfully',
            response: {
                id: response._id,
                airtableRecordId: response.airtableRecordId,
                createdAt: response.createdAt
            }
        });

    } catch (error) {
        console.error('Submit response error:', error);
        res.status(500).json({ message: 'Failed to submit response' });
    }
});

/**
 * @route   
 * @desc    
 */
router.get('/:formId/responses', async (req, res) => {
    try {
        const form = await Form.findById(req.params.formId);
        if (!form) {
            return res.status(404).json({ message: 'Form not found' });
        }

        const responses = await Response.find({ formId: req.params.formId })
            .sort({ createdAt: -1 });

        res.json({
            responses: responses.map(resp => ({
                id: resp._id,
                airtableRecordId: resp.airtableRecordId,
                answers: resp.answers,
                answersPreview: generateAnswersPreview(resp.answers, form.questions),
                status: resp.status,
                createdAt: resp.createdAt,
                updatedAt: resp.updatedAt
            })),
            total: responses.length
        });

    } catch (error) {
        console.error('Get responses error:', error);
        res.status(500).json({ message: 'Failed to fetch responses' });
    }
});

/**
 * @route   
 * @desc    
 */
router.get('/:formId/responses/:responseId', async (req, res) => {
    try {
        const response = await Response.findOne({
            _id: req.params.responseId,
            formId: req.params.formId
        });

        if (!response) {
            return res.status(404).json({ message: 'Response not found' });
        }

        res.json({ response });

    } catch (error) {
        console.error('Get response error:', error);
        res.status(500).json({ message: 'Failed to fetch response' });
    }
});

function generateAnswersPreview(answers, questions) {
    const preview = [];

    for (const question of questions.slice(0, 3)) {
        const answer = answers[question.questionKey];
        if (answer !== undefined && answer !== null) {
            let displayValue = answer;

            if (Array.isArray(answer)) {
                if (question.type === 'multipleAttachments') {
                    displayValue = answer.map(att => att.filename || att.url || 'Attachment').join(', ');
                } else {
                    displayValue = answer.join(', ');
                }
            }

            if (typeof displayValue === 'string' && displayValue.length > 50) {
                displayValue = displayValue.substring(0, 50) + '...';
            }

            preview.push({
                label: question.label,
                value: displayValue
            });
        }
    }

    return preview;
}

module.exports = router;
