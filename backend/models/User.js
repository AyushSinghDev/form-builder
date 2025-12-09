const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    airtableUserId: {
        type: String,
        required: true,
        unique: true
    },
    email: {
        type: String,
        required: true
    },
    name: {
        type: String,
        default: ''
    },
    accessToken: {
        type: String,
        required: true
    },
    refreshToken: {
        type: String,
        required: true
    },
    tokenExpiresAt: {
        type: Date,
        required: true
    },
    tokenScope: {
        type: String
    },
    loginTimestamp: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

userSchema.methods.getDecryptedAccessToken = function () {
    return this.accessToken;
};

userSchema.methods.getDecryptedRefreshToken = function () {
    return this.refreshToken;
};

userSchema.methods.isTokenExpired = function () {
    return new Date() >= this.tokenExpiresAt;
};

module.exports = mongoose.model('User', userSchema);
