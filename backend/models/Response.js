const mongoose = require('mongoose');

const responseSchema = new mongoose.Schema({
    formId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Form',
        required: true
    },
    airtableRecordId: {
        type: String,
        required: true
    },
    answers: {
        type: mongoose.Schema.Types.Mixed,
        required: true
    },
    status: {
        type: String,
        enum: ['active', 'deletedInAirtable'],
        default: 'active'
    }
}, {
    timestamps: true
});

responseSchema.index({ formId: 1, createdAt: -1 });
responseSchema.index({ airtableRecordId: 1 });

module.exports = mongoose.model('Response', responseSchema);
