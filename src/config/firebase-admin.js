const admin = require('firebase-admin');

// Initialize Firebase Admin SDK
// It looks for a valid service account configuration in environment variables
const initializeFirebaseAdmin = () => {
    try {
        if (!admin.apps.length) {
            // Check if we have the necessary environment variables
            const projectId = process.env.FIREBASE_PROJECT_ID;
            const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
            const privateKey = process.env.FIREBASE_PRIVATE_KEY;

            if (projectId && clientEmail && privateKey) {
                // If private key has escaped newlines, unescape them
                const formattedPrivateKey = privateKey.replace(/\\n/g, '\n');

                admin.initializeApp({
                    credential: admin.credential.cert({
                        projectId,
                        clientEmail,
                        privateKey: formattedPrivateKey,
                    }),
                });
                console.log('Firebase Admin SDK initialized successfully.');
            } else {
                console.warn(
                    'Firebase Admin credentials not found in environment variables. ' +
                    'Please add FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY to your .env file ' +
                    'if you want token verification to work.'
                );
                // We're initializing a generic app so that the import doesn't crash 
                // However verifyIdToken won't work correctly without real credentials
                admin.initializeApp();
            }
        }
    } catch (error) {
        console.error('Failed to initialize Firebase Admin:', error);
    }
};

initializeFirebaseAdmin();

module.exports = admin;
