import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    MapPin, Star, Wifi, Coffee, Wind, Shield,
    ChevronLeft, ChevronRight, Users, User, Briefcase, Calendar,
    Phone, CheckCircle2, Sparkles, ArrowRight, Zap, Bell, X,
    Home, Info, Contact, ShieldCheck, Heart, Share2, ArrowLeft, Layers, MessageSquare,
    Car, Droplets, ArrowUpDown
} from 'lucide-react';
import { RecaptchaVerifier, signInWithPhoneNumber } from "firebase/auth";
import { getPropertyById, createBooking, notifyAdmin, requestAvailabilityNotification, toggleFavorite, subscribeToUserFavorites, findOrCreateChat, subscribeToMessages, sendMessage, getBankDetails, subscribeToUserBookings } from '../services/dataService';
import { doc, runTransaction, collection, addDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import './PropertyDetails.css';
import { Send } from 'lucide-react';

const formatTime12h = (timeStr) => {
    if (!timeStr) return '';
    const parts = timeStr.split(':');
    if (parts.length >= 2) {
        let hours = parseInt(parts[0], 10);
        const minutes = parts[1].slice(0, 2);
        const ampm = hours >= 12 ? 'PM' : 'AM';
        hours = hours % 12;
        hours = hours ? hours : 12;
        return `${hours}:${minutes} ${ampm}`;
    }
    return timeStr;
};

const PropertyDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [property, setProperty] = useState(null);
    const [loading, setLoading] = useState(true);
    const [currentImg, setCurrentImg] = useState(0);
    const [step, setStep] = useState(1);
    const [isFavorite, setIsFavorite] = useState(false);
    const [bookingData, setBookingData] = useState({
        name: auth.currentUser?.displayName || '',
        phone: '',
        moveInDate: new Date().toISOString().split('T')[0],
        checkInTime: '',
        checkOutDate: '',
        checkOutTime: ''
    });
    const [paymentOption, setPaymentOption] = useState('advance'); // 'advance', 'full', 'rent'
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showFullscreen, setShowFullscreen] = useState(false);
    const [viewerIndex, setViewerIndex] = useState(0);
    const [selectedUnit, setSelectedUnit] = useState(null);
    
    // Chat States
    const [isChatOpen, setIsChatOpen] = useState(false);
    const [activeChat, setActiveChat] = useState(null);
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');

    // States for error handling
    const [otpError, setOtpError] = useState('');
    const [hasBooked, setHasBooked] = useState(false);

    const handleNotifyMe = async () => {
        if (!auth.currentUser) {
            navigate('/auth', { state: { from: window.location.pathname } });
            return;
        }
        try {
            setIsSubmitting(true);
            await requestAvailabilityNotification(
                auth.currentUser.uid,
                property.originalId || property.id,
                property.name || property.propertyName
            );
            alert("We will notify you by email as soon as this property becomes available!");
        } catch (err) {
            console.error(err);
            alert("Failed to register notification request. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    useEffect(() => {
        window.scrollTo(0, 0);
        const fetchProp = async () => {
            try {
                // Extract actual ID if the slug format (name--id) is used
                const realId = id.includes('--') ? id.split('--').pop() : id;
                console.log("Fetching property with ID:", realId);
                const data = await getPropertyById(realId);
                if (data && data.status === 'Approved') {
                    setProperty(data);
                    setBookingData(prev => ({
                        ...prev,
                        checkInTime: data.checkInTime || data.features?.checkInTime || '12:00',
                        checkOutTime: data.checkOutTime || data.features?.checkOutTime || '11:00'
                    }));
                    if (data.bhkAllocations && data.bhkAllocations.length > 0) {
                        const idx = data.configType === 'bhk' && data.configIndex !== undefined ? data.configIndex : 0;
                        setSelectedUnit({ type: 'bhk', data: data.bhkAllocations[idx] || data.bhkAllocations[0], index: idx });
                    } else if (data.roomConfigurations && data.roomConfigurations.length > 0) {
                        const idx = data.configType === 'pg' && data.configIndex !== undefined ? data.configIndex : 0;
                        setSelectedUnit({ type: 'room', data: data.roomConfigurations[idx] || data.roomConfigurations[0], index: idx });
                    }
                }
                else navigate('/');
            } catch (err) {
                console.error(err);
                navigate('/');
            } finally {
                setLoading(false);
            }
        };
        fetchProp();

        if (auth.currentUser) {
            const unsub = subscribeToUserFavorites(auth.currentUser.uid, (favs) => {
                const realId = id.includes('--') ? id.split('--').pop() : id;
                setIsFavorite(favs.some(f => f.propertyId === realId));
            });
            return () => unsub();
        }
    }, [id, navigate]);

    // Check if user has already booked this property
    useEffect(() => {
        if (auth.currentUser && property) {
            const realId = id.includes('--') ? id.split('--').pop() : id;
            const unsub = subscribeToUserBookings(auth.currentUser.uid, (bookings) => {
                const alreadyBooked = bookings.some(b => 
                    (b.propertyId === realId || b.propertyId === property.id || b.propertyId === property.originalId) && 
                    (b.status !== 'Cancelled' && b.status !== 'Rejected')
                );
                setHasBooked(alreadyBooked);
            });
            return () => unsub();
        }
    }, [id, property]);

    useEffect(() => {
        if (step === 2) {
            setOtpError('');
        }
    }, [step]);

    useEffect(() => {
        setCurrentImg(0);
        setViewerIndex(0);
    }, [selectedUnit]);

    // Moved chat sub to top level hook to avoid conditional hook errors
    useEffect(() => {
        if (isChatOpen && activeChat) {
            const unsub = subscribeToMessages(activeChat, (data) => {
                setMessages(data);
            });
            return () => unsub();
        }
    }, [isChatOpen, activeChat]);

    if (loading) return (
        <div className="pd-loading">
            <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1 }} className="pd-loader" />
        </div>
    );

    if (!property) return null;

    const unitImages = selectedUnit?.data?.imageUrls || selectedUnit?.data?.images || [];
    const mainImages = property.imageUrls || property.images || [];
    
    // Use unit-specific images if available, otherwise fallback to property images
    const images = (unitImages.length > 0) ? unitImages : mainImages;
    const selectedLabel = selectedUnit ? (selectedUnit.type === 'bhk' ? selectedUnit.data.bhkType : selectedUnit.data.type) : '';
    let rawTitle = property.name || 'Premium Property';
    
    if (selectedLabel) {
        // If property name starts with something like "2bhk - ", replace that part with current selection
        const prefixRegex = /^(\d+bhk|\d+x\s+sharing|sharing)\s*[-|@]\s*/i;
        if (prefixRegex.test(rawTitle)) {
            rawTitle = rawTitle.replace(prefixRegex, `${selectedLabel} - `);
        } else if (!rawTitle.toLowerCase().includes(selectedLabel.toLowerCase())) {
            rawTitle = `${selectedLabel} - ${rawTitle}`;
        }
    }

    const title = rawTitle.toLowerCase().split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
    const isRoom = property.type?.toLowerCase().includes('room') || property.propertyType === 'Room';
    const activeVacancy = selectedUnit ? Number(selectedUnit.data.vacancy || 0) : Number(property.emptyUnits || 0);
    
    // Dynamic Duration & Amount Calculations for Hotels/Rooms
    const isHotelOrRoom = property?.propertyType === 'Hotel' || property?.propertyType === 'Room' || property?.type === 'Hotel' || property?.type === 'Room';
    let duration = 1;
    if (isHotelOrRoom && bookingData.checkOutDate) {
        const checkIn = new Date(`${bookingData.moveInDate}T00:00:00`);
        const checkOut = new Date(`${bookingData.checkOutDate}T00:00:00`);
        const diffTime = checkOut - checkIn;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        duration = diffDays > 0 ? diffDays : 1;
    }

    const baseRent = Number(String(selectedUnit?.data?.rentAmount || property?.rent || '0').replace(/[^0-9.]/g, '')) || 0;
    const baseAdvance = Number(String(selectedUnit?.data?.advancePayment || property?.advancePayment || '0').replace(/[^0-9.]/g, '')) || 0;
    
    const totalRent = baseRent * duration;
    const totalAdvance = baseAdvance * duration;
    const amountToPay = isHotelOrRoom 
        ? (paymentOption === 'advance' ? totalAdvance : totalRent + totalAdvance)
        : totalAdvance;

    let period = '';
    let displayRent = property.rent || 'Price on Request';

    if (selectedUnit) {
        if (selectedUnit.type === 'bhk') {
            displayRent = `₹${selectedUnit.data.pricePerUnit}`;
        } else {
            displayRent = `₹${selectedUnit.data.rentAmount}`;
        }
    }

    if (displayRent !== 'Price on Request') {
        const rt = (selectedUnit?.data?.rentType || property.rentType)?.toLowerCase();
        if (rt === 'daywise' || rt === 'daily' || property.dailyRent) period = '/day';
        else if (rt === 'weekly' || property.weeklyRent) period = '/wk';
        else period = '/mo';
    }

    const loadRazorpay = () => {
        return new Promise((resolve) => {
            if (window.Razorpay) {
                resolve(true);
                return;
            }
            const script = document.createElement('script');
            script.src = 'https://checkout.razorpay.com/v1/checkout.js';
            script.id = 'razorpay-sdk';
            script.onload = () => resolve(true);
            script.onerror = () => resolve(false);
            document.body.appendChild(script);
        });
    };

    const handleBooking = async () => {
        if (!auth.currentUser) {
            navigate('/auth', { state: { from: window.location.pathname } });
            return;
        }
        if (!bookingData.phone || bookingData.phone.length < 10) {
            alert("Please provide a valid 10-digit phone number.");
            return;
        }

        if (amountToPay <= 0) {
            alert("This property requires a payment to confirm the booking. Please contact support.");
            return;
        }

        setIsSubmitting(true);
        const propRef = doc(db, 'properties', property.originalId || property.id);
        let seatBlocked = false;

        const releaseSeat = async () => {
            if (!seatBlocked) return;
            try {
                await runTransaction(db, async (transaction) => {
                    const sfDoc = await transaction.get(propRef);
                    if (!sfDoc.exists()) return;
                    const data = sfDoc.data();
                    if (selectedUnit.type === 'bhk') {
                        const allocations = [...(data.bhkAllocations || [])];
                        const idx = selectedUnit.index;
                        if (idx !== undefined && allocations[idx]) {
                            allocations[idx].vacancy = Number(allocations[idx].vacancy || 0) + 1;
                            transaction.update(propRef, { bhkAllocations: allocations });
                        }
                    } else {
                        const configs = [...(data.roomConfigurations || [])];
                        const idx = selectedUnit.index;
                        if (idx !== undefined && configs[idx]) {
                            configs[idx].vacancy = Number(configs[idx].vacancy || 0) + 1;
                            transaction.update(propRef, { roomConfigurations: configs });
                        }
                    }
                });
                seatBlocked = false;
                console.log("✅ Seat released successfully.");
            } catch (releaseErr) {
                console.error("Error releasing seat:", releaseErr);
            }
        };

        try {
            // Block seat using a Firestore transaction to prevent race conditions
            await runTransaction(db, async (transaction) => {
                const sfDoc = await transaction.get(propRef);
                if (!sfDoc.exists()) {
                    throw new Error("Property does not exist.");
                }
                const data = sfDoc.data();
                if (selectedUnit.type === 'bhk') {
                    const allocations = [...(data.bhkAllocations || [])];
                    const idx = selectedUnit.index;
                    if (idx !== undefined && allocations[idx]) {
                        const currentVacancy = Number(allocations[idx].vacancy || 0);
                        if (currentVacancy <= 0) {
                            throw new Error("Fully Booked");
                        }
                        allocations[idx].vacancy = currentVacancy - 1;
                        transaction.update(propRef, { bhkAllocations: allocations });
                    }
                } else {
                    const configs = [...(data.roomConfigurations || [])];
                    const idx = selectedUnit.index;
                    if (idx !== undefined && configs[idx]) {
                        const currentVacancy = Number(configs[idx].vacancy || 0);
                        if (currentVacancy <= 0) {
                            throw new Error("Fully Booked");
                        }
                        configs[idx].vacancy = currentVacancy - 1;
                        transaction.update(propRef, { roomConfigurations: configs });
                    }
                }
            });
            seatBlocked = true;
            console.log("✅ Room blocked successfully.");
        } catch (txnErr) {
            console.error("Reservation Error:", txnErr);
            if (txnErr.message === "Fully Booked") {
                alert("Sorry! This room type has just been fully booked by another guest. Please choose a different option.");
            } else {
                alert("Reservation failed due to connection error. Please try again.");
            }
            setIsSubmitting(false);
            return;
        }

        const res = await loadRazorpay();

        if (!res) {
            alert('Payment security module failed to load. Please refresh the page.');
            await releaseSeat();
            setIsSubmitting(false);
            return;
        }

        try {
            // ── STEP 1: Create order on backend (with Route transfers) ────────
            const CREATE_ORDER_URL = import.meta.env.VITE_API_BASE_URL || "https://asia-south1-stayzen-dcc00.cloudfunctions.net/createRazorpayOrder";
            const VERIFY_URL = import.meta.env.VITE_VERIFY_PAYMENT_URL || CREATE_ORDER_URL.replace('createRazorpayOrder', 'verifyRazorpayPayment');

            let orderId = null;
            let commissionPercent = property.commissionPercentage || 10;
            let transfersConfigured = false;

            try {
                const orderRes = await fetch(CREATE_ORDER_URL, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        amount: amountToPay,
                        propertyId: property.originalId || property.id || null,
                        ownerId: property.ownerId || property.userId || property.managerId || null,
                        currency: "INR",
                        receipt: `bk_${auth.currentUser.uid.slice(-8)}`
                    })
                });

                if (orderRes.ok) {
                    const orderData = await orderRes.json();
                    orderId = orderData.orderId;
                    commissionPercent = orderData.commissionPercent;
                    transfersConfigured = orderData.transfersConfigured;
                    console.log(`✅ Order created: ${orderId} | Vendor split: ${orderData.vendorSharePercent}% | Transfers: ${transfersConfigured}`);
                } else {
                    const errData = await orderRes.json();
                    console.error("Order creation failed:", errData.error);
                    alert(`Payment initialization failed: ${errData.details ? JSON.stringify(errData.details) : errData.error}. Please contact support.`);
                    await releaseSeat();
                    setIsSubmitting(false);
                    return; 
                }
            } catch (orderErr) {
                console.error("Could not reach order service:", orderErr.message);
                alert("Payment server is currently unreachable. Please check your internet connection and try again.");
                await releaseSeat();
                setIsSubmitting(false);
                return;
            }

            // ── STEP 2: Open Razorpay with orderId ────────────────────────────
            const options = {
                key: import.meta.env.VITE_RAZORPAY_KEY_ID,
                amount: Math.round(amountToPay * 100),
                currency: "INR",
                order_id: orderId || undefined, // If backend worked, use orderId (enables Route split)
                name: "StayZen",
                description: `Payment - ${title}`,
                modal: {
                    ondismiss: async function () {
                        console.log("Payment cancelled by user. Releasing seat...");
                        await releaseSeat();
                        setIsSubmitting(false);
                    }
                },
                handler: async function (response) {
                    try {
                        const verifyRes = await fetch(VERIFY_URL, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                                razorpay_order_id: response.razorpay_order_id || orderId,
                                razorpay_payment_id: response.razorpay_payment_id,
                                razorpay_signature: response.razorpay_signature,
                                mode: "booking",
                                bookingData: {
                                    ...bookingData,
                                    userId: auth.currentUser.uid,
                                    userEmail: auth.currentUser.email,
                                    userName: bookingData.name,
                                    userPhone: bookingData.phone,
                                    propertyId: property.originalId || property.id,
                                    propertyName: title,
                                    ownerId: property.ownerId || property.userId || property.managerId || null,
                                    rent: displayRent,
                                    rentType: selectedUnit?.data?.rentType || property.rentType || 'Monthly',
                                    advance: baseAdvance,
                                    totalRent: totalRent,
                                    totalAdvance: totalAdvance,
                                    amountPaid: amountToPay,
                                    paymentOption: paymentOption,
                                    rentPaid: (paymentOption === 'full' || paymentOption === 'rent') ? 'Paid Online' : 'Pending',
                                    advancePaid: (paymentOption === 'full' || paymentOption === 'advance') ? 'Paid Online' : 'Pending',
                                    durationDays: duration,
                                    checkInTime: bookingData.checkInTime || '',
                                    checkOutDate: bookingData.checkOutDate || '',
                                    checkOutTime: bookingData.checkOutTime || '',
                                    unitDetails: selectedUnit ? (selectedUnit.type === 'bhk' ? selectedUnit.data.bhkType : selectedUnit.data.type) : 'Standard',
                                    commissionPercentage: commissionPercent,
                                    vendorSplitConfigured: transfersConfigured
                                }
                            })
                        });

                        const verifyData = await verifyRes.json();

                        if (verifyData.verified) {
                            setStep(3);
                            console.log("✅ Booking verified and created:", verifyData.bookingId);
                            
                            // Send notifications
                            const targetOwnerId = property.ownerId || property.userId || property.managerId || null;
                            const unitName = selectedUnit ? (selectedUnit.type === 'bhk' ? selectedUnit.data.bhkType : selectedUnit.data.type) : 'Standard';
                            const payStatusText = paymentOption === 'full' ? 'Rent + Advance' : 'Advance';

                            // 1. Notify Vendor
                            if (targetOwnerId) {
                                try {
                                    await addDoc(collection(db, "notifications"), {
                                        title: 'New Booking & Payment Received!',
                                        message: `Guest ${bookingData.name} has booked ${title} (Unit: ${unitName}) for ${duration} ${duration === 1 ? 'day' : 'days'}. They paid the ${payStatusText} of ₹${amountToPay} online.`,
                                        type: 'vendor_booking',
                                        targetId: targetOwnerId,
                                        createdAt: new Date().toISOString(),
                                        read: false,
                                        emailTrigger: true
                                    });
                                    console.log("✅ Vendor notified");
                                } catch (notifErr) {
                                    console.error("Error sending vendor notification:", notifErr);
                                }
                            }

                            // 2. Notify User (Guest)
                            try {
                                await addDoc(collection(db, "notifications"), {
                                    title: 'Booking Confirmed!',
                                    message: `Your booking for ${title} (Unit: ${unitName}) is confirmed for ${duration} ${duration === 1 ? 'day' : 'days'}. You paid the ${payStatusText} of ₹${amountToPay} online.`,
                                    type: 'user_booking',
                                    targetId: auth.currentUser.uid,
                                    createdAt: new Date().toISOString(),
                                    read: false,
                                    emailTrigger: true
                                });
                                console.log("✅ User notified");
                            } catch (notifErr) {
                                console.error("Error sending user notification:", notifErr);
                            }

                            // 3. Notify Admin
                            try {
                                await notifyAdmin(
                                    'New Booking Confirmed',
                                    `Guest ${bookingData.name} booked ${title} (Unit: ${unitName}). Paid ${payStatusText} of ₹${amountToPay}.`
                                );
                                console.log("✅ Admin notified");
                            } catch (notifErr) {
                                console.error("Error sending admin notification:", notifErr);
                            }
                        } else {
                            throw new Error(verifyData.error || "Verification failed");
                        }
                    } catch (error) {
                        console.error("Booking Creation Error:", error);
                        alert("Payment successful but booking verification failed. Please contact support with Payment ID: " + response.razorpay_payment_id);
                        await releaseSeat();
                    } finally {
                        setIsSubmitting(false);
                    }
                },
                prefill: {
                    name: bookingData.name || auth.currentUser?.displayName || "",
                    email: auth.currentUser?.email || "",
                    contact: bookingData.phone || ""
                },
                theme: { color: "#45A194" }
            };

            const rzp = new window.Razorpay(options);
            rzp.on('payment.failed', function (response) {
                alert("Payment Failed: " + response.error.description);
                setIsSubmitting(false);
            });
            rzp.open();
        } catch (error) {
            console.error("Razorpay Error:", error);
            alert("Failed to initialize payment.");
            setIsSubmitting(false);
        }
    };


    const handleStartChat = async (targetUserId, targetUserName = "Resident") => {
        if (!auth.currentUser) return navigate('/auth', { state: { from: window.location.pathname } });
        try {
            const chatId = await findOrCreateChat(
                auth.currentUser.uid,
                targetUserId,
                auth.currentUser.displayName || auth.currentUser.email.split('@')[0],
                targetUserName
            );
            setActiveChat(chatId);
            setIsChatOpen(true);
        } catch (error) { console.error(error); }
    };

    const handleSendMessage = async (e) => {
        e.preventDefault();
        if (!newMessage.trim() || !activeChat || !auth.currentUser) return;
        try {
            await sendMessage(activeChat, {
                text: newMessage,
                senderId: auth.currentUser.uid,
                participants: activeChat.split('_')
            });
            setNewMessage('');
        } catch (error) {
            console.error("Error sending message:", error);
        }
    };

    const handleFavorite = async () => {
        if (!auth.currentUser) {
            navigate('/auth', { state: { from: location.pathname } });
            return;
        }
        await toggleFavorite(auth.currentUser.uid, property);
    };

    const handleShare = async () => {
        const shareData = {
            title: `StayZen | ${title}`,
            text: `Check out this amazing property: ${title} in ${property.location || ''}`,
            url: window.location.href
        };
        try {
            if (navigator.share) {
                await navigator.share(shareData);
            } else {
                await navigator.clipboard.writeText(window.location.href);
                alert('Link copied to clipboard! 📋');
            }
        } catch (err) {
            console.error('Error sharing:', err);
        }
    };

    return (
        <div className="pd-root">
            {/* Upper Header Navigation */}
            <div className="pd-header-nav">
                <button onClick={() => navigate(-1)} className="back-btn">
                    <ArrowLeft size={20} />
                    <span>Back to Explore</span>
                </button>
                <div className="pd-nav-actions">
                    <button onClick={handleFavorite} className={`action-btn ${isFavorite ? 'fav-active' : ''}`}>
                        <Heart size={20} fill={isFavorite ? "#ef4444" : "none"} color={isFavorite ? "#ef4444" : "currentColor"} />
                    </button>
                    <button className="action-btn" onClick={handleShare} title="Share Property">
                        <Share2 size={20} />
                    </button>
                </div>
            </div>

            <div className="pd-container">
                {/* ── Premium Airbnb-Style Gallery ── */}
                <div className="pd-gallery-wrapper">
                    {/* Hero image */}
                    <div
                        className="gal-hero"
                        onClick={() => { setViewerIndex(0); setShowFullscreen(true); }}
                    >
                        <img src={images[0]} alt={title} loading="lazy" decoding="async" />
                        <div className="gal-hero-shine" />
                    </div>

                    {/* 2×2 thumb grid — only when 2+ images */}
                    {images.length >= 2 && (
                        <div className="gal-thumbs">
                            {[1, 2, 3, 4].map((idx) => (
                                images[idx] ? (
                                    <div
                                        key={idx}
                                        className="gal-thumb"
                                        onClick={() => { setViewerIndex(idx); setShowFullscreen(true); }}
                                    >
                                        <img src={images[idx]} alt={`${title} ${idx + 1}`} loading="lazy" decoding="async" />
                                        {/* dim last thumb if more images remain */}
                                        {idx === 4 && images.length > 5 && (
                                            <div className="gal-thumb-more">
                                                <span>+{images.length - 5}</span>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div key={idx} className="gal-thumb gal-thumb-empty" />
                                )
                            ))}
                        </div>
                    )}

                    {/* View All Photos button */}
                    {images.length > 1 && (
                        <button
                            className="gal-view-all-btn"
                            onClick={() => { setViewerIndex(0); setShowFullscreen(true); }}
                        >
                            <Layers size={16} />
                            View All {images.length} Photos
                        </button>
                    )}
                </div>

                {/* Content Grid */}
                <div className="pd-content-grid">
                    <div className="pd-main-info">
                        <div className="pd-info-card">
                            <div className="type-badge">
                                {property.postType === 'roommate' ? 'Roommate Matching' : property.type}
                            </div>
                            <h1>{title}</h1>
                            <div className="loc-string">
                                <MapPin size={18} />
                                <span>
                                    {property.address 
                                        ? `${property.address.area ? property.address.area + ', ' : ''}${property.address.city}${property.address.state ? ', ' + property.address.state : ''}`
                                        : property.location}
                                </span>
                            </div>

                            <div className="rating-row">
                                <div className="stars">
                                    {[...Array(5)].map((_, i) => (
                                        <Star key={i} size={16} fill={i < 4 ? "#f59e0b" : "none"} color="#f59e0b" />
                                    ))}
                                </div>
                                <span className="score">4.8 / 5.0</span>
                                {property.postType === 'roommate' && (
                                    <span className="user-badge" style={{ marginLeft: '10px', fontSize: '12px', background: '#f1f5f9', padding: '4px 8px', borderRadius: '6px', fontWeight: '700', color: '#64748b' }}>
                                        Posted by {property.userName}
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Unit Selection Section */}
                        {((property.bhkAllocations?.length > 1) || (property.roomConfigurations?.length > 1)) && (
                            <div className="pd-section unit-selection">
                                <h3>Available Configurations</h3>
                                <div className="unit-chips">
                                    {property.bhkAllocations?.map((alloc, idx) => (
                                        <button
                                            key={`bhk-${idx}`}
                                            className={`unit-chip ${selectedUnit?.type === 'bhk' && selectedUnit?.index === idx ? 'active' : ''}`}
                                            onClick={() => setSelectedUnit({ type: 'bhk', data: alloc, index: idx })}
                                        >
                                            <div className="chip-header">
                                                <Layers size={14} />
                                                <span>{alloc.bhkType}{(alloc.ac === 'Yes' || alloc.ac === 'yes') ? ' - AC' : ''}</span>
                                            </div>
                                            <div className="chip-price">₹{alloc.pricePerUnit}</div>
                                        </button>
                                    ))}
                                    {property.roomConfigurations?.map((conf, idx) => (
                                        <button
                                            key={`room-${idx}`}
                                            className={`unit-chip ${selectedUnit?.type === 'room' && selectedUnit?.index === idx ? 'active' : ''}`}
                                            onClick={() => setSelectedUnit({ type: 'room', data: conf, index: idx })}
                                        >
                                            <div className="chip-header">
                                                <Users size={14} />
                                                <span>{(conf.type === 'Custom' ? conf.customType : conf.type)}{(conf.ac === 'Yes' || conf.ac === 'yes') ? ' - AC' : ''}</span>
                                            </div>
                                            <div className="chip-price">₹{conf.rentAmount}</div>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {property.postType === 'roommate' ? (
                            <>
                                <div className="pd-section">
                                    <h3>Resident Background</h3>
                                    <div className="amenities-grid">
                                        <div className="amenity-item">
                                            <User size={20} />
                                            <span>{property.posterGender} • {property.posterOccupation || 'Resident'}</span>
                                        </div>
                                        <div className="amenity-item">
                                            <Sparkles size={20} />
                                            <span>Looking for: {property.preferredGender}</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="pd-section">
                                    <h3>Sharing & Space</h3>
                                    <div className="amenities-grid">
                                        <div className="amenity-item">
                                            <Users size={20} />
                                            <span>{property.sharingType || '2x Sharing'}</span>
                                        </div>
                                        {property.amenities && property.amenities.split(',').map((am, idx) => (
                                            <div className="amenity-item" key={idx}>
                                                <Info size={20} />
                                                <span>{am.trim()}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="pd-section">
                                    <h3>Ideal Roommate Qualities</h3>
                                    <div className="qualities-box" style={{ background: '#f0fdf4', padding: '15px', borderRadius: '12px', border: '1px solid #bbf7d0', color: '#166534', fontWeight: '600' }}>
                                        <CheckCircle2 size={18} style={{ marginRight: '8px', verticalAlign: 'middle' }} />
                                        {property.qualities || 'Flexible and clean roommate'}
                                    </div>
                                </div>
                            </>
                        ) : (
                            <div className="pd-section">
                                <h3>Infrastructure & Amenities</h3>
                                <div className="amenities-grid">
                                    {property.wifiAvailable === 'Yes' && (
                                        <div className="amenity-item">
                                            <Wifi size={20} />
                                            <span>WiFi Available</span>
                                        </div>
                                    )}
                                    {property.powerBackup === 'Yes' && (
                                        <div className="amenity-item">
                                            <Zap size={20} />
                                            <span>Power Backup</span>
                                        </div>
                                    )}
                                    {property.parkingSpace === 'Yes' && (
                                        <div className="amenity-item">
                                            <Car size={20} />
                                            <span>Parking Space</span>
                                        </div>
                                    )}
                                    {property.waterAvailability === 'Yes' && (
                                        <div className="amenity-item">
                                            <Droplets size={20} />
                                            <span>Water Supply</span>
                                        </div>
                                    )}
                                    {property.liftAvailable === 'Yes' && (
                                        <div className="amenity-item">
                                            <ArrowUpDown size={20} />
                                            <span>Lift Access</span>
                                        </div>
                                    )}
                                    {property.cctvSecurity === 'Yes' && (
                                        <div className="amenity-item">
                                            <Shield size={20} />
                                            <span>CCTV Security</span>
                                        </div>
                                    )}
                                    {property.individualCooking === 'Yes' && (
                                        <div className="amenity-item">
                                            <Coffee size={20} />
                                            <span>Cooking Allowed</span>
                                        </div>
                                    )}
                                    {(selectedUnit?.data?.ac === 'Yes' || selectedUnit?.data?.ac === 'yes' || selectedUnit?.data?.ac === 'Both' || property.isProvidingAC === 'Yes' || property.isProvidingAC === 'Both' || property.isProvidingAC === 'yes') && (
                                        <div className="amenity-item">
                                            <Wind size={20} />
                                            <span>{(selectedUnit?.data?.ac === 'Both' || property.isProvidingAC === 'Both') ? 'Both AC and Non AC' : 'AC Room'}</span>
                                        </div>
                                    )}
                                    <div className="amenity-item">
                                        <Home size={20} />
                                        <span>{property.furnitureProvided || 'Semi-Furnished'}</span>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="pd-section">
                            <h3>Property Rules & Policies</h3>
                            <div className="policies-stack">
                                <div className="policy-note">
                                    <CheckCircle2 size={18} className="text-pos" />
                                    <span>Advance Payment: {selectedUnit?.data?.advancePayment || property.advancePayment ? `₹${selectedUnit?.data?.advancePayment || property.advancePayment}` : 'Required'}</span>
                                </div>
                                <div className="policy-note">
                                    <CheckCircle2 size={18} className="text-pos" />
                                    <span>Rent Type: {selectedUnit?.data?.rentType || property.rentType || 'Monthly'}</span>
                                </div>
                                <div className="policy-note">
                                    <CheckCircle2 size={18} className="text-pos" />
                                    <span>Air Conditioning (AC): {(selectedUnit?.data?.ac === 'Yes' || selectedUnit?.data?.ac === 'yes') ? 'Available' : 'Not Available'}</span>
                                </div>
                                <div className="policy-note">
                                    <CheckCircle2 size={18} className="text-pos" />
                                    <span>
                                        Notice Period: {
                                            (property.noticePeriod || ((property.propertyType === 'Hotel' || property.propertyType === 'Room' || property.type === 'Hotel' || property.type === 'Room') ? 'No Notice' : '1 Month')) === 'No Notice' 
                                                ? 'None' 
                                                : `${property.noticePeriod || '1 Month'} required before vacating`
                                        }
                                    </span>
                                </div>
                                {(property.propertyType === 'Hotel' || property.propertyType === 'Room' || property.type === 'Hotel' || property.type === 'Room') && (
                                    <div className="policy-note">
                                        <CheckCircle2 size={18} className="text-pos" />
                                        <span>
                                            Today at {formatTime12h(property.checkInTime || property.features?.checkInTime || '12:00')} to Tomorrow at {formatTime12h(property.checkOutTime || property.features?.checkOutTime || '11:00')} (Flexible check-in/out based on availability)
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="pd-section description">
                            <h3>{property.postType === 'roommate' ? 'Rules & Further Details' : 'About the Property'}</h3>
                            <p>{property.description || property.postDetails || 'Experience premium living at this meticulously managed property. Designed for comfort and convenience, it offers everything a modern resident needs.'}</p>
                        </div>
                    </div>

                    {/* Sticky Sidebar Booking Card */}
                    <div className="pd-sidebar">
                        <div className="sticky-booking-card">
                            <div className="price-header">
                                <div className="price-val">
                                    <span className="big">{displayRent}</span>
                                    <span className="per">{period}</span>
                                </div>
                                <div className={`status-tag ${activeVacancy > 0 ? 'available' : 'booked'}`}>
                                    {activeVacancy > 0 ? 'Available Now' : 'Fully Booked'}
                                </div>
                            </div>

                            <div className="booking-form-box">
                                {property.postType === 'roommate' ? (
                                    <div className="roommate-action-step">
                                        <div className="avail-info" style={{ background: '#fdf2f2', color: '#991b1b', marginBottom: '20px' }}>
                                            <Info size={16} />
                                            <span>Interested in being a roommate? Send a chat request to {property.userName}.</span>
                                        </div>
                                        <button
                                            className="reserve-btn"
                                            onClick={() => handleStartChat(property.userId || property.ownerId, property.userName || property.ownerName)}
                                        >
                                            Connect & Chat
                                            <MessageSquare size={20} />
                                        </button>
                                        <p style={{ fontSize: '12px', color: '#94a3b8', textAlign: 'center', marginTop: '15px', fontWeight: '600' }}>
                                            Communication is secured and only allowed once they accept your request.
                                        </p>
                                    </div>
                                ) : (
                                    <>
                                        {step === 1 && (
                                            <div className="mobile-price-row-virtual">
                                                <div className="mobile-price-col">
                                                    <span className="m-price">{displayRent}</span>
                                                    <span className="m-per">PER {period === '/day' ? 'DAY' : (period === '/wk' ? 'WEEK' : 'MONTH')}</span>
                                                </div>
                                            </div>
                                        )}
                                        {step === 1 && (
                                            <div className="step-initial">
                                                <div className="form-tip">
                                                    <ShieldCheck size={14} /> Zero Brokerage • <Star size={14} /> Quality Assured
                                                </div>
                                                <div className="avail-info">
                                                    <Sparkles size={18} />
                                                    <span>Reserve your stay at {selectedUnit?.data?.bhkType || selectedUnit?.data?.type || 'this property'}.</span>
                                                </div>
                                                <button
                                                    className="reserve-btn"
                                                    onClick={hasBooked ? null : (activeVacancy > 0 ? () => {
                                                        if (!auth.currentUser) {
                                                            navigate('/auth', { state: { from: window.location.pathname } });
                                                        } else {
                                                            setStep(2);
                                                        }
                                                    } : handleNotifyMe)}
                                                    disabled={hasBooked || isSubmitting}
                                                >
                                                    {hasBooked ? 'Already Booked' : (activeVacancy > 0 ? 'Book Now' : 'Notify Me')}
                                                    {hasBooked ? <CheckCircle2 size={20} /> : <ArrowRight size={20} />}
                                                </button>
                                            </div>
                                        )}
                                    </>
                                )}

                                {step === 2 && (
                                    <div className="step-form">
                                        <button className="form-close-btn" onClick={() => setStep(1)}><X size={20} /></button>
                                        <h4>Finalize Your Stay</h4>
                                        <div className="input-group">
                                            <label>Your Name</label>
                                            <input
                                                type="text"
                                                placeholder="Enter full name"
                                                value={bookingData.name}
                                                onChange={(e) => setBookingData({ ...bookingData, name: e.target.value })}
                                            />
                                        </div>
                                        <div className="input-group">
                                            <label>Phone Number</label>
                                            <div className="phone-input-wrap">
                                                <input
                                                    type="tel"
                                                    placeholder="Enter 10-digit mobile"
                                                    value={bookingData.phone}
                                                    onChange={(e) => setBookingData({ ...bookingData, phone: e.target.value })}
                                                />
                                            </div>
                                            {otpError && <p className="otp-error-msg" style={{ color: '#ef4444', fontSize: '0.875rem', marginTop: '4px' }}>{otpError}</p>}
                                        </div>
                                        {isHotelOrRoom ? (
                                            <>
                                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '12px' }}>
                                                    <div className="input-group" style={{ marginBottom: 0 }}>
                                                        <label>Check-in Date</label>
                                                        <input
                                                            type="date"
                                                            value={bookingData.moveInDate}
                                                            onChange={(e) => setBookingData({ ...bookingData, moveInDate: e.target.value })}
                                                        />
                                                    </div>
                                                    <div className="input-group" style={{ marginBottom: 0 }}>
                                                        <label>Check-in Time</label>
                                                        <input
                                                            type="time"
                                                            value={bookingData.checkInTime}
                                                            onChange={(e) => setBookingData({ ...bookingData, checkInTime: e.target.value })}
                                                        />
                                                    </div>
                                                </div>
                                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '12px' }}>
                                                    <div className="input-group" style={{ marginBottom: 0 }}>
                                                        <label>Check-out Date <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 'normal' }}>(Optional)</span></label>
                                                        <input
                                                            type="date"
                                                            min={bookingData.moveInDate}
                                                            value={bookingData.checkOutDate}
                                                            onChange={(e) => setBookingData({ ...bookingData, checkOutDate: e.target.value })}
                                                        />
                                                    </div>
                                                    <div className="input-group" style={{ marginBottom: 0 }}>
                                                        <label>Check-out Time <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 'normal' }}>(Optional)</span></label>
                                                        <input
                                                            type="time"
                                                            value={bookingData.checkOutTime}
                                                            onChange={(e) => setBookingData({ ...bookingData, checkOutTime: e.target.value })}
                                                        />
                                                    </div>
                                                </div>
                                                <div style={{ background: '#f0fdf4', padding: '10px 16px', borderRadius: '10px', fontSize: '13px', fontWeight: '600', color: '#16a34a', marginBottom: '15px', border: '1px solid #bbf7d0', display: 'inline-block' }}>
                                                    Stay Duration: {duration} {duration === 1 ? 'Day' : 'Days'}
                                                </div>
                                            </>
                                        ) : (
                                            <div className="input-group">
                                                <label>Move-in Date</label>
                                                <input
                                                    type="date"
                                                    value={bookingData.moveInDate}
                                                    onChange={(e) => setBookingData({ ...bookingData, moveInDate: e.target.value })}
                                                />
                                            </div>
                                        )}

                                        <div className="booking-summary-box" style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '16px', marginBottom: '20px', marginTop: '10px' }}>
                                            <h5 style={{ margin: '0 0 12px 0', fontSize: '14px', fontWeight: '700', color: '#1e293b' }}>Payment Summary</h5>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '14px' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                                    <span style={{ color: '#64748b' }}>Rent {isHotelOrRoom ? `(${duration} ${duration === 1 ? 'day' : 'days'})` : '(Monthly)'}</span>
                                                    <strong style={{ color: '#0f172a' }}>₹{totalRent}</strong>
                                                </div>
                                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                                    <span style={{ color: '#64748b' }}>Advance Payment</span>
                                                    <strong style={{ color: '#0f172a' }}>₹{totalAdvance}</strong>
                                                </div>
                                                <div style={{ height: '1px', background: '#e2e8f0', margin: '8px 0' }}></div>
                                                
                                                {isHotelOrRoom ? (
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '15px' }}>
                                                        <span style={{ color: '#1e293b', fontWeight: '700' }}>Total Amount</span>
                                                        <strong style={{ color: '#10b981', fontWeight: '800' }}>₹{totalRent + totalAdvance}</strong>
                                                    </div>
                                                ) : (
                                                    <>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '15px' }}>
                                                            <span style={{ color: '#1e293b', fontWeight: '700' }}>Due Now (Advance)</span>
                                                            <strong style={{ color: '#10b981', fontWeight: '800' }}>₹{totalAdvance}</strong>
                                                        </div>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: '#64748b', marginTop: '2px' }}>
                                                            <span>Due at Move-in (Rent)</span>
                                                            <span>₹{totalRent}</span>
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                        </div>

                                        {isHotelOrRoom && (
                                            <div className="payment-options-selector" style={{ marginBottom: '20px' }}>
                                                <label style={{ fontSize: '13px', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '8px' }}>Select Payment Option</label>
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                                    <label style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'white', border: `1.5px solid ${paymentOption === 'advance' ? '#10b981' : '#e2e8f0'}`, padding: '12px 16px', borderRadius: '12px', cursor: 'pointer', margin: 0 }}>
                                                        <input type="radio" name="paymentOption" value="advance" checked={paymentOption === 'advance'} onChange={() => setPaymentOption('advance')} style={{ accentColor: '#10b981', width: '16px', height: '16px' }} />
                                                        <div>
                                                            <div style={{ fontSize: '14px', fontWeight: '750', color: '#1e293b' }}>Pay Advance Only</div>
                                                            <div style={{ fontSize: '12px', color: '#64748b' }}>Pay ₹{totalAdvance} now to book. Pay rent to vendor later.</div>
                                                        </div>
                                                    </label>
                                                    <label style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'white', border: `1.5px solid ${paymentOption === 'full' ? '#10b981' : '#e2e8f0'}`, padding: '12px 16px', borderRadius: '12px', cursor: 'pointer', margin: 0 }}>
                                                        <input type="radio" name="paymentOption" value="full" checked={paymentOption === 'full'} onChange={() => setPaymentOption('full')} style={{ accentColor: '#10b981', width: '16px', height: '16px' }} />
                                                        <div>
                                                            <div style={{ fontSize: '14px', fontWeight: '750', color: '#1e293b' }}>Pay Full Amount</div>
                                                            <div style={{ fontSize: '12px', color: '#64748b' }}>Pay ₹{totalAdvance + totalRent} now (Rent + Advance).</div>
                                                        </div>
                                                    </label>
                                                </div>
                                            </div>
                                        )}

                                        <button className="confirm-btn" onClick={handleBooking} disabled={isSubmitting || hasBooked}>
                                            {isSubmitting ? 'Opening Payment Gateway...' : hasBooked ? 'Already Booked' : `Pay ₹${amountToPay} & Book Now`}
                                        </button>
                                        <button className="back-link" onClick={() => setStep(1)}>Changed my mind?</button>
                                    </div>
                                )}

                                {step === 3 && (
                                    <div className="step-success">
                                        <div className="success-icon"><CheckCircle2 size={48} /></div>
                                        <h4>Booking Confirmed!</h4>
                                        <p>Your payment for <strong>{selectedUnit?.data?.bhkType || selectedUnit?.data?.type || ''}</strong> was successful. We've notified the manager of your stay at <strong>{title}</strong>.</p>
                                        <button className="done-btn" onClick={() => navigate('/bookings')}>View My Bookings</button>
                                    </div>
                                )}
                            </div>

                            <div className="trust-badges">
                                <div className="t-node"><ShieldCheck size={16} /> <span>100% Secure</span></div>
                                <div className="t-node"><Sparkles size={16} /> <span>StayZen Verified</span></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Fullscreen Viewer Portal */}
            {createPortal(
                <AnimatePresence>
                    {showFullscreen && (
                        <motion.div
                            className="pd-lightbox-overlay"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setShowFullscreen(false)}
                        >
                            <button className="lb-close" onClick={() => setShowFullscreen(false)}><X size={32} /></button>

                            <div className="lb-stage" onClick={(e) => e.stopPropagation()}>
                                <button className="lb-nav prev" onClick={() => setViewerIndex((prev) => (prev - 1 + images.length) % images.length)}>
                                    <ChevronLeft size={40} />
                                </button>

                                <motion.div
                                    className="lb-img-container"
                                    key={viewerIndex}
                                    initial={{ scale: 0.9, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    transition={{ type: "spring", damping: 25 }}
                                >
                                    <img src={images[viewerIndex]} alt="Property Large View" />
                                </motion.div>

                                <button className="lb-nav next" onClick={() => setViewerIndex((prev) => (prev + 1) % images.length)}>
                                    <ChevronRight size={40} />
                                </button>
                            </div>

                            <div className="lb-counter">
                                {viewerIndex + 1} / {images.length}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>,
                document.body
            )}
            {/* Floating Chat Modal */}
            <AnimatePresence>
                {isChatOpen && activeChat && (
                    <motion.div 
                        className="floating-chat-container glass-card"
                        initial={{ opacity: 0, y: 100, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 100, scale: 0.9 }}
                    >
                        <div className="chat-header-mini">
                            <div className="user-info-mini">
                                <div className="status-dot-active"></div>
                                <span>Quick Connect</span>
                            </div>
                            <button onClick={() => setIsChatOpen(false)}><X size={18} /></button>
                        </div>
                        
                        <div className="chat-messages-mini">
                            {messages.length === 0 ? (
                                <div className="empty-chat-mini">
                                    <MessageSquare size={32} />
                                    <p>Start your conversation...</p>
                                </div>
                            ) : (
                                messages.map((m, i) => (
                                    <div key={i} className={`msg-bubble-mini ${m.senderId === auth.currentUser?.uid ? 'sent' : 'received'}`}>
                                        <p>{m.text}</p>
                                    </div>
                                ))
                            )}
                        </div>

                        <form className="chat-input-mini" onSubmit={handleSendMessage}>
                            <input 
                                type="text" 
                                placeholder="Type a message..." 
                                value={newMessage}
                                onChange={(e) => setNewMessage(e.target.value)}
                            />
                            <button type="submit"><Send size={18} /></button>
                        </form>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default PropertyDetails;
