const express = require('express');
const { protect } = require('../middleware/auth');
const Form = require('../models/Form');
const airtableService = require('../services/airtableService');

const router = express.Router();

/**
 * @route  
 * @desc   
 */
router.post('/', protect, async (req, res) => {
    try {
        const {
            title,
            description,
            airtableBaseId,
            airtableBaseName,
            airtableTableId,
            airtableTableName,
            questions
        } = req.body;

        if (!airtableBaseId || !airtableTableId || !questions || questions.length === 0) {
            return res.status(400).json({
                message: 'Base ID, Table ID, and at least one question are required'
            });
        }
        const invalidQuestions = questions.filter(q =>
            !airtableService.SUPPORTED_FIELD_TYPES.includes(q.type)
        );

        if (invalidQuestions.length > 0) {
            return res.status(400).json({
                message: 'Unsupported field types detected',
                invalidTypes: invalidQuestions.map(q => ({ key: q.questionKey, type: q.type }))
            });
        }
        const form = await Form.create({
            owner: req.user._id,
            title: title || 'Untitled Form',
            description: description || '',
            airtableBaseId,
            airtableBaseName,
            airtableTableId,
            airtableTableName,
            questions,
            isPublished: false
        });
        res.status(201).json({
            message: 'Form created successfully',
            form: {
                id: form._id,
                title: form.title,
                questionsCount: form.questions.length
            }
        });

    } catch (error) {
        console.error('Create form error:', error);
        res.status(500).json({ message: 'Failed to create form' });
    }
});

/**
 * @route   
 * @desc    
 */
router.get('/', protect, async (req, res) => {
    try {
        const forms = await Form.find({ owner: req.user._id })
            .select('-questions')
            .sort({ createdAt: -1 });

        res.json({
            forms: forms.map(form => ({
                id: form._id,
                title: form.title,
                description: form.description,
                airtableBaseName: form.airtableBaseName,
                airtableTableName: form.airtableTableName,
                isPublished: form.isPublished,
                createdAt: form.createdAt,
                updatedAt: form.updatedAt
            }))
        });

    } catch (error) {
        console.error('Get forms error:', error);
        res.status(500).json({ message: 'Failed to fetch forms' });
    }
});

/**
 * @route   
 * @desc    
 */
router.get('/:formId', async (req, res) => {
    try {
        const form = await Form.findById(req.params.formId);

        if (!form) {
            return res.status(404).json({ message: 'Form not found' });
        }

        res.json({
            form: {
                id: form._id,
                title: form.title,
                description: form.description,
                questions: form.questions.map(q => ({
                    questionKey: q.questionKey,
                    label: q.label,
                    type: q.type,
                    options: q.options,
                    required: q.required,
                    conditionalRules: q.conditionalRules
                })),
                isPublished: form.isPublished
            }
        });

    } catch (error) {
        console.error('Get form error:', error);
        res.status(500).json({ message: 'Failed to fetch form' });
    }
});

/**
 * @route   
 * @desc    
 */
router.put('/:formId', protect, async (req, res) => {
    try {
        const form = await Form.findOne({
            _id: req.params.formId,
            owner: req.user._id
        });

        if (!form) {
            return res.status(404).json({ message: 'Form not found' });
        }

        const { title, description, questions, isPublished } = req.body;

        if (title) form.title = title;
        if (description !== undefined) form.description = description;
        if (questions) form.questions = questions;
        if (isPublished !== undefined) form.isPublished = isPublished;

        await form.save();

        res.json({
            message: 'Form updated successfully',
            form: {
                id: form._id,
                title: form.title,
                isPublished: form.isPublished
            }
        });

    } catch (error) {
        console.error('Update form error:', error);
        res.status(500).json({ message: 'Failed to update form' });
    }
});

/**
 * @route
 * @desc 
 */
router.delete('/:formId', protect, async (req, res) => {
    try {
        const form = await Form.findOneAndDelete({
            _id: req.params.formId,
            owner: req.user._id
        });

        if (!form) {
            return res.status(404).json({ message: 'Form not found' });
        }

        res.json({ message: 'Form deleted successfully' });

    } catch (error) {
        console.error('Delete form error:', error);
        res.status(500).json({ message: 'Failed to delete form' });
    }
});

/**
 * @route   
 * @desc    
 */
router.post('/:formId/publish', protect, async (req, res) => {
    try {
        const form = await Form.findOne({
            _id: req.params.formId,
            owner: req.user._id
        });

        if (!form) {
            return res.status(404).json({ message: 'Form not found' });
        }

        form.isPublished = true;
        if (req.body.registerWebhook) {
            try {
                const accessToken = req.user.getDecryptedAccessToken();
                const webhookUrl = `${process.env.BACKEND_URL || 'http://localhost:5000'}/api/webhooks/airtable`;

                const webhook = await airtableService.registerWebhook(
                    accessToken,
                    form.airtableBaseId,
                    webhookUrl,
                    form.airtableTableId
                );

                form.webhookId = webhook.id;
            } catch (webhookError) {
                console.error('Webhook registration failed:', webhookError.response?.data || webhookError.message);
            }
        }

        await form.save();

        res.json({
            message: 'Form published successfully',
            formUrl: `/form/${form._id}`,
            webhookRegistered: !!form.webhookId
        });

    } catch (error) {
        console.error('Publish form error:', error);
        res.status(500).json({ message: 'Failed to publish form' });
    }
});

module.exports = router;
