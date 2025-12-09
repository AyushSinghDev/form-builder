const express = require('express');
const axios = require('axios');
const crypto = require('crypto');
const User = require('../models/User');
const { generateToken } = require('../middleware/auth');
const airtableService = require('../services/airtableService');

const router = express.Router();
const pkceStore = new Map();

/**
 * @route   
 * @desc    
 */
router.get('/airtable', (req, res) => {
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto
        .createHash('sha256')
        .update(codeVerifier)
        .digest('base64url');

    const state = crypto.randomBytes(16).toString('hex');

    pkceStore.set(state, {
        codeVerifier,
        createdAt: Date.now()
    });

    for (const [key, value] of pkceStore.entries()) {
        if (Date.now() - value.createdAt > 10 * 60 * 1000) {
            pkceStore.delete(key);
        }
    }
    const authUrl = new URL('https://airtable.com/oauth2/v1/authorize');
    authUrl.searchParams.set('client_id', process.env.AIRTABLE_CLIENT_ID);
    authUrl.searchParams.set('redirect_uri', process.env.AIRTABLE_REDIRECT_URI);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', 'data.records:read data.records:write schema.bases:read webhook:manage');
    authUrl.searchParams.set('state', state);
    authUrl.searchParams.set('code_challenge', codeChallenge);
    authUrl.searchParams.set('code_challenge_method', 'S256');

    res.redirect(authUrl.toString());
});

/**
 * @route   
 * @desc    
 */
router.get('/airtable/callback', async (req, res) => {
    const { code, state, error } = req.query;

    if (error) {
        console.error('OAuth error:', error);
        return res.redirect(`${process.env.FRONTEND_URL}/login?error=${error}`);
    }

    if (!code || !state) {
        return res.redirect(`${process.env.FRONTEND_URL}/login?error=missing_params`);
    }
    const pkceData = pkceStore.get(state);
    if (!pkceData) {
        return res.redirect(`${process.env.FRONTEND_URL}/login?error=invalid_state`);
    }

    pkceStore.delete(state);

    try {
        const tokenResponse = await axios.post('https://airtable.com/oauth2/v1/token',new URLSearchParams({
                grant_type: 'authorization_code',
                code,
                redirect_uri: process.env.AIRTABLE_REDIRECT_URI,
                client_id: process.env.AIRTABLE_CLIENT_ID,
                code_verifier: pkceData.codeVerifier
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

        const { access_token, refresh_token, expires_in, scope } = tokenResponse.data;
        const userInfo = await airtableService.getUserInfo(access_token);
        const tokenExpiresAt = new Date(Date.now() + expires_in * 1000);
        let user = await User.findOne({ airtableUserId: userInfo.id });

        if (user) {
            await User.deleteOne({ airtableUserId: userInfo.id });
        }
        user = await User.create({
            airtableUserId: userInfo.id,
            email: userInfo.email || 'unknown@airtable.com',
            name: userInfo.email?.split('@')[0] || 'Airtable User',
            accessToken: access_token,
            refreshToken: refresh_token,
            tokenExpiresAt,
            tokenScope: scope,
            loginTimestamp: new Date()
        });
        const jwtToken = generateToken(user._id);
        res.redirect(`${process.env.FRONTEND_URL}/auth/callback?token=${jwtToken}`);

    } catch (error) {
        console.error('Token exchange error details:');
        console.error('Error message:', error.message);
        console.error('Error response:', JSON.stringify(error.response?.data, null, 2));
        console.error('Error status:', error.response?.status);
        res.redirect(`${process.env.FRONTEND_URL}/login?error=token_exchange_failed`);
    }
});

/**
 * @route   
 * @desc    
 */
router.post('/refresh', async (req, res) => {
    const { userId } = req.body;

    try {
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        const refreshToken = user.getDecryptedRefreshToken();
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

        const { access_token, refresh_token: new_refresh_token, expires_in } = tokenResponse.data;
        user.accessToken = access_token;
        user.refreshToken = new_refresh_token;
        user.tokenExpiresAt = new Date(Date.now() + expires_in * 1000);
        await user.save();

        res.json({ message: 'Token refreshed successfully' });

    } catch (error) {
        console.error('Token refresh error:', error.response?.data || error.message);
        res.status(500).json({ message: 'Failed to refresh token' });
    }
});

/**
 * @route   
 * @desc    
 */
router.get('/me', async (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
        return res.status(401).json({ message: 'No token provided' });
    }
    try {
        const jwt = require('jsonwebtoken');
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id).select('-accessToken -refreshToken -__v');

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.json({
            id: user._id,
            airtableUserId: user.airtableUserId,
            email: user.email,
            name: user.name,
            loginTimestamp: user.loginTimestamp
        });

    } catch (error) {
        res.status(401).json({ message: 'Invalid token' });
    }
});

/**
 * @route   
 * @desc    
 */
router.post('/logout', (req, res) => {
    res.json({ message: 'Logged out successfully' });
});

module.exports = router;
