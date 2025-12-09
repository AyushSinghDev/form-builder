const express = require('express');
const { protect } = require('../middleware/auth');
const airtableService = require('../services/airtableService');

const router = express.Router();

/**
 * @route   
 * @desc    
 */
router.get('/bases', protect, async (req, res) => {
    try {
        const accessToken = req.user.getDecryptedAccessToken();

        // Check if token is expired
        if (req.user.isTokenExpired()) {
            return res.status(401).json({ message: 'Token expired, please refresh' });
        }

        const bases = await airtableService.getBases(accessToken);

        res.json({
            bases: bases.map(base => ({
                id: base.id,
                name: base.name,
                permissionLevel: base.permissionLevel
            }))
        });

    }catch(error){
        console.error('Get bases error:', error.response?.data || error.message);
        res.status(500).json({ message: 'Failed to fetch bases' });
    }
});

/**
 * @route   
 * @desc    
 */
router.get('/bases/:baseId/tables', protect, async (req, res) => {
    try {
        const { baseId } = req.params;
        const accessToken = req.user.getDecryptedAccessToken();

        const tables = await airtableService.getBaseSchema(accessToken, baseId);

        res.json({
            tables: tables.map(table => ({
                id: table.id,
                name: table.name,
                description: table.description,
                fieldCount: table.fields?.length || 0
            }))
        });

    } catch (error) {
        console.error('Get tables error:', error.response?.data || error.message);
        res.status(500).json({ message: 'Failed to fetch tables' });
    }
});

/**
 * @route   
 * @desc    
 */
router.get('/bases/:baseId/tables/:tableId/fields', protect, async (req, res) => {
    try {
        const { baseId, tableId } = req.params;
        const accessToken = req.user.getDecryptedAccessToken();

        const fields = await airtableService.getTableFields(accessToken, baseId, tableId);

        res.json({
            fields,
            supportedTypes: airtableService.SUPPORTED_FIELD_TYPES
        });

    }catch(error){
        console.error('Get fields error:', error.response?.data || error.message);
        res.status(500).json({ message: 'Failed to fetch fields' });
    }
});

module.exports = router;
