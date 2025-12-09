const mongoose = require('mongoose');

const conditionSchema = new mongoose.Schema({
    questionKey: {
        type: String,
        required: true
    },
    operator: {
        type: String,
        enum: ['equals', 'notEquals', 'contains'],
        required: true
    },
    value: {
        type: mongoose.Schema.Types.Mixed,
        required: true
    }
}, { _id: false });

const conditionalRulesSchema = new mongoose.Schema({
    logic: {
        type: String,
        enum: ['AND', 'OR'],
        default: 'AND'
    },
    conditions: [conditionSchema]
}, { _id: false });

const questionSchema = new mongoose.Schema({
    questionKey: {
        type: String,
        required: true
    },
    airtableFieldId: {
        type: String,
        required: true
    },
    airtableFieldName: {
        type: String,
        required: true
    },
    label: {
        type: String,
        required: true
    },
    type: {
        type: String,
        enum: ['singleLineText', 'multilineText', 'singleSelect', 'multipleSelects', 'multipleAttachments'],
        required: true
    },
    options: [{
        type: String
    }],
    required: {
        type: Boolean,
        default: false
    },
    conditionalRules: conditionalRulesSchema
}, { _id: false });

const formSchema = new mongoose.Schema({
    owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    title: {
        type: String,
        required: true,
        default: 'Untitled Form'
    },
    description: {
        type: String,
        default: ''
    },
    airtableBaseId: {
        type: String,
        required: true
    },
    airtableBaseName: {
        type: String
    },
    airtableTableId: {
        type: String,
        required: true
    },
    airtableTableName: {
        type: String
    },
    questions: [questionSchema],
    isPublished: {
        type: Boolean,
        default: false
    },
    webhookId: {
        type: String
    }
}, {
    timestamps: true
});

// Index for efficient queries
formSchema.index({ owner: 1, createdAt: -1 });

module.exports = mongoose.model('Form', formSchema);
