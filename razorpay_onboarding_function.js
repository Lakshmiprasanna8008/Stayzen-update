const functions = require("firebase-functions");
const admin = require("firebase-admin");
const Razorpay = require("razorpay");

// Initialize Razorpay with your production keys (Secrets should be in Google Cloud Secret Manager)
const razorpay = new Razorpay({
    key_id: 'YOUR_RZP_KEY_ID', // Replaced by process.env.RZP_KEY_ID
    key_secret: 'YOUR_RZP_SECRET' // Replaced by process.env.RZP_SECRET
});

/**
 * Cloud Function to automate Razorpay Account creation (Route) 
 * Triggered by a Firestore write to the 'bank' collection
 */
exports.createRazorpayLinkedAccount = functions.firestore
    .document("bank/{userId}")
    .onWrite(async (change, context) => {
        const newData = change.after.data();
        const userId = context.params.userId;

        // Exit if accountId already exists to avoid duplication
        if (newData.razorpayAccountId) return null;

        // Exit if required bank details are missing
        if (!newData.accountNumber || !newData.ifscCode || !newData.accountHolderName) return null;

        try {
            console.log(`Automating onboarding for user: ${userId}`);

            // ⚡ Razorpay Route API Call: Create Linked Account
            const rzpAccount = await razorpay.accounts.create({
                email: newData.email || `vendor_${userId}@stayzen.com`,
                name: newData.accountHolderName,
                type: "route", // Crucial for marketplace model
                legal_business_name: newData.accountHolderName,
                business_type: "individual",
                contact_name: newData.accountHolderName,
                profile: {
                    category: "accommodation",
                    subcategory: "rentals"
                }
            });

            console.log("Account created on Razorpay:", rzpAccount.id);

            // ⚡ Add Bank Account details to the newly created Razorpay Account
            // In Production, you might need to add a Settlement Destination (Stakeholder/Bank)
            // rzpAccount.stakeholders would flow here...

            // Update Firestore with the returned Account ID
            await admin.firestore().collection("bank").doc(userId).update({
                razorpayAccountId: rzpAccount.id,
                onboardingStatus: 'Linked',
                verified: true,
                updatedAt: admin.firestore.FieldValue.serverTimestamp()
            });

            return { success: true, accountId: rzpAccount.id };

        } catch (error) {
            console.error("Automated Onboarding Failure:", error);
            return { success: false, error: error.message };
        }
    });
