// src/routes/authRoutes.js
const express = require('express');
const router = express.Router();
const { supabaseAdmin } = require('../config/supabase');
const { syncUser, optionalSyncUser } = require('../middleware/auth');

/**
 * @route   POST /api/auth/sync
 * @desc    Sync Firebase user with Supabase (call after login)
 * @access  Public (with Firebase token)
 */
router.post('/sync', syncUser, async (req, res) => {
    try {
        // User is already synced by middleware
        res.json({
            success: true,
            message: 'User synced successfully',
            user: req.user
        });
    } catch (error) {
        console.error('Sync error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to sync user'
        });
    }
});

/**
 * @route   GET /api/auth/me
 * @desc    Get current user profile
 * @access  Private
 */
router.get('/me', syncUser, async (req, res) => {
    try {
        // Get additional user data like saved items count
        const { data: savedItems, error: savedError } = await supabaseAdmin
            .from('saved_items')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', req.firebaseUid);

        if (savedError) {
            console.error('Error fetching saved items count:', savedError);
        }

        res.json({
            success: true,
            user: {
                ...req.user,
                stats: {
                    saved_items_count: savedError ? 0 : savedItems.length
                }
            }
        });
    } catch (error) {
        console.error('Get me error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get user profile'
        });
    }
});

/**
 * @route   PUT /api/auth/profile
 * @desc    Update user profile
 * @access  Private
 */
router.put('/profile', syncUser, async (req, res) => {
    try {
        const { display_name, photo_url, preferences } = req.body;

        const updates = {};
        if (display_name !== undefined) updates.display_name = display_name;
        if (photo_url !== undefined) updates.photo_url = photo_url;
        if (preferences !== undefined) updates.preferences = preferences;

        const { data: updatedUser, error } = await supabaseAdmin
            .from('profiles')
            .update(updates)
            .eq('id', req.firebaseUid)
            .select()
            .single();

        if (error) {
            console.error('Update error:', error);
            return res.status(500).json({
                success: false,
                error: 'Failed to update profile'
            });
        }

        res.json({
            success: true,
            message: 'Profile updated successfully',
            user: updatedUser
        });
    } catch (error) {
        console.error('Profile update error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to update profile'
        });
    }
});

/**
 * @route   DELETE /api/auth/account
 * @desc    Delete user account (GDPR compliance)
 * @access  Private
 */
router.delete('/account', syncUser, async (req, res) => {
    try {
        // Delete from Supabase (cascades to saved items)
        const { error: dbError } = await supabaseAdmin
            .from('profiles')
            .delete()
            .eq('id', req.firebaseUid);

        if (dbError) {
            console.error('Supabase deletion error:', dbError);
            return res.status(500).json({
                success: false,
                error: 'Failed to delete user data'
            });
        }

        // Delete from Firebase
        try {
            const admin = require('../config/firebase-admin');
            await admin.auth().deleteUser(req.firebaseUid);
        } catch (firebaseError) {
            console.error('Firebase deletion error:', firebaseError);
            // Continue even if Firebase deletion fails
        }

        res.json({
            success: true,
            message: 'Account deleted successfully'
        });
    } catch (error) {
        console.error('Account deletion error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to delete account'
        });
    }
});

module.exports = router;