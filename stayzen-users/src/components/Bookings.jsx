import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { auth } from '../firebase';
import { subscribeToUserBookings, deleteBooking, getPaymentByBookingId } from '../services/dataService';
import {
    Calendar,
    MapPin,
    CalendarCheck,
    Clock,
    Search,
    ArrowRight,
    Receipt,
    X
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { getPropertyById } from '../services/dataService';
import './Bookings.css';

const BookingCard = ({ booking, index, activeTab, handlePayment, handleCancel, handleViewReceipt }) => {
    const [propertyData, setPropertyData] = useState(null);

    useEffect(() => {
        if (booking.propertyId) {
            getPropertyById(booking.propertyId).then(data => {
                if (data) setPropertyData(data);
            }).catch(err => console.error("Enrichment Error:", err));
        }
    }, [booking.propertyId]);

    const displayImage = 
        (propertyData?.images && propertyData.images[0]) || 
        (propertyData?.propertyImage) ||
        (booking.images && booking.images[0]) || 
        booking.propertyThumbnail || 
        booking.propertyImage || 
        (booking.image && !booking.image.includes('images.unsplash.com/photo-1512917774080-9991f1c4c750') ? booking.image : 'https://images.unsplash.com/photo-1555505019-8c3f4c19e309?auto=format&fit=crop&q=80&w=800');

    return (
        <motion.div
            className="intel-booking-card-v3"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ delay: index * 0.05 }}
        >
            <div className="card-media-v3">
                <img src={displayImage} alt={booking.propertyName} />
                <div className={`status-badge-v3 ${booking.status?.toLowerCase() || 'pending'}`}>
                    {booking.status === 'Advance Paid' ? 'Verification Pending' : (booking.status || 'Pending')}
                </div>
            </div>

            <div className="card-content-v3">
                <div className="card-header-v3">
                    <h3 className="title-v3">{booking.propertyName}</h3>
                    <div className="meta-row-v3">
                        <span className="meta-tag"><MapPin size={12} /> {booking.location}</span>
                        <span className="meta-tag"><Calendar size={12} /> {new Date(booking.moveInDate || booking.createdAt).toLocaleDateString()}</span>
                    </div>
                </div>

                <div className="price-info-v3">
                    <div className="price-item">
                        <span className="p-label">Deposit/Advance</span>
                        <span className="p-value">₹{booking.advance && booking.advance !== '0' ? booking.advance : '1,000'}</span>
                    </div>
                </div>

                <div className="card-footer-v3">
                    {activeTab === 'Pending' ? (
                        <div className="action-stack-v3">
                            {booking.status === 'Rejected' || booking.status === 'Cancelled' ? (
                                <div className={`status-alert-v3 ${booking.status.toLowerCase()}`}>
                                    {booking.status === 'Rejected' ? 'Application Rejected' : 'Cancelled'}
                                </div>
                            ) : (
                                <>
                                    {booking.status !== 'Advance Paid' ? (
                                        <button className="btn-pay-v3" onClick={() => handlePayment(booking)}>
                                            Complete Payment
                                        </button>
                                    ) : (
                                        <div className="status-wait-v3">
                                            <Clock size={16} /> Waiting for Owner Approval
                                        </div>
                                    )}
                                    <button className="btn-cancel-v3" onClick={() => handleCancel(booking.id)}>
                                        Cancel Booking
                                    </button>
                                </>
                            )}
                        </div>
                    ) : (
                        <div className="action-stack-v3">
                            <button className="btn-receipt-v3" onClick={() => handleViewReceipt(booking)}>
                                <Receipt size={16} /> Transaction Receipt
                            </button>
                        </div>
                    )}
                    
                    <Link to={`/property/${booking.propertyId || booking.originalId}`} className="btn-details-link">
                        View Details <ArrowRight size={14} />
                    </Link>
                </div>
            </div>
        </motion.div>
    );
};

const Bookings = () => {
    const [activeTab, setActiveTab] = useState('Pending');
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedPayment, setSelectedPayment] = useState(null);
    const [viewingReceipt, setViewingReceipt] = useState(false);

    useEffect(() => {
        if (!auth.currentUser) {
            setLoading(false);
            return;
        }

        const unsubscribe = subscribeToUserBookings(auth.currentUser.uid, (data) => {
            setBookings(data);
            setLoading(false);
        });

        return () => unsubscribe();
    }, []);

    const filteredBookings = bookings.filter(b => {
        const status = b.status || 'Upcoming';
        if (activeTab === 'Pending') {
            return status === 'Upcoming' || status === 'Pending' || status === 'Advance Paid' || status === 'Rejected' || status === 'Cancelled';
        } else {
            return status === 'Booked' || status === 'Confirmed' || status === 'Completed';
        }
    });

    const handleCancel = async (id) => {
        if (window.confirm("Are you sure you want to cancel this booking?")) {
            try {
                await deleteBooking(id);
            } catch (error) {
                console.error("Cancel Error:", error);
                alert("Failed to cancel booking.");
            }
        }
    };

    const handlePayment = (booking) => {
        let rawAmount = booking.advance;
        if (!rawAmount || rawAmount === '0' || rawAmount === 0) {
            rawAmount = '1000';
        }

        const amount = parseFloat(rawAmount.toString().replace(/[^0-9.]/g, '')) || 0;

        if (amount <= 0) {
            alert("This stay has no advance payment required.");
            return;
        }

        const options = {
            key: import.meta.env.VITE_RAZORPAY_KEY_ID,
            amount: amount * 100,
            currency: "INR",
            name: "StayZen",
            description: `Advance Payment for ${booking.propertyName}`,
            image: "https://i.imgur.com/3g7nmJC.png",
            handler: async function (response) {
                try {
                    const apiBase = import.meta.env.VITE_API_BASE_URL || "https://asia-south1-stayzen-dcc00.cloudfunctions.net";
                    const VERIFY_URL = `${apiBase}/verifyRazorpayPayment`;
                    
                    const verifyRes = await fetch(VERIFY_URL, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_signature: response.razorpay_signature,
                            mode: "booking",
                            bookingData: {
                                ...booking,
                                userId: auth.currentUser.uid,
                                userName: auth.currentUser.displayName || auth.currentUser.email,
                                paymentMethod: 'Razorpay'
                            }
                        })
                    });

                    const verifyData = await verifyRes.json();
                    if (verifyData.verified) {
                        alert("Payment Successful! Your stay is now officially confirmed.");
                        setActiveTab('Confirmed');
                    } else {
                        throw new Error(verifyData.error || "Verification failed");
                    }
                } catch (error) {
                    console.error("Payment Record Error:", error);
                    alert("Payment successful but database update failed. Please contact support.");
                }
            },
            prefill: {
                name: auth.currentUser?.displayName || "User",
                email: auth.currentUser?.email || ""
            },
            theme: { color: "#45A194" }
        };

        if (!window.Razorpay) {
            alert("Payment gateway is currently unavailable. Please check your internet connection and try again.");
            return;
        }

        const rzp = new window.Razorpay(options);
        rzp.open();
    };

    const handleViewReceipt = async (booking) => {
        try {
            const payment = await getPaymentByBookingId(booking.id);
            if (payment) {
                setSelectedPayment(payment);
                setViewingReceipt(true);
            } else {
                alert("Receipt not found for this booking.");
            }
        } catch (error) {
            console.error("Receipt Fetch Error:", error);
            alert("Error loading receipt.");
        }
    };

    return (
        <div className="intel-dashboard bookings-view">
            <div className="intel-content-wrapper">
                <div className="intel-tabs-container">
                    <div className="intel-tabs">
                        {['Pending', 'Confirmed'].map(tab => (
                            <button
                                key={tab}
                                className={`intel-tab-btn ${activeTab === tab ? 'active' : ''}`}
                                onClick={() => setActiveTab(tab)}
                            >
                                {tab === 'Pending' ? <Clock size={18} /> : <CalendarCheck size={18} />}
                                <span>{tab === 'Pending' ? 'Active Requests' : 'Confirmed Stays'}</span>
                            </button>
                        ))}
                    </div>
                </div>

                <div className="intel-booking-grid">
                    <AnimatePresence mode='popLayout'>
                        {loading ? (
                            <div className="intel-skeleton-list">
                                {[1, 2].map(i => <div key={i} className="intel-manifest-skeleton"></div>)}
                            </div>
                        ) : filteredBookings.length > 0 ? (
                            filteredBookings.map((booking, index) => (
                                <BookingCard 
                                    key={booking.id}
                                    booking={booking}
                                    index={index}
                                    activeTab={activeTab}
                                    handlePayment={handlePayment}
                                    handleCancel={handleCancel}
                                    handleViewReceipt={handleViewReceipt}
                                />
                            ))
                        ) : (
                            <motion.div
                                className="intel-empty-state"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                            >
                                <div className="empty-icon-circle">
                                    <Search size={48} />
                                </div>
                                <h3>No {activeTab.toLowerCase()} bookings found</h3>
                                <p>Ready to start your journey? Explore verified properties now.</p>
                                <Link to="/" className="intel-empty-btn">
                                    Explore Verified Stays <ArrowRight size={18} />
                                </Link>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>

            {/* Receipt Modal */}
            <AnimatePresence>
                {viewingReceipt && selectedPayment && (
                    <motion.div
                        className="intel-modal-overlay"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setViewingReceipt(false)}
                    >
                        <motion.div
                            className="intel-receipt-card"
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            onClick={e => e.stopPropagation()}
                        >
                            <div className="receipt-header">
                                <div className="receipt-icon">
                                    <Receipt size={24} />
                                </div>
                                <h2>Transaction Complete</h2>
                                <button className="close-btn" onClick={() => setViewingReceipt(false)}><X size={20} /></button>
                            </div>

                            <div className="receipt-content">
                                <div className="receipt-amount-block">
                                    <span>Total Amount</span>
                                    <h1>₹{selectedPayment.amount?.toLocaleString()}</h1>
                                    <div className="status-pill success">Verified</div>
                                </div>

                                <div className="receipt-details">
                                    <div className="detail-row">
                                        <span>Transaction ID</span>
                                        <code className="mono">{selectedPayment.paymentId || selectedPayment.razorpayPaymentId || selectedPayment.id}</code>
                                    </div>
                                    <div className="detail-row">
                                        <span>Property Protocol</span>
                                        <span>{selectedPayment.property || selectedPayment.propertyName}</span>
                                    </div>
                                    <div className="detail-row">
                                        <span>Timestamp</span>
                                        <span>{new Date(selectedPayment.createdAt).toLocaleString()}</span>
                                    </div>
                                    <div className="detail-row">
                                        <span>Beneficiary</span>
                                        <span>StayZen Corp.</span>
                                    </div>
                                    <div className="detail-row">
                                        <span>Payment Method</span>
                                        <span>Online</span>
                                    </div>
                                </div>

                                <button className="intel-btn-primary full-width" onClick={() => window.print()}>
                                    Print Manifest
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default Bookings;
