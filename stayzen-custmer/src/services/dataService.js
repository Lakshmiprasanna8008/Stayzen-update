import {
    collection,
    addDoc,
    getDocs,
    updateDoc,
    deleteDoc,
    doc,
    query,
    where,
    orderBy,
    onSnapshot,
    setDoc,
    getDoc,
    limit
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "../firebase";

// Collections
const PROPERTIES_COLLECTION = "properties";
const RENTERS_COLLECTION = "renters";
const PAYMENTS_COLLECTION = "payments";
const NOTIFICATIONS_COLLECTION = "notifications";
const USERS_COLLECTION = "users";
const PROPERTY_EDITS_COLLECTION = "property_edits";
const BANK_COLLECTION = "bank";

// USERS & PROFILE
export const getOrCreateManagerProfile = async (user) => {
    try {
        // console.log("DEBUG: Checking/Creating profile for UID:", user.uid);
        const userRef = doc(db, USERS_COLLECTION, user.uid);
        const userSnap = await getDoc(userRef);

        if (!userSnap.exists()) {
            // console.log("DEBUG: No profile found. Creating new Manager profile...");
            const newProfile = {
                uid: user.uid,
                fullName: user.displayName || "Google User",
                email: user.email,
                phoneNumber: user.phoneNumber || "",
                role: 'manager',
                status: 'Approved',
                createdAt: new Date().toISOString(),
                lastLogin: new Date().toISOString()
            };
            await setDoc(userRef, newProfile);
            // console.log("DEBUG: New profile created successfully.");
            return { ...newProfile, isNew: true };
        } else {
            // console.log("DEBUG: Profile exists. Upgrading/Updating to Approved Manager...");
            const existingData = userSnap.data();
            const updateData = {
                lastLogin: new Date().toISOString(),
                role: 'manager',
                status: 'Approved'
            };
            await updateDoc(userRef, updateData);
            return { ...existingData, ...updateData, isNew: false };
        }
    } catch (error) {
        console.error("Error in getOrCreateManagerProfile:", error);
        throw error;
    }
};

/**
 * PROPERTY SERVICES
 */
export const requestPropertyEdit = async (propertyId, updatedData, ownerId) => {
    try {
        await addDoc(collection(db, PROPERTY_EDITS_COLLECTION), {
            propertyId,
            ...updatedData,
            ownerId,
            status: 'Pending',
            createdAt: new Date().toISOString()
        });

        // Notify Admin of edit request
        await addDoc(collection(db, NOTIFICATIONS_COLLECTION), {
            type: 'PROPERTY_EDIT_REQUEST',
            title: 'Property Edit Request',
            message: `Owner has requested changes for property: ${updatedData.name || propertyId}`,
            targetId: 'admin',
            propertyId: propertyId,
            status: 'unread',
            createdAt: new Date().toISOString()
        });

        // Also update the property to indicate it has a pending edit
        await updateDoc(doc(db, PROPERTIES_COLLECTION, propertyId), {
            editStatus: 'Pending Approval'
        });

        // 📧 Trigger Admin Email Notification for Edit Request
        await addDoc(collection(db, 'mail'), {
            to: 'stayzen.help@gmail.com', // Assuming admin email
            message: {
                subject: `Property Edit Request: ${updatedData.name || propertyId}`,
                html: `
                    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
                        <h2 style="color: #1aa79c;">Edit Request Received</h2>
                        <p>The manager for <strong>"${updatedData.name || propertyId}"</strong> has requested changes to their property details.</p>
                        <p>Please log in to the admin panel to review and approve these changes.</p>
                        <br>
                        <p>Action Required: Property Edit Approval</p>
                    </div>
                `,
            }
        });

        return true;
    } catch (error) {
        console.error("Error requesting property edit:", error);
        throw error;
    }
};
export const addProperty = async (propertyData) => {
    try {
        const docRef = await addDoc(collection(db, PROPERTIES_COLLECTION), {
            ...propertyData,
            ownerId: propertyData.ownerId || null,
            createdAt: new Date().toISOString(),
            status: propertyData.status || "Processing"
        });

        // 🔔 Notify Vendor
        if (propertyData.ownerId) {
            await addDoc(collection(db, NOTIFICATIONS_COLLECTION), {
                type: 'PROPERTY_STATUS',
                title: 'Property Registered',
                message: `Your property "${propertyData.name}" is now in the processing stage. We will notify you once it's approved.`,
                targetId: propertyData.ownerId,
                propertyId: docRef.id,
                status: 'unread',
                createdAt: new Date().toISOString()
            });
        }

        // 🔔 Save Bank Details if present
        if (propertyData.bankDetails && propertyData.ownerId) {
            await saveBankDetails(propertyData.ownerId, {
                ...propertyData.bankDetails,
                onboardingStatus: 'Pending'
            });
        }

        // 🔔 Notify Admin
        await addDoc(collection(db, NOTIFICATIONS_COLLECTION), {
            type: 'NEW_PROPERTY',
            title: 'New Property Registration',
            message: `${propertyData.manager} registered a new ${propertyData.type}: ${propertyData.name}. ${propertyData.bankDetails ? 'Bank details also submitted for verification.' : ''}`,
            targetId: 'admin',
            propertyId: docRef.id,
            status: 'unread',
            createdAt: new Date().toISOString()
        });

        // 📧 Trigger Email Notification (Requires Firebase "Trigger Email" Extension)
        try {
            await addDoc(collection(db, 'mail'), {
                to: propertyData.email,
                message: {
                    subject: `Property Registration: ${propertyData.name} is in Progress`,
                    html: `
                        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
                            <h2 style="color: #1aa79c;">Hello ${propertyData.manager},</h2>
                            <p>Your ${propertyData.type} <strong>"${propertyData.name}"</strong> registration has been received successfully.</p>
                            <p>Your property is currently in the <strong>Processing Stage</strong> and has been sent to the admin for approval.</p>
                            <p>We will notify you via email once it is approved. Thank you for choosing StayZen!</p>
                            <br>
                            <p>Best regards,<br>The StayZen Team</p>
                        </div>
                    `,
                }
            });
        } catch (emailError) {
            console.warn("Email notification failed, but property was saved:", emailError);
        }

        console.log(`✅ Property and Notification registered: ${docRef.id}`);
        return docRef.id;
    } catch (error) {
        console.error("Error adding property: ", error);
        throw error;
    }
};

export const subscribeToProperties = (ownerId, callback) => {
    if (!ownerId) {
        callback([]);
        return () => { };
    }
    const q = query(
        collection(db, PROPERTIES_COLLECTION),
        where("ownerId", "==", ownerId)
    );
    return onSnapshot(q,
        (querySnapshot) => {
            const properties = [];
            querySnapshot.forEach((doc) => {
                properties.push({ id: doc.id, ...doc.data() });
            });
            callback(properties);
        },
        (error) => {
            console.error("Properties Sync Error:", error);
        }
    );
};
export const deleteProperty = async (propertyId) => {
    try {
        // 1. Delete the property itself
        await deleteDoc(doc(db, PROPERTIES_COLLECTION, propertyId));

        // 2. Find and delete associated posts (Cascade Delete)
        const postsQuery = query(collection(db, "posts"), where("propertyId", "==", propertyId));
        const postsSnapshot = await getDocs(postsQuery);
        const deletePromises = postsSnapshot.docs.map(postDoc => deleteDoc(doc(db, "posts", postDoc.id)));
        await Promise.all(deletePromises);

        // 3. Clean up Roommate Matching requests associated with this property
        const roommateQuery = query(collection(db, "roommate_requests"), where("propertyName", "==", propertyId)); 
        const roommateSnap = await getDocs(roommateQuery);
        const roommateDeletePromises = roommateSnap.docs.map(docSnap => deleteDoc(docSnap.ref));
        await Promise.all(roommateDeletePromises);

        console.log(`✅ Property ${propertyId} and all associated broadcasts purged.`);
    } catch (error) {
        console.error("Error deleting property: ", error);
        throw error;
    }
};

export const updatePropertyStatus = async (propertyId, newStatus) => {
    try {
        const propertyRef = doc(db, PROPERTIES_COLLECTION, propertyId);
        await updateDoc(propertyRef, {
            status: newStatus,
            updatedAt: new Date().toISOString()
        });
    } catch (error) {
        console.error("Error updating property status: ", error);
        throw error;
    }
};

/**
 * RENTER SERVICES
 */
export const subscribeToRenters = (ownerId, callback) => {
    if (!ownerId) {
        callback([]);
        return () => { };
    }
    const q = query(
        collection(db, RENTERS_COLLECTION),
        where("ownerId", "==", ownerId)
    );
    return onSnapshot(q,
        (querySnapshot) => {
            const renters = [];
            querySnapshot.forEach((doc) => {
                renters.push({ id: doc.id, ...doc.data() });
            });
            callback(renters);
        },
        (error) => {
            console.error("Renters Sync Error:", error);
        }
    );
};

export const addRenter = async (renterData) => {
    try {
        const docRef = await addDoc(collection(db, RENTERS_COLLECTION), {
            ...renterData,
            createdAt: new Date().toISOString()
        });
        return docRef.id;
    } catch (error) {
        console.error("Error adding renter: ", error);
        throw error;
    }
};


export const updateRenterPayment = async (renterId, paidAmount, paymentType, rentAmount) => {
    try {
        const renterRef = doc(db, RENTERS_COLLECTION, renterId);
        const updateData = {
            paidAmount: Number(paidAmount),
            paymentType: paymentType,
            updatedAt: new Date().toISOString()
        };
        if (rentAmount !== undefined) {
            updateData.rentAmount = Number(rentAmount);
        }
        await updateDoc(renterRef, updateData);
        return true;
    } catch (error) {
        console.error("Error updating payment: ", error);
        throw error;
    }
};

export const updateRenter = async (renterId, renterData) => {
    try {
        const renterRef = doc(db, RENTERS_COLLECTION, renterId);
        await updateDoc(renterRef, {
            ...renterData,
            updatedAt: new Date().toISOString()
        });
        return true;
    } catch (error) {
        console.error("Error updating renter: ", error);
        throw error;
    }
};

/**
 * Robust Renter Payment Processing
 * Updates Renter doc AND syncs with the Payments collection for the User Dashboard
 */
export const processRenterPayment = async (renter, newPaidTotal, newRentAmount, paymentType, managerId) => {
    try {
        const oldPaidTotal = Number(renter.paidAmount || 0);
        const difference = Number(newPaidTotal) - oldPaidTotal;

        // 1. Update Renter Profile
        await updateRenterPayment(renter.id, newPaidTotal, paymentType, newRentAmount);

        // 2. Sync with User's "Pending" Payment Record
        if (renter.userId) {
            // If difference is negative, we "un-pay" (increase pending amount)
            // If difference is positive, we "pay" (decrease pending amount)
            await markRentAsPaid(renter.userId, renter.property, difference, managerId);
        }

        // 3. Create a transaction record in payments history
        if (difference !== 0) {
            await addDoc(collection(db, PAYMENTS_COLLECTION), {
                renterId: renter.id,
                userId: renter.userId || null,
                renterName: renter.name,
                propertyName: renter.property,
                property: renter.property,
                unit: renter.unit || '',
                amount: difference, // Store as is (can be negative for corrections)
                type: difference > 0 ? 'Rent' : 'Correction',
                paymentMethod: paymentType,
                description: difference > 0 ? `${paymentType} Payment Received` : `Payment Corrected (Mistake Fix)`,
                ownerId: managerId,
                status: 'Completed',
                statusText: 'Completed',
                createdAt: new Date().toISOString()
            });
        }

        return true;
    } catch (error) {
        console.error("Process Renter Payment Error:", error);
        throw error;
    }
};

export const deleteRenter = async (renterId) => {
    try {
        // 1. Fetch renter doc to get userId and property info
        const renterRef = doc(db, RENTERS_COLLECTION, renterId);
        const renterSnap = await getDoc(renterRef);
        
        if (renterSnap.exists()) {
            const renterData = renterSnap.data();
            const { userId, property } = renterData;

            // 2. If this renter is linked to a user account, find and remove their bookings
            if (userId && (property || renterData.propertyId)) {
                console.log(`🧹 Cleaning up bookings for user ${userId} at ${property}`);
                
                // Query for active bookings for this user/property
                const bookingsQuery = query(
                    collection(db, "bookings"),
                    where("userId", "==", userId)
                );
                
                const bookingsSnap = await getDocs(bookingsQuery);
                
                // Filter and delete matching bookings
                for (const bookingDoc of bookingsSnap.docs) {
                    const bData = bookingDoc.data();
                    // Match by property name or ID (fallback)
                    if (bData.propertyName === property || bData.propertyId === renterData.propertyId || bData.propertyId === property) {
                        console.log(`❌ Deleting booking doc: ${bookingDoc.id}`);
                        await deleteDoc(bookingDoc.ref);
                    }
                }
            }
        }

        // 3. Delete the renter document
        await deleteDoc(renterRef);
        return true;
    } catch (error) {
        console.error("Error deleting renter: ", error);
        throw error;
    }
};

/**
 * POST SERVICES
 */
export const addPost = async (postData) => {
    try {
        console.log("DEBUG: addPost called. Migrating to properties.isLive logic.");
        const propertyId = postData.propertyId;
        if (!propertyId) throw new Error("Property ID is required to publish.");

        const propertyRef = doc(db, PROPERTIES_COLLECTION, propertyId);
        
        // Update the property document with listing data and mark as live
        const updateData = {
            ...postData,
            isLive: true,
            status: 'Approved', // Auto-approve post if published from vendor site
            updatedAt: new Date().toISOString()
        };

        await updateDoc(propertyRef, updateData);
        console.log("✅ Property published as Live in properties collection.");
        return propertyId;
    } catch (error) {
        console.error("Error publishing property (addPost): ", error);
        throw error;
    }
};

export const subscribeToPosts = (ownerId, callback) => {
    if (!ownerId) {
        callback([]);
        return () => { };
    }
    // Now querying properties that are marked as Live
    const q = query(
        collection(db, PROPERTIES_COLLECTION),
        where("ownerId", "==", ownerId),
        where("isLive", "==", true)
    );
    return onSnapshot(q,
        (querySnapshot) => {
            const posts = [];
            querySnapshot.forEach((doc) => {
                posts.push({ id: doc.id, ...doc.data() });
            });
            // Local sort to avoid composite index requirement
            posts.sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
            callback(posts);
        },
        (error) => {
            console.error("Posts Sync Error:", error);
        }
    );
};

export const unpublishPost = async (propertyId) => {
    try {
        const propertyRef = doc(db, PROPERTIES_COLLECTION, propertyId);
        await updateDoc(propertyRef, {
            isLive: false,
            updatedAt: new Date().toISOString()
        });
        return true;
    } catch (error) {
        console.error("Error unpublishing:", error);
        throw error;
    }
};

export const deletePost = async (postId) => {
    try {
        await deleteDoc(doc(db, PROPERTIES_COLLECTION, postId));
        return true;
    } catch (error) {
        console.error("Error deleting post document:", error);
        throw error;
    }
};

export const updatePost = async (postId, postData) => {
    try {
        const propertyRef = doc(db, PROPERTIES_COLLECTION, postId);
        await updateDoc(propertyRef, {
            ...postData,
            isLive: true,
            updatedAt: new Date().toISOString()
        });
    } catch (error) {
        console.error("Error updating post: ", error);
        throw error;
    }
};

/**
 * PAYMENT SERVICES
 */
export const subscribeToPayments = (ownerId, callback) => {
    if (!ownerId) {
        callback([]);
        return () => { };
    }
    const q = query(
        collection(db, PAYMENTS_COLLECTION),
        where("ownerId", "==", ownerId),
        orderBy("createdAt", "desc")
    );
    return onSnapshot(q,
        (querySnapshot) => {
            const payments = [];
            querySnapshot.forEach((doc) => {
                payments.push({ id: doc.id, ...doc.data() });
            });
            callback(payments);
        },
        (error) => {
            console.error("Payments Sync Error:", error);
        }
    );
};

export const addPayment = async (paymentData) => {
    try {
        const docRef = await addDoc(collection(db, PAYMENTS_COLLECTION), {
            ...paymentData,
            createdAt: new Date().toISOString()
        });
        return docRef.id;
    } catch (error) {
        console.error("Error adding payment: ", error);
        throw error;
    }
};

export const deletePayment = async (paymentId) => {
    try {
        await deleteDoc(doc(db, PAYMENTS_COLLECTION, paymentId));
    } catch (error) {
        console.error("Error deleting payment: ", error);
        throw error;
    }
};

export const updatePayment = async (paymentId, updateData) => {
    try {
        const paymentRef = doc(db, PAYMENTS_COLLECTION, paymentId);
        await updateDoc(paymentRef, {
            ...updateData,
            updatedAt: new Date().toISOString()
        });
    } catch (error) {
        console.error("Error updating payment: ", error);
        throw error;
    }
};

/**
 * Marks a payment as completed and automatically updates the renter's ledger
 */
export const collectPayment = async (payment) => {
    try {
        // 1. Update the payment record itself
        await updatePayment(payment.id, {
            status: 'Completed',
            type: 'Cash',
            description: 'Rent collected in cash (Synced)'
        });

        // 2. If this payment is linked to a renter, update their paidAmount
        if (payment.renterId) {
            const renterRef = doc(db, RENTERS_COLLECTION, payment.renterId);
            const renterSnap = await getDoc(renterRef);

            if (renterSnap.exists()) {
                const renterData = renterSnap.data();
                const currentPaid = Number(renterData.paidAmount || 0);
                const paymentAmount = Number(payment.amount || 0);

                await updateDoc(renterRef, {
                    paidAmount: currentPaid + paymentAmount,
                    updatedAt: new Date().toISOString()
                });
                console.log(`✅ Renter ledger updated for ${renterData.name}`);
            }
        }
        return true;
    } catch (error) {
        console.error("Error collecting payment:", error);
        throw error;
    }
};

export const markRentAsPaid = async (userId, propertyName, amountPaid = 0, ownerId = null) => {
    try {
        console.log(`🔄 Syncing rent payment for User: ${userId}, Amount: ${amountPaid}`);
        
        // Query for all rent payments for this user
        let q = query(
            collection(db, PAYMENTS_COLLECTION),
            where("userId", "==", userId),
            where("type", "==", "Rent")
        );

        if (ownerId) {
            q = query(q, where("ownerId", "==", ownerId));
        }

        const querySnapshot = await getDocs(q);
        
        // Find the best matching record based on property name
        let matchingDocs = querySnapshot.docs.filter(doc => {
            const pData = doc.data();
            const pName = (pData.propertyName || pData.property || '').toLowerCase();
            return pName === (propertyName || '').toLowerCase();
        });

        // Try to find a PENDING record first
        let paymentDoc = matchingDocs.find(d => d.data().status === 'Pending');
        
        // If no Pending, try to find a COMPLETED one to adjust (if amountPaid is negative)
        if (!paymentDoc && amountPaid < 0) {
            paymentDoc = matchingDocs[0]; // Take the latest one
        }

        if (paymentDoc) {
            const pData = paymentDoc.data();
            const currentAmount = Number(pData.amount || 0);

            if (amountPaid > 0) {
                // Paying: Decrease pending amount
                if (amountPaid >= currentAmount) {
                    await updateDoc(doc(db, PAYMENTS_COLLECTION, paymentDoc.id), {
                        amount: 0,
                        status: 'Completed',
                        updatedAt: new Date().toISOString()
                    });
                } else {
                    await updateDoc(doc(db, PAYMENTS_COLLECTION, paymentDoc.id), {
                        amount: currentAmount - amountPaid,
                        updatedAt: new Date().toISOString()
                    });
                }
            } else if (amountPaid < 0) {
                // Correcting (Negative): Increase pending amount
                const correctionAmount = Math.abs(amountPaid);
                await updateDoc(doc(db, PAYMENTS_COLLECTION, paymentDoc.id), {
                    amount: currentAmount + correctionAmount,
                    status: 'Pending', // Re-open if it was completed
                    updatedAt: new Date().toISOString()
                });
            }
            return true;
        }

        // If no record found and it's a negative correction, we might need a new pending record
        if (amountPaid < 0) {
            await addDoc(collection(db, PAYMENTS_COLLECTION), {
                userId,
                propertyName,
                property: propertyName,
                amount: Math.abs(amountPaid),
                status: 'Pending',
                type: 'Rent',
                ownerId,
                createdAt: new Date().toISOString(),
                description: 'Adjusted Debt (Correction)'
            });
            return true;
        }

        return false;
    } catch (error) {
        console.error("Error marking rent as paid: ", error);
        throw error;
    }
};

/**
 * BOOKING SERVICES
 */
const BOOKINGS_COLLECTION = "bookings";

export const subscribeToBookings = (ownerId, callback) => {
    if (!ownerId) {
        callback([]);
        return () => { };
    }

    // Performance Optimization: Single query by ownerId
    // Ensure all bookings have the ownerId field populated correctly in the DB
    const q = query(
        collection(db, BOOKINGS_COLLECTION),
        where("ownerId", "==", ownerId),
        orderBy("createdAt", "desc")
    );

    return onSnapshot(q, (snap) => {
        const bookings = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        callback(bookings);
    }, (error) => {
        console.error("Bookings Sync Error:", error);
    });
};


export const updateBookingStatus = async (bookingId, status, additionalData = {}) => {
    try {
        const bookingRef = doc(db, BOOKINGS_COLLECTION, bookingId);
        await updateDoc(bookingRef, {
            status: status,
            updatedAt: new Date().toISOString(),
            ...additionalData
        });
    } catch (error) {
        console.error("Error updating booking status: ", error);
        throw error;
    }
};
/**
 * NOTIFICATION SERVICES
 */
export const subscribeToNotifications = (userId, callback) => {
    const q = query(
        collection(db, NOTIFICATIONS_COLLECTION),
        where("targetId", "==", userId),
        orderBy("createdAt", "desc"),
        limit(50)
    );

    return onSnapshot(q, (snapshot) => {
        const notifications = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        callback(notifications);
    });
};

export const cleanupOldNotifications = async () => {
    try {
        const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
        const q = query(
            collection(db, NOTIFICATIONS_COLLECTION),
            where("createdAt", "<", sevenDaysAgo)
        );
        const snapshot = await getDocs(q);

        if (snapshot.empty) return;

        const deletePromises = snapshot.docs.map(docSnap => deleteDoc(docSnap.ref));
        await Promise.all(deletePromises);
        console.log(`🧹 Cleaned up ${snapshot.docs.length} old notifications.`);
    } catch (error) {
        console.error("Error cleaning up old notifications:", error);
    }
};

export const markNotificationAsRead = async (notificationId) => {
    try {
        const notificationRef = doc(db, NOTIFICATIONS_COLLECTION, notificationId);
        await updateDoc(notificationRef, { status: 'read' });
    } catch (error) {
        console.error("Error marking notification as read:", error);
    }
};

export const sendNotification = async (notifData) => {
    try {
        try {
            await cleanupOldNotifications();
        } catch (err) {
            console.warn("Cleanup failed, proceeding to send:", err);
        }

        await addDoc(collection(db, NOTIFICATIONS_COLLECTION), {
            ...notifData,
            status: 'unread',
            createdAt: new Date().toISOString()
        });
    } catch (error) {
        console.error("Error sending notification:", error);
    }
};

/**
 * IMAGE UTILITIES (Firebase Storage + Compression)
 * Automatically resizes, compresses, and uploads images to Firebase Storage.
 */
export const compressImage = (file) => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = event.target.result;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const MAX_WIDTH = 1200;
                const MAX_HEIGHT = 1200;
                let width = img.width;
                let height = img.height;

                if (width > height) {
                    if (width > MAX_WIDTH) {
                        height *= MAX_WIDTH / width;
                        width = MAX_WIDTH;
                    }
                } else {
                    if (height > MAX_HEIGHT) {
                        width *= MAX_HEIGHT / height;
                        height = MAX_HEIGHT;
                    }
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                canvas.toBlob((blob) => {
                    resolve(blob);
                }, 'image/jpeg', 0.8);
            };
        };
        reader.onerror = (error) => reject(error);
    });
};

export const uploadImage = async (fileOrBlob, fileName = 'image.jpg', folder = 'posts') => {
    if (!fileOrBlob) return null;
    try {
        const uniqueName = `${Date.now()}_${fileName.replace(/\s+/g, '_')}`;
        const storageRef = ref(storage, `${folder}/${uniqueName}`);
        const snapshot = await uploadBytes(storageRef, fileOrBlob);
        const downloadURL = await getDownloadURL(snapshot.ref);
        return downloadURL;
    } catch (error) {
        console.error("Error uploading image to Firebase Storage:", error);
        // Provide more descriptive error for UI
        if (error.code === 'storage/unauthorized') {
            throw new Error("Upload failed: Permission denied. Please check your connection.");
        } else if (error.code === 'storage/canceled') {
            throw new Error("Upload was canceled.");
        }
        throw new Error(`Upload failed: ${error.message || "Unknown error"}`);
    }
};

// Legacy support (still useful for some cases, but preferred to use uploadImage)
export const convertToBase64 = (file) => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = event.target.result;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const MAX_WIDTH = 1200;
                const MAX_HEIGHT = 1200;
                let width = img.width;
                let height = img.height;

                if (width > height) {
                    if (width > MAX_WIDTH) {
                        height *= MAX_WIDTH / width;
                        width = MAX_WIDTH;
                    }
                } else {
                    if (height > MAX_HEIGHT) {
                        width *= MAX_HEIGHT / height;
                        height = MAX_HEIGHT;
                    }
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
                resolve(dataUrl);
            };
        };
        reader.onerror = (error) => reject(error);
    });
};

/**
 * USER SERVICES
 */
export const getUserNotificationSettings = async (userId) => {
    try {
        const docSnap = await getDoc(doc(db, USERS_COLLECTION, userId, 'settings', 'notifications'));
        if (docSnap.exists()) {
            return docSnap.data();
        }
        return { pushEnabled: true }; // Default
    } catch (error) {
        console.error("Error getting user settings:", error);
        return { pushEnabled: true };
    }
};

export const subscribeToUserProfile = (userId, callback) => {
    if (!userId) {
        callback(null);
        return () => { };
    }
    const userRef = doc(db, USERS_COLLECTION, userId);
    return onSnapshot(userRef, (docSnap) => {
        if (docSnap.exists()) {
            callback({ id: docSnap.id, ...docSnap.data() });
        } else {
            callback(null);
        }
    }, (error) => {
        console.error("User Profile Sync Error:", error);
    });
};

export const getUserProfile = async (userId) => {
    try {
        const userRef = doc(db, USERS_COLLECTION, userId);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
            return { id: userSnap.id, ...userSnap.data() };
        }
        return null;
    } catch (error) {
        console.error("Error fetching user profile:", error);
        throw error;
    }
};

export const updateUserProfile = async (userId, profileData) => {
    try {
        const userRef = doc(db, USERS_COLLECTION, userId);
        await setDoc(userRef, {
            ...profileData,
            updatedAt: new Date().toISOString()
        }, { merge: true });
        return true;
    } catch (error) {
        console.error("Error updating user profile:", error);
        throw error;
    }
};

export const saveBankDetails = async (userId, bankData) => {
    try {
        const bankRef = doc(db, BANK_COLLECTION, userId);
        await setDoc(bankRef, {
            userId,
            ...bankData,
            onboardingStatus: bankData.onboardingStatus || 'Pending',
            updatedAt: new Date().toISOString()
        }, { merge: true });
        return true;
    } catch (error) {
        console.error("Error saving bank details:", error);
        throw error;
    }
};

export const getBankDetails = async (userId) => {
    try {
        const bankRef = doc(db, BANK_COLLECTION, userId);
        const bankSnap = await getDoc(bankRef);
        if (bankSnap.exists()) {
            return bankSnap.data();
        }
        return null;
    } catch (error) {
        console.error("Error fetching bank details:", error);
        return null;
    }
};

export const subscribeToBankStatus = (userId, callback) => {
    if (!userId) {
        callback('Not Submitted');
        return () => {};
    }
    const bankRef = doc(db, BANK_COLLECTION, userId);
    return onSnapshot(bankRef, (docSnap) => {
        if (docSnap.exists()) {
            callback(docSnap.data().onboardingStatus || 'Pending');
        } else {
            callback('Not Submitted');
        }
    });
};

export const findUserByPhone = async (phoneNumber) => {
    try {
        const q = query(collection(db, USERS_COLLECTION), where("phoneNumber", "==", phoneNumber));
        const querySnapshot = await getDocs(q);
        if (!querySnapshot.empty) {
            return { id: querySnapshot.docs[0].id, ...querySnapshot.docs[0].data() };
        }
        return null;
    } catch (error) {
        console.error("Error finding user by phone:", error);
        throw error;
    }
};

/**
 * AUTO-RENT GENERATION SYSTEM
 * Runs locally to check if recurring rents need induction
 */
export const checkAndGenerateMonthlyRents = async (ownerId) => {
    try {
        if (!ownerId) return;

        const lastCheckKey = `last_rent_check_${ownerId}`;
        const today = new Date().toDateString();
        if (localStorage.getItem(lastCheckKey) === today) return;

        const rentersQuery = query(collection(db, RENTERS_COLLECTION), where("ownerId", "==", ownerId));
        const rentersSnapshot = await getDocs(rentersQuery);

        if (rentersSnapshot.empty) {
            localStorage.setItem(lastCheckKey, today);
            return;
        }

        const now = new Date();
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();
        const currentDay = now.getDate();

        const startOfMonth = new Date(currentYear, currentMonth, 1).toISOString();
        const paymentsQuery = query(
            collection(db, PAYMENTS_COLLECTION),
            where("ownerId", "==", ownerId),
            where("type", "==", "Rent"),
            where("createdAt", ">=", startOfMonth)
        );
        const paymentsSnapshot = await getDocs(paymentsQuery);
        const existingRentUserIds = new Set(paymentsSnapshot.docs.map(p => p.data().userId));

        const generationPromises = [];

        for (const renterDoc of rentersSnapshot.docs) {
            const renter = { id: renterDoc.id, ...renterDoc.data() };
            const dueDay = parseInt(renter.rentDueDay) || 5;

            if (currentDay >= dueDay && !existingRentUserIds.has(renter.userId)) {
                generationPromises.push(addPayment({
                    userId: renter.userId,
                    propertyName: renter.property || 'StayZen Property',
                    amount: renter.rentAmount || 0,
                    status: 'Pending',
                    type: 'Rent',
                    description: `Monthly Rent - ${now.toLocaleString('default', { month: 'long' })} ${currentYear}`,
                    ownerId: ownerId,
                    createdAt: new Date().toISOString()
                }));
            }
        }

        if (generationPromises.length > 0) {
            await Promise.all(generationPromises);
        }

        localStorage.setItem(lastCheckKey, today);
    } catch (error) {
        console.error("Auto-Rent Generation Error:", error);
    }
};

/**
 * MSG91 OTP SERVICES
 */
const MSG91_AUTH_KEY = import.meta.env.VITE_MSG91_AUTH_KEY;
const MSG91_TEMPLATE_ID = import.meta.env.VITE_MSG91_TEMPLATE_ID; 

export const sendMsg91Otp = async (phoneNumber) => {
    if (!MSG91_TEMPLATE_ID || MSG91_TEMPLATE_ID === "YOUR_TEMPLATE_ID_HERE") {
        throw new Error("MSG91 Template ID is missing!");
    }

    const cleanPhone = phoneNumber.replace(/\D/g, "");
    const otpUrl = `https://control.msg91.com/api/v5/otp?template_id=${MSG91_TEMPLATE_ID}&mobile=${cleanPhone}&authkey=${MSG91_AUTH_KEY}`;

    const proxies = [
        { name: "Direct API", url: otpUrl },
        { name: "CodeTabs", url: `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(otpUrl)}` },
        { name: "AllOrigins", url: `https://api.allorigins.win/raw?url=${encodeURIComponent(otpUrl)}` }
    ];

    let lastError = null;

    for (const proxy of proxies) {
        try {
            const response = await fetch(proxy.url);
            if (!response.ok) continue;
            const data = await response.json();
            if (data.type === "success" || data.request_id) return true;
        } catch (err) { lastError = err; }
    }
    throw new Error("Failed to send OTP after trying all paths.");
};

export const verifyMsg91Otp = async (phoneNumber, otp) => {
    const cleanPhone = phoneNumber.replace(/\D/g, "");
    const verifyUrl = `https://control.msg91.com/api/v5/otp/verify?otp=${otp}&mobile=${cleanPhone}&authkey=${MSG91_AUTH_KEY}`;

    const proxies = [
        verifyUrl,
        `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(verifyUrl)}`,
        `https://api.allorigins.win/raw?url=${encodeURIComponent(verifyUrl)}`
    ];

    for (const url of proxies) {
        try {
            const response = await fetch(url);
            if (!response.ok) continue;
            const data = await response.json();
            if (data.type === "success") return true;
        } catch (e) { continue; }
    }
    throw new Error("Invalid OTP or verification failed");
};

/** 
 * 🧹 ONE-TIME DATABASE MIGRATION SCRIPT
 */
export const runDataMigration = async () => {
    try {
        const postsSnap = await getDocs(collection(db, "posts"));
        for (const postDoc of postsSnap.docs) {
            const postData = postDoc.data();
            const propertyId = postData.propertyId || postDoc.id;
            try {
                const propRef = doc(db, PROPERTIES_COLLECTION, propertyId);
                await updateDoc(propRef, { ...postData, isLive: true, updatedAt: new Date().toISOString() });
                await deleteDoc(postDoc.ref);
            } catch (err) {}
        }
        return { success: true };
    } catch (error) {
        throw error;
    }
};
