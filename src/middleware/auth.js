const { supabaseAdmin } = require('../config/supabase');
const admin = require('../config/firebase-admin');

/**
 * Middleware to securely sync user with Supabase using Firebase ID Token
 * This verifies the token using Firebase Admin to ensure the request is authentic
 */
const syncUser = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                success: false,
                error: 'Unauthorized: No token provided'
            });
        }

        const idToken = authHeader.split('Bearer ')[1];
        let decodedToken;

        try {
            // Verify the Firebase ID token
            decodedToken = await admin.auth().verifyIdToken(idToken);
        } catch (error) {
            console.error('Error verifying Firebase ID token:', error);
            return res.status(401).json({
                success: false,
                error: 'Unauthorized: Invalid token'
            });
        }

        // Extract user data from the verified token
        const uid = decodedToken.uid;
        const email = decodedToken.email;
        const name = decodedToken.name || decodedToken.email?.split('@')[0] || 'User';
        const photoURL = decodedToken.picture || null;


        if (!uid) {
            return res.status(401).json({
                success: false,
                error: 'User ID required'
            });
        }

        console.log('Syncing user with UID:', uid);

        // Check if user exists in Supabase
        const { data: existingUser, error: fetchError } = await supabaseAdmin
            .from('profiles')
            .select('*')
            .eq('id', uid)
            .single();

        let user;

        if (fetchError && fetchError.code === 'PGRST116') {
            // User doesn't exist - create new profile
            console.log('Creating new user profile for:', uid);

            const { data: newUser, error: createError } = await supabaseAdmin
                .from('profiles')
                .insert([
                    {
                        id: uid,
                        email: email || '',
                        display_name: name || email?.split('@')[0] || 'User',
                        photo_url: photoURL || null,
                        last_login: new Date().toISOString(),
                        is_active: true,
                        role: 'user' // Default role
                    }
                ])
                .select()
                .single();

            if (createError) {
                console.error('Error creating user profile:', createError);
                return res.status(500).json({
                    success: false,
                    error: 'Failed to create user profile'
                });
            }

            user = newUser;
        } else if (existingUser) {
            // User exists - update last login and basic info
            console.log('Updating existing user profile for:', uid);

            const { data: updatedUser, error: updateError } = await supabaseAdmin
                .from('profiles')
                .update({
                    last_login: new Date().toISOString(),
                    email: email || existingUser.email,
                    display_name: name || existingUser.display_name,
                    photo_url: photoURL || existingUser.photo_url
                })
                .eq('id', uid)
                .select()
                .single();

            if (updateError) {
                console.error('Error updating user profile:', updateError);
                return res.status(500).json({
                    success: false,
                    error: 'Failed to update user profile'
                });
            }

            user = updatedUser;
        } else {
            console.error('Error fetching user:', fetchError);
            return res.status(500).json({
                success: false,
                error: 'Database error'
            });
        }

        // Attach user to request for use in other routes
        req.user = user;
        req.firebaseUid = uid;

        next();
    } catch (error) {
        console.error('Auth middleware error:', error);
        res.status(500).json({
            success: false,
            error: 'Authentication failed'
        });
    }
};

/**
 * Simplified sync endpoint that doesn't require Firebase Admin
 * This just uses the UID sent from frontend
 */
const syncUserSimple = async (req, res) => {
    try {
        const { uid, email, name, photoURL } = req.body;

        if (!uid) {
            return res.status(400).json({
                success: false,
                error: 'User ID required'
            });
        }

        console.log('Syncing user with UID:', uid);

        // Check if user exists in Supabase
        const { data: existingUser, error: fetchError } = await supabaseAdmin
            .from('profiles')
            .select('*')
            .eq('id', uid)
            .single();

        let user;

        if (fetchError && fetchError.code === 'PGRST116') {
            // User doesn't exist - create new profile
            console.log('Creating new user profile for:', uid);

            const { data: newUser, error: createError } = await supabaseAdmin
                .from('profiles')
                .insert([
                    {
                        id: uid,
                        email: email || '',
                        display_name: name || email?.split('@')[0] || 'User',
                        photo_url: photoURL || null,
                        last_login: new Date().toISOString(),
                        is_active: true,
                        role: 'user'
                    }
                ])
                .select()
                .single();

            if (createError) {
                console.error('Error creating user profile:', createError);
                return res.status(500).json({
                    success: false,
                    error: 'Failed to create user profile'
                });
            }

            user = newUser;
        } else if (existingUser) {
            // User exists - update last login
            console.log('Updating existing user profile for:', uid);

            const { data: updatedUser, error: updateError } = await supabaseAdmin
                .from('profiles')
                .update({
                    last_login: new Date().toISOString(),
                    email: email || existingUser.email,
                    display_name: name || existingUser.display_name,
                    photo_url: photoURL || existingUser.photo_url
                })
                .eq('id', uid)
                .select()
                .single();

            if (updateError) {
                console.error('Error updating user profile:', updateError);
                return res.status(500).json({
                    success: false,
                    error: 'Failed to update user profile'
                });
            }

            user = updatedUser;
        }

        return res.json({
            success: true,
            message: 'User synced successfully',
            user
        });

    } catch (error) {
        console.error('Sync error:', error);
        return res.status(500).json({
            success: false,
            error: 'Failed to sync user'
        });
    }
};

/**
 * Middleware to verify token for protected routes
 * This expects the token in Authorization header and verifies it using firebase-admin
 */
const verifyToken = async (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            success: false,
            error: 'No token provided'
        });
    }

    const idToken = authHeader.split('Bearer ')[1];

    try {
        const decodedToken = await admin.auth().verifyIdToken(idToken);
        req.user = decodedToken;
        req.firebaseUid = decodedToken.uid;
        next();
    } catch (error) {
        console.error('Error verifying Firebase ID token:', error);
        return res.status(401).json({
            success: false,
            error: 'Unauthorized: Invalid token'
        });
    }
};

/**
 * Optional auth middleware - doesn't fail if no token
 */
const optionalAuth = (req, res, next) => {
    // Just continue - authentication is optional
    next();
};

module.exports = {
    syncUser,
    syncUserSimple,
    verifyToken,
    optionalAuth
};