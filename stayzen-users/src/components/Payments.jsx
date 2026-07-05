import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    CreditCard,
    Search,
    Download,
    CheckCircle2,
    Clock,
    Receipt,
    X,
    ArrowUpRight,
    ChevronDown,
    Home
} from 'lucide-react';
import { auth } from '../firebase';
import { subscribeToUserPayments, subscribeToUserBookings, subscribeToUserRenterDetails, updateUserPayment, updateRenterPaidAmount, getBankDetails } from '../services/dataService';
import './Payments.css';

const Payments = () => {
    const [payments, setPayments] = useState([]);
    const [bookings, setBookings] = useState([]);
    const [renterDetails, setRenterDetails] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isPaying, setIsPaying] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [activeTab, setActiveTab] = useState('All');
    const [propertyFilter, setPropertyFilter] = useState('All');
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [selectedPayment, setSelectedPayment] = useState(null);

    useEffect(() => {
        if (!auth.currentUser) return;

        const unsubscribePayments = subscribeToUserPayments(auth.currentUser.uid, (data) => {
            setPayments(data);
            setLoading(false);
        });

        const unsubscribeBookings = subscribeToUserBookings(auth.currentUser.uid, (data) => {
            setBookings(data);
        });

        const unsubscribeRenter = subscribeToUserRenterDetails(auth.currentUser.uid, (data) => {
            setRenterDetails(data);
        });

        return () => {
            unsubscribePayments();
            unsubscribeBookings();
            unsubscribeRenter();
        };
    }, [auth.currentUser?.uid]); // Only sync when the user profile changes

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (isDropdownOpen && !event.target.closest('.property-select-wrap')) {
                setIsDropdownOpen(false);
            }
        };
        if (isDropdownOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isDropdownOpen]);

    const parseAmount = (val) => {
        if (!val) return 0;
        const isNegative = String(val).startsWith('-');
        const cleaned = String(val).replace(/[^0-9.]/g, '');
        const num = parseFloat(cleaned);
        if (isNaN(num)) return 0;
        return isNegative ? -num : num;
    };

    const getMonthlyRent = () => {
        if (renterDetails && parseAmount(renterDetails.rentAmount) > 0) {
            return parseAmount(renterDetails.rentAmount);
        }
        const rentPayment = payments.find(p => p.type === 'Rent');
        if (rentPayment && parseAmount(rentPayment.amount) > 0) {
            return parseAmount(rentPayment.amount);
        }
        return 0;
    };

    const stats = {
        monthlyRent: propertyFilter === 'All'
            ? getMonthlyRent()
            : parseAmount(bookings.find(b => b.propertyName === propertyFilter)?.rent || 0),
        activeStays: bookings
            .filter(b => (b.status === 'Booked' || b.status === 'Confirmed') && (propertyFilter === 'All' || b.propertyName === propertyFilter))
            .length,
        pendingAmount: payments
            .filter(p => p.status === 'Pending' && (propertyFilter === 'All' || p.propertyName === propertyFilter))
            .reduce((acc, curr) => acc + parseAmount(curr.amount), 0)
    };

    const handleDownloadCSV = () => {
        const headers = ["ID", "Property", "Amount", "Status", "Date"];
        const rows = payments.map(p => [p.id, p.propertyName || 'Stay', p.amount, p.status || 'Success', new Date(p.createdAt || p.date).toLocaleDateString()]);
        const csvContent = "data:text/csv;charset=utf-8," + headers.join(",") + "\n" + rows.map(e => e.join(",")).join("\n");
        const link = document.createElement("a");
        link.href = encodeURI(csvContent);
        link.download = `transactions.csv`;
        link.click();
    };

    const filteredPayments = payments.filter(p => {
        const matchesSearch = (p.propertyName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            p.id.toLowerCase().includes(searchTerm.toLowerCase());
        const isCompleted = p.status === 'Completed' || p.status === 'Success' || !p.status;
        const matchesTab = activeTab === 'All' ||
            (activeTab === 'Completed' && isCompleted) ||
            (p.status === activeTab);
        const matchesProperty = propertyFilter === 'All' || p.propertyName === propertyFilter;

        return matchesSearch && matchesTab && matchesProperty;
    });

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

    const handlePayRent = async (payment) => {
        const amount = parseAmount(payment.amount);

        if (amount <= 0) {
            alert("Error: Total amount is ₹0. Please contact the manager to set your rent.");
            return;
        }

        setIsPaying(payment.id);
        const res = await loadRazorpay();

        let transfers = [];
        try {
            const ownerId = payment.ownerId || null;
            if (ownerId) {
                const ownerBank = await getBankDetails(ownerId);
                if (ownerBank && ownerBank.razorpayAccountId) {
                    // 💰 DYNAMIC COMMISSION: Per-property/payment basis
                    const commissionPercent = Number(payment.commissionPercentage || 10);
                    const vendorShare = (100 - commissionPercent) / 100;

                    transfers = [{
                        account: ownerBank.razorpayAccountId,
                        amount: Math.round(amount * 100 * vendorShare), // Dynamic split
                        currency: "INR"
                    }];
                }
            }
        } catch (e) {
            console.warn("Could not fetch split details:", e);
        }

        if (!res) {
            alert('Payment security module failed to load. Please refresh the page.');
            setIsPaying(null);
            return;
        }

        try {
            const options = {
                key: import.meta.env.VITE_RAZORPAY_KEY_ID,
                amount: Math.round(amount * 100),
                currency: "INR",
                transfers: transfers.length > 0 ? transfers : undefined,
                name: "StayZen",
                description: `Rent Payment - ${payment.propertyName || 'Stay'}`,
                handler: async function (response) {
                    try {
                        const VERIFY_URL = import.meta.env.VITE_VERIFY_PAYMENT_URL || (import.meta.env.VITE_API_BASE_URL ? import.meta.env.VITE_API_BASE_URL.replace('createRazorpayOrder', 'verifyRazorpayPayment') : "https://asia-south1-stayzen-dcc00.cloudfunctions.net/verifyRazorpayPayment");
                        
                        const verifyRes = await fetch(VERIFY_URL, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                                razorpay_order_id: response.razorpay_order_id,
                                razorpay_payment_id: response.razorpay_payment_id,
                                razorpay_signature: response.razorpay_signature,
                                mode: "payment",
                                paymentId: payment.id,
                                updateData: {
                                    paymentMethod: 'Razorpay',
                                    renterId: payment.renterId || auth.currentUser.uid
                                }
                            })
                        });

                        const verifyData = await verifyRes.json();

                        if (verifyData.verified) {
                            // Sync renter's paid amount happens on backend naturally if preferred, 
                            // but for immediate UI sync we rely on the subscription to payment records.
                            alert("Payment Successful! Your digital receipt is now generated.");
                        } else {
                            throw new Error(verifyData.error || "Verification failed");
                        }
                    } catch (error) {
                        console.error("Payment Verification Error:", error);
                        alert("Real-time sync failed. Please keep your Payment ID: " + response.razorpay_payment_id);
                    } finally {
                        setIsPaying(null);
                    }
                },
                prefill: {
                    name: auth.currentUser?.displayName || "",
                    email: auth.currentUser?.email || "",
                },
                theme: { color: "#45A194" },
                modal: {
                    ondismiss: function () {
                        setIsPaying(null);
                    }
                }
            };

            const rzp = new window.Razorpay(options);
            rzp.on('payment.failed', function (response) {
                console.error("Razorpay Payment Failed Detail:", response.error);
                alert("Payment Failed: " + response.error.description);
            });
            rzp.open();
        } catch (error) {
            console.error("Razorpay Startup Error:", error);
            alert("Initialization failed. Please check if your browser blocks popups.");
            setIsPaying(null);
        }
    };

    return (
        <motion.div className="payments-container" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <div className="payments-header">
                <div className="header-content">
                    <h1>Transaction History</h1>
                    <p>Manage and track all your stay-related payments</p>
                </div>
                <div className="header-actions">
                    <div className="property-select-wrap">
                        <button
                            className={`custom-select-trigger ${isDropdownOpen ? 'active' : ''}`}
                            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                        >
                            <div className="trigger-content">
                                <Home size={16} className="trigger-icon" />
                                <span>{propertyFilter === 'All' ? 'All Properties' : propertyFilter}</span>
                            </div>
                            <ChevronDown size={14} className={`chevron ${isDropdownOpen ? 'up' : ''}`} />
                        </button>

                        <AnimatePresence>
                            {isDropdownOpen && (
                                <motion.div
                                    className="custom-options-panel"
                                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                                    transition={{ duration: 0.2, ease: "easeOut" }}
                                >
                                    <div
                                        className={`option-item ${propertyFilter === 'All' ? 'selected' : ''}`}
                                        onClick={() => { setPropertyFilter('All'); setIsDropdownOpen(false); }}
                                    >
                                        <div className="option-dot"></div>
                                        <span>All Properties</span>
                                    </div>
                                    {[...new Set(bookings
                                        .filter(b => b.status === 'Booked' || b.status === 'Confirmed')
                                        .map(b => b.propertyName))]
                                        .map(name => (
                                            <div
                                                key={name}
                                                className={`option-item ${propertyFilter === name ? 'selected' : ''}`}
                                                onClick={() => { setPropertyFilter(name); setIsDropdownOpen(false); }}
                                            >
                                                <div className="option-dot"></div>
                                                <span>{name}</span>
                                            </div>
                                        ))
                                    }
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                    <button className="download-report" onClick={handleDownloadCSV}>
                        <Download size={18} />
                        <span>Download CSV</span>
                    </button>
                </div>
            </div>

            <div className="stats-grid">
                <div className="stat-card">
                    <div className="stat-icon-wrap rent"><ArrowUpRight size={24} /></div>
                    <div className="stat-info">
                        <span className="stat-label">MONTHLY RENT</span>
                        <h2 className="stat-value">₹{stats.monthlyRent.toLocaleString()}</h2>
                        <span className="stat-trend primary">Current Plan</span>
                    </div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon-wrap month"><Clock size={24} /></div>
                    <div className="stat-info">
                        <span className="stat-label">PENDING PAYMENT</span>
                        <h2 className="stat-value">₹{stats.pendingAmount.toLocaleString()}</h2>
                        <span className="stat-trend orange">{stats.pendingAmount > 0 ? 'Dues remaining' : 'No dues'}</span>
                    </div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon-wrap stays"><Receipt size={24} /></div>
                    <div className="stat-info">
                        <span className="stat-label">ACTIVE STAYS</span>
                        <h2 className="stat-value">{stats.activeStays.toString().padStart(2, '0')}</h2>
                        <span className="stat-trend blue">Current Month</span>
                    </div>
                </div>
            </div>

            <div className="payments-content-card">
                <div className="content-filters">
                    <div className="transactions-badge">
                        <CheckCircle2 size={16} />
                        TRANSACTIONS
                    </div>
                    <div className="tabs">
                        {['All', 'Completed', 'Pending', 'Failed'].map(tab => (
                            <button key={tab} className={`tab-btn ${activeTab === tab ? 'active' : ''}`} onClick={() => setActiveTab(tab)}>
                                {tab}
                            </button>
                        ))}
                    </div>
                    <div className="search-box">
                        <Search size={18} />
                        <input type="text" placeholder="Search by ID or property..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                    </div>
                </div>

                <div className="transactions-table-wrap">
                    <table className="transactions-table">
                        <thead>
                            <tr>
                                <th>TRANSACTION DETAILS</th>
                                <th>PROPERTY</th>
                                <th>DATE</th>
                                <th>AMOUNT</th>
                                <th>STATUS</th>
                                <th>ACTION</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td colSpan="6" style={{ textAlign: 'center', padding: '100px' }}>Loading transactions...</td></tr>
                            ) : filteredPayments.length > 0 ? (
                                filteredPayments.map((p) => (
                                    <tr key={p.id}>
                                        <td data-label="Details">
                                            <div className="tx-id-cell">
                                                <div className="tx-icon"><CreditCard size={18} /></div>
                                                <div className="tx-info-stack">
                                                    <p className="tx-id">#{p.razorpayPaymentId?.slice(-8).toUpperCase() || p.id.slice(-8).toUpperCase()}</p>
                                                    <p className="tx-method">{p.paymentMethod === 'Razorpay' ? 'Online' : (p.paymentMethod || 'Online')}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td data-label="Property"><p className="tx-property">{p.propertyName || 'StayZen Property'}</p></td>
                                        <td data-label="Date"><p className="tx-date">{new Date(p.createdAt || p.date).toLocaleDateString('en-GB')}</p></td>
                                        <td data-label="Amount"><p className="tx-amount">₹{parseAmount(p.amount).toLocaleString()}</p></td>
                                        <td data-label="Status">
                                            <div className={`status-cell-badge ${p.status?.toLowerCase() || 'success'}`}>
                                                {p.status || 'COMPLETED'}
                                            </div>
                                        </td>
                                        <td data-label="Action">
                                            {p.status === 'Pending' ? (
                                                <button className={`pay-btn ${isPaying === p.id ? 'processing' : ''}`} onClick={() => handlePayRent(p)}>
                                                    {isPaying === p.id ? '...' : 'Pay Now'}
                                                </button>
                                            ) : (
                                                <button className="details-btn" onClick={() => setSelectedPayment(p)}>Details</button>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="6">
                                        <div className="empty-state">
                                            <Receipt size={48} />
                                            <h3>No transactions found</h3>
                                            <p>It looks like you haven't made any payments yet.</p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <AnimatePresence>
                {selectedPayment && (
                    <motion.div 
                        className="receipt-overlay" 
                        initial={{ opacity: 0 }} 
                        animate={{ opacity: 1 }} 
                        exit={{ opacity: 0 }} 
                        onClick={() => setSelectedPayment(null)}
                    >
                        <motion.div 
                            className="receipt-modal"
                            initial={{ scale: 0.9, opacity: 0, y: 20 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            exit={{ scale: 0.9, opacity: 0, y: 20 }}
                            onClick={e => e.stopPropagation()}
                        >
                            <div className="receipt-top-banner">
                                <div className="receipt-brand">
                                    <Receipt size={24} />
                                    <span>StayZen Transaction</span>
                                </div>
                                <button className="modal-close-btn" onClick={() => setSelectedPayment(null)}><X size={20} /></button>
                            </div>

                            <div className="receipt-body">
                                <div className="amount-section">
                                    <p className="label">Amount Paid</p>
                                    <h1 className="amount">₹{parseAmount(selectedPayment.amount).toLocaleString()}</h1>
                                    <div className="status-badge-inline success">Success</div>
                                </div>

                                <div className="info-grid">
                                    <div className="info-item">
                                        <span className="info-label">Property</span>
                                        <span className="info-value">{selectedPayment.propertyName || 'StayZen Property'}</span>
                                    </div>
                                    <div className="info-item">
                                        <span className="info-label">Transaction ID</span>
                                        <span className="info-value mono">{selectedPayment.razorpayPaymentId || selectedPayment.id}</span>
                                    </div>
                                    <div className="info-item">
                                        <span className="info-label">Date & Time</span>
                                        <span className="info-value">{new Date(selectedPayment.createdAt || selectedPayment.date).toLocaleString()}</span>
                                    </div>
                                    <div className="info-item">
                                        <span className="info-label">Payment Method</span>
                                        <span className="info-value">{selectedPayment.paymentMethod === 'Razorpay' ? 'Online' : (selectedPayment.paymentMethod || 'Online')}</span>
                                    </div>
                                </div>

                                <div className="receipt-footer-actions">
                                    <button className="print-receipt-btn" onClick={() => window.print()}>
                                        <Download size={18} /> Download PDF Receipt
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
};

export default Payments;
