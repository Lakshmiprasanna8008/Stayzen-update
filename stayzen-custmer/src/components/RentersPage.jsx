import React from 'react';
import {
    IoSearchOutline, IoAddOutline, IoEllipsisHorizontalOutline,
    IoMailOutline, IoCallOutline, IoTrashOutline,
    IoCreateOutline, IoCloseOutline, IoWalletOutline, IoReceiptOutline, IoCardOutline
} from 'react-icons/io5';
import './renters.css';
import { db } from '../firebase';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { subscribeToRenters, addRenter, updateRenterPayment, processRenterPayment, addPayment, deleteRenter, subscribeToProperties, markRentAsPaid } from '../services/dataService';

export default function RentersPage({ userId }) {
    const [renters, setRenters] = React.useState([]);
    const [properties, setProperties] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [paymentHistory, setPaymentHistory] = React.useState([]);
    const [showHistoryModal, setShowHistoryModal] = React.useState(false);
    const [selectedRenterForHistory, setSelectedRenterForHistory] = React.useState(null);

    const [showDeleteModal, setShowDeleteModal] = React.useState(false);
    const [renterToDelete, setRenterToDelete] = React.useState(null);

    const handleDeleteRenter = (renter) => {
        setRenterToDelete(renter);
        setShowDeleteModal(true);
    };

    const confirmDeleteRenter = async () => {
        if (!renterToDelete) return;
        try {
            await deleteRenter(renterToDelete.id);
            setShowDeleteModal(false);
            setRenterToDelete(null);
        } catch (error) {
            console.error("Error deleting renter:", error);
        }
    };

    const openHistoryModal = async (renter) => {
        setSelectedRenterForHistory(renter);
        setShowHistoryModal(true);

        console.log('🔍 Fetching payment history for:', {
            property: renter.property,
            userId: renter.userId,
            renterData: renter
        });

        // Fetch payment history for this renter
        try {
            const paymentsQuery = query(
                collection(db, 'payments'),
                where('propertyName', '==', renter.property || renter.propertyName)
            );
            const snapshot = await getDocs(paymentsQuery);

            console.log('📊 Total payments found:', snapshot.docs.length);
            snapshot.docs.forEach(doc => {
                console.log('💰 Payment:', doc.data());
            });

            // Filter by userId if available, otherwise show all for this property
            let history = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            if (renter.userId) {
                history = history.filter(payment => payment.userId === renter.userId);
                console.log('✅ Filtered by userId:', history.length);
            }

            // Sort by createdAt in JavaScript (descending - newest first)
            history.sort((a, b) => {
                const dateA = new Date(a.createdAt || 0);
                const dateB = new Date(b.createdAt || 0);
                return dateB - dateA;
            });

            setPaymentHistory(history);
        } catch (error) {
            console.error("❌ Error fetching payment history:", error);
            setPaymentHistory([]);
        }
    };

    const handleDeleteTransaction = async (payment) => {
        if (!window.confirm(`Delete this transaction of ₹${payment.amount.toLocaleString()}?`)) return;
        
        try {
            // 1. Delete the payment document
            await deletePayment(payment.id);
            
            // 2. Update renter's paidAmount (Total paid - deleted amount)
            const currentRenter = renters.find(r => r.id === (payment.renterId || selectedRenterForHistory?.id));
            if (currentRenter) {
                const newPaidTotal = Math.max(0, Number(currentRenter.paidAmount || 0) - Number(payment.amount));
                
                // Update in database using existing service
                await updateRenterPayment(currentRenter.id, newPaidTotal, currentRenter.paymentType, currentRenter.rentAmount);
            }

            // 3. Refresh the history list locally
            setPaymentHistory(prev => prev.filter(p => p.id !== payment.id));
        } catch (error) {
            console.error("Error deleting transaction:", error);
            alert("Failed to delete transaction.");
        }
    };

    const handleEditTransaction = async (payment) => {
        const newAmountStr = window.prompt(`Edit amount for this transaction:`, payment.amount);
        if (newAmountStr === null) return;
        
        const newAmount = Number(newAmountStr);
        if (isNaN(newAmount)) {
            alert("Please enter a valid number");
            return;
        }

        try {
            const difference = newAmount - Number(payment.amount);
            
            // 1. Update the payment document
            await updatePayment(payment.id, { 
                amount: newAmount,
                description: `Updated from ₹${payment.amount} to ₹${newAmount}`
            });
            
            // 2. Adjust renter's current paidAmount by the difference
            const currentRenter = renters.find(r => r.id === (payment.renterId || selectedRenterForHistory?.id));
            if (currentRenter) {
                const newPaidTotal = Number(currentRenter.paidAmount || 0) + difference;
                await updateRenterPayment(currentRenter.id, newPaidTotal, currentRenter.paymentType, currentRenter.rentAmount);
            }

            // 3. Refresh the history list locally
            setPaymentHistory(prev => prev.map(p => p.id === payment.id ? { ...p, amount: newAmount } : p));
        } catch (error) {
            console.error("Error editing transaction:", error);
            alert("Failed to update transaction.");
        }
    };

    // Add Renter Modal State
    const [isAddModalOpen, setIsAddModalOpen] = React.useState(false);
    const [newRenter, setNewRenter] = React.useState({
        name: '',
        phone: '',
        email: '',
        property: '',
        unit: '',
        rentAmount: '',
        paidAmount: 0,
        paymentType: 'Online',
        bankAccount: '',
        ifscCode: '',
        bankName: ''
    });

    const handleAddRenter = async () => {
        if (!newRenter.name || !newRenter.property || !newRenter.rentAmount) {
            alert("Please fill in all required fields (Name, Property, Rent)");
            return;
        }

        try {
            await addRenter({
                ...newRenter,
                ownerId: userId,
                rentAmount: Number(newRenter.rentAmount),
                paidAmount: Number(newRenter.paidAmount) || 0
            });
            setIsAddModalOpen(false);
            setNewRenter({
                name: '',
                phone: '',
                email: '',
                property: '',
                unit: '',
                rentAmount: '',
                paidAmount: 0,
                paymentType: 'Online',
                bankAccount: '',
                ifscCode: '',
                bankName: ''
            });
        } catch (error) {
            console.error("Error adding renter:", error);
        }
    };

    // Payment Modal State
    const [selectedRenter, setSelectedRenter] = React.useState(null);
    const [isPaymentModalOpen, setIsPaymentModalOpen] = React.useState(false);
    const [amountToPay, setAmountToPay] = React.useState('');
    const [rentAmount, setRentAmount] = React.useState(''); // New State for Rent
    const [paymentType, setPaymentType] = React.useState('Online');
    const [isSubmitting, setIsSubmitting] = React.useState(false);
    const [addPaymentAmount, setAddPaymentAmount] = React.useState(''); // New: Amount to add
    const [isCorrectionMode, setIsCorrectionMode] = React.useState(false);
    const [correctedTotalPaid, setCorrectedTotalPaid] = React.useState('');

    const openPaymentModal = (renter) => {
        setSelectedRenter(renter);
        // Pre-fill with current paid amount and rent amount
        setAmountToPay(renter.paidAmount);
        setRentAmount(renter.rentAmount || 0);
        setPaymentType(renter.paymentType || 'Online');
        setAddPaymentAmount(''); // Reset add amount
        setIsCorrectionMode(false);
        setCorrectedTotalPaid(renter.paidAmount);
        setIsPaymentModalOpen(true);
    };

    const handleUpdatePayment = async () => {
        if (!selectedRenter || isSubmitting) return;
        setIsSubmitting(true);
        try {
            // Calculate new total paid
            const newPaidAmount = isCorrectionMode 
                ? Number(correctedTotalPaid) 
                : Number(amountToPay) + Number(addPaymentAmount || 0);
            
            await processRenterPayment(
                selectedRenter,
                newPaidAmount,
                Number(rentAmount),
                paymentType,
                userId
            );
            setIsPaymentModalOpen(false);
        } catch (error) {
            console.error("Error updating payment:", error);
            alert("Failed to process payment update. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const [searchTerm, setSearchTerm] = React.useState('');
    const [filterType, setFilterType] = React.useState('All'); // 'All', 'Paid', 'Due'

    const filteredRenters = renters.filter(renter => {
        const q = searchTerm.toLowerCase();
        const matchesSearch = (
            renter.name?.toLowerCase().includes(q) ||
            renter.property?.toLowerCase().includes(q) ||
            renter.unit?.toLowerCase().includes(q) ||
            renter.email?.toLowerCase().includes(q)
        );

        if (filterType === 'Paid') {
            return matchesSearch && (Number(renter.paidAmount) >= Number(renter.rentAmount) && Number(renter.rentAmount) > 0);
        }
        if (filterType === 'Due') {
            return matchesSearch && (Number(renter.paidAmount) < Number(renter.rentAmount));
        }

        return matchesSearch;
    });

    React.useEffect(() => {
        if (!userId) return;
        const unsubscribeRenters = subscribeToRenters(userId, (data) => {
            setRenters(data);
            setLoading(false);
        });

        const unsubscribeProperties = subscribeToProperties(userId, (data) => {
            setProperties(data.filter(p => p.status === 'Approved'));
        });

        return () => {
            unsubscribeRenters();
            unsubscribeProperties();
        };
    }, [userId]);

    const formatCurrency = (amount) => `₹${(amount || 0).toLocaleString('en-IN')}`;

    return (
        <div className="rn-container">
            {/* Sticky Header Section */}
            <div className="rn-sticky-top">
                <div className="rn-header">
                    <div className="rn-header-title">
                        <h2>Renters</h2>
                        <p>Manage and track all your active tenants</p>
                    </div>
                    <button className="rn-primary-btn mobile-hide" onClick={() => setIsAddModalOpen(true)}>
                        <IoAddOutline size={20} />
                        Add Renter
                    </button>
                    <button className="mobile-primary-btn mobile-show" onClick={() => setIsAddModalOpen(true)}>
                        <IoAddOutline size={18} />
                        Add
                    </button>
                </div>

                {/* Stats Summary */}
                <div className="rn-stats-grid">
                    <div className="rn-stat-card">
                        <div className="rn-stat-icon" style={{ background: 'rgba(26, 167, 156, 0.1)', color: '#1aa79c' }}>
                            <IoAddOutline />
                        </div>
                        <div className="rn-stat-info">
                            <span>Total Renters</span>
                            <h3>{renters.length}</h3>
                        </div>
                    </div>
                    <div className="rn-stat-card">
                        <div className="rn-stat-icon" style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10b981' }}>
                            <IoWalletOutline />
                        </div>
                        <div className="rn-stat-info">
                            <span>Total Paid</span>
                            <h3>{formatCurrency(renters.reduce((acc, r) => acc + (Number(r.paidAmount) || 0), 0))}</h3>
                        </div>
                    </div>
                    <div className="rn-stat-card">
                        <div className="rn-stat-icon" style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444' }}>
                            <IoCloseOutline />
                        </div>
                        <div className="rn-stat-info">
                            <span>Ongoing Balance</span>
                            <h3>{formatCurrency(renters.reduce((acc, r) => acc + Math.max(0, (Number(r.rentAmount) || 0) - (Number(r.paidAmount) || 0)), 0))}</h3>
                        </div>
                    </div>
                </div>

                <div className="rn-actions-bar">
                    <div className="rn-search-wrapper">
                        <IoSearchOutline className="rn-search-icon" size={18} />
                        <input
                            type="text"
                            placeholder="Search by name, property, unit..."
                            className="rn-search-input"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>

                    <div className="rn-filter-group">
                        <button
                            className={`rn-filter-btn ${filterType === 'All' ? 'active' : ''}`}
                            onClick={() => setFilterType('All')}
                        >
                            All Stays
                        </button>
                        <button
                            className={`rn-filter-btn ${filterType === 'Paid' ? 'active-paid' : ''}`}
                            onClick={() => setFilterType('Paid')}
                        >
                            Fully Paid
                        </button>
                        <button
                            className={`rn-filter-btn ${filterType === 'Due' ? 'active-due' : ''}`}
                            onClick={() => setFilterType('Due')}
                        >
                            Pending Due
                        </button>
                    </div>
                </div>
            </div>

            <div className="rn-table-container">
                <div className="rn-table-wrapper">
                    <table className="rn-table">
                        <thead>
                            <tr>
                                <th>Renter</th>
                                <th>Property & Room</th>
                                <th>Rent Amount</th>
                                <th>Paid</th>
                                <th>Balance</th>
                                <th>Status</th>
                                <th style={{ textAlign: 'right', paddingRight: '2rem' }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredRenters.length > 0 ? (
                                filteredRenters.map((renter) => (
                                    <tr key={renter.id}>
                                        <td data-label="Renter">
                                            <div className="rn-renter-profile">
                                                <div className="rn-avatar">
                                                    {renter.name ? renter.name.split(' ').map(n => n[0]).join('').toUpperCase() : '?'}
                                                </div>
                                                <div>
                                                    <span className="rn-renter-name">{renter.name}</span>
                                                    <span className="rn-renter-email">{renter.email || 'No email provided'}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td data-label="Property & Room">
                                            <div className="rn-property-info">
                                                <div style={{ fontWeight: '700', color: '#334155' }} className="rn-property-name">{renter.property}</div>
                                                <span className="rn-unit-box">{renter.unit || 'Not assigned'}</span>
                                            </div>
                                        </td>
                                        <td data-label="Rent">
                                            <span style={{ fontWeight: '600', color: '#475569' }}>{formatCurrency(renter.rentAmount)}</span>
                                        </td>
                                        <td data-label="Paid">
                                            <span style={{ fontWeight: '700', color: '#10b981' }}>{formatCurrency(renter.paidAmount)}</span>
                                        </td>
                                        <td data-label="Balance">
                                            <span style={{
                                                fontWeight: '800',
                                                color: (renter.rentAmount - renter.paidAmount) > 0 ? '#ef4444' : '#10b981'
                                            }}>
                                                {formatCurrency(renter.rentAmount - renter.paidAmount)}
                                            </span>
                                        </td>
                                        <td data-label="Status">
                                            <span className={`rn-status-badge ${(renter.paidAmount >= renter.rentAmount && renter.rentAmount > 0) ? 'paid' : 'pending'
                                                }`}>
                                                {(renter.paidAmount >= renter.rentAmount && renter.rentAmount > 0) ? 'Fully Paid' : 'Pending'}
                                            </span>
                                        </td>
                                        <td data-label="Actions">
                                            <div className="rn-action-btns" style={{ paddingRight: '0.5rem' }}>
                                                <button className="rn-icon-btn" title="Payment History" onClick={() => openHistoryModal(renter)}><IoReceiptOutline size={18} /></button>
                                                <button className="rn-icon-btn" title="Update Payment" onClick={() => openPaymentModal(renter)}><IoWalletOutline size={18} /></button>
                                                <button className="rn-icon-btn delete" title="Remove Renter" onClick={() => handleDeleteRenter(renter)}><IoTrashOutline size={18} /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="7" className="rn-empty-state">
                                        No active renters found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>


            {/* Add Renter Modal */}
            {isAddModalOpen && (
                <div className="rn-modal-overlay">
                    <div className="rn-modal-content">
                        <div className="rn-modal-header">
                            <h3>Add New Renter</h3>
                            <button className="rn-close-btn" onClick={() => setIsAddModalOpen(false)}>
                                <IoCloseOutline size={24} />
                            </button>
                        </div>

                        <div className="rn-modal-inner">
                            <div className="rn-form-grid">
                                <div className="rn-form-group">
                                    <label>FULL NAME *</label>
                                    <input
                                        type="text"
                                        className="rn-form-input"
                                        value={newRenter.name}
                                        onChange={(e) => setNewRenter({ ...newRenter, name: e.target.value })}
                                        placeholder="John Doe"
                                    />
                                </div>

                                <div className="rn-form-group">
                                    <label>PHONE NUMBER</label>
                                    <input
                                        type="tel"
                                        className="rn-form-input"
                                        value={newRenter.phone}
                                        onChange={(e) => setNewRenter({ ...newRenter, phone: e.target.value })}
                                        placeholder="+91 9876543210"
                                    />
                                </div>

                                <div className="rn-form-group">
                                    <label>EMAIL ADDRESS</label>
                                    <input
                                        type="email"
                                        className="rn-form-input"
                                        value={newRenter.email}
                                        onChange={(e) => setNewRenter({ ...newRenter, email: e.target.value })}
                                        placeholder="john@example.com"
                                    />
                                </div>

                                <div className="rn-form-group">
                                    <label>PROPERTY *</label>
                                    <select
                                        className="rn-form-select"
                                        value={newRenter.property}
                                        onChange={(e) => setNewRenter({ ...newRenter, property: e.target.value })}
                                    >
                                        <option value="">Select Property</option>
                                        {properties.map(p => (
                                            <option key={p.id} value={p.name}>{p.name}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="rn-form-group">
                                    <label>ROOM NUMBER</label>
                                    <input
                                        type="text"
                                        className="rn-form-input"
                                        value={newRenter.unit}
                                        onChange={(e) => setNewRenter({ ...newRenter, unit: e.target.value })}
                                        placeholder="Room 101"
                                    />
                                </div>

                                <div className="rn-form-group">
                                    <label>RENT AMOUNT (₹) *</label>
                                    <input
                                        type="number"
                                        className="rn-form-input"
                                        value={newRenter.rentAmount}
                                        onChange={(e) => setNewRenter({ ...newRenter, rentAmount: e.target.value })}
                                        placeholder="5000"
                                    />
                                </div>
                                
                                <div className="rn-form-group" style={{ gridColumn: 'span 2' }}>
                                    <label style={{ color: '#1aa79c', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <IoCardOutline /> TENANT BANK DETAILS (FOR REFUNDS)
                                    </label>
                                </div>

                                <div className="rn-form-group">
                                    <label>BANK ACCOUNT NUMBER</label>
                                    <input
                                        type="text"
                                        className="rn-form-input"
                                        value={newRenter.bankAccount}
                                        onChange={(e) => setNewRenter({ ...newRenter, bankAccount: e.target.value })}
                                        placeholder="Account Number"
                                    />
                                </div>

                                <div className="rn-form-group">
                                    <label>IFSC CODE</label>
                                    <input
                                        type="text"
                                        className="rn-form-input"
                                        value={newRenter.ifscCode}
                                        onChange={(e) => setNewRenter({ ...newRenter, ifscCode: e.target.value.toUpperCase() })}
                                        placeholder="e.g. SBIN0001234"
                                    />
                                </div>

                                <div className="rn-form-group" style={{ gridColumn: 'span 2' }}>
                                    <label>BANK NAME</label>
                                    <input
                                        type="text"
                                        className="rn-form-input"
                                        value={newRenter.bankName}
                                        onChange={(e) => setNewRenter({ ...newRenter, bankName: e.target.value })}
                                        placeholder="e.g. HDFC Bank"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="rn-modal-footer">
                            <button className="rn-secondary-btn" onClick={() => setIsAddModalOpen(false)}>
                                Cancel
                            </button>
                            <button className="rn-save-btn" onClick={handleAddRenter}>
                                Register Renter
                            </button>
                        </div>
                    </div>
                </div>
            )}


            {/* Payment Modal */}
            {isPaymentModalOpen && (
                <div className="rn-modal-overlay">
                    <div className="rn-modal-content premium-modal">
                        <div className="rn-modal-header">
                            <div>
                                <h3>Manage Payments</h3>
                                <p style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>Recording transaction for {selectedRenter?.name}</p>
                            </div>
                            <button className="rn-close-btn" onClick={() => setIsPaymentModalOpen(false)}>
                                <IoCloseOutline size={24} />
                            </button>
                        </div>

                        <div className="rn-modal-inner">
                            <div className="payment-summary-grid">
                                <div className="summary-card">
                                    <span className="summary-label">Total Rent</span>
                                    <strong className="summary-value">₹{Number(rentAmount).toLocaleString()}</strong>
                                </div>
                                <div className="summary-card">
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                                        <span className="summary-label">Already Paid</span>
                                        <button 
                                            onClick={() => setIsCorrectionMode(!isCorrectionMode)}
                                            style={{ background: 'none', border: 'none', color: '#1aa79c', fontSize: '10px', fontWeight: '800', cursor: 'pointer', textDecoration: 'underline' }}
                                        >
                                            {isCorrectionMode ? 'Cancel Edit' : 'Edit Mistake?'}
                                        </button>
                                    </div>
                                    <strong className="summary-value paid">₹{Number(amountToPay).toLocaleString()}</strong>
                                </div>
                                <div className="summary-card">
                                    <span className="summary-label">+ Add Payment</span>
                                    <strong className="summary-value input-preview">₹{isCorrectionMode ? '0' : Number(addPaymentAmount || 0).toLocaleString()}</strong>
                                </div>
                                <div className="summary-card highlight-card">
                                    <span className="summary-label">New Total Paid</span>
                                    <strong className="summary-value updated">
                                        ₹{isCorrectionMode 
                                            ? Number(correctedTotalPaid || 0).toLocaleString() 
                                            : (Number(amountToPay) + Number(addPaymentAmount || 0)).toLocaleString()}
                                    </strong>
                                </div>
                            </div>

                            <div className="payment-balance-card">
                                <div className="balance-left">
                                    <span>Remaining Balance</span>
                                    <strong style={{ color: (Number(rentAmount) - (Number(amountToPay) + Number(addPaymentAmount || 0))) > 0 ? '#ef4444' : '#10b981', fontSize: '18px' }}>
                                        ₹{Math.max(0, Number(rentAmount) - (Number(amountToPay) + Number(addPaymentAmount || 0))).toLocaleString()}
                                    </strong>
                                </div>
                                <div className="balance-progress">
                                    <div className="progress-bar">
                                        <div
                                            className="progress-fill"
                                            style={{
                                                width: `${Math.min(100, ((Number(amountToPay) + Number(addPaymentAmount || 0)) / Number(rentAmount)) * 100)}%`
                                            }}
                                        ></div>
                                    </div>
                                    <span className="progress-text">
                                        {Number(rentAmount) > 0 ? Math.round(((Number(amountToPay) + Number(addPaymentAmount || 0)) / Number(rentAmount)) * 100) : 0}% Complete
                                    </span>
                                </div>
                            </div>

                            <div className="rn-form-grid">
                                {isCorrectionMode ? (
                                    <div className="rn-form-group" style={{ gridColumn: 'span 2' }}>
                                        <label style={{ color: '#ef4444' }}>MANUAL CORRECTION: SET TOTAL PAID (₹)</label>
                                        <input
                                            type="number"
                                            className="rn-form-input highlight"
                                            style={{ borderColor: '#ef4444' }}
                                            value={correctedTotalPaid}
                                            onChange={(e) => setCorrectedTotalPaid(e.target.value)}
                                            placeholder="Enter the correct total amount paid"
                                        />
                                        <p className="input-hint" style={{ color: '#ef4444' }}>Warning: This will override the current total paid amount to fix entry mistakes.</p>
                                    </div>
                                ) : (
                                    <div className="rn-form-group">
                                        <label>Add Payment Amount (₹)</label>
                                        <div className="input-with-icon">
                                            <input
                                                type="number"
                                                className="rn-form-input highlight"
                                                value={addPaymentAmount}
                                                onChange={(e) => setAddPaymentAmount(e.target.value)}
                                                placeholder="Enter amount to add (e.g., 5000)"
                                                min="0"
                                            />
                                        </div>
                                        <p className="input-hint">Enter the amount received now. It will be added to the already paid amount.</p>
                                    </div>
                                )}

                                <div className="rn-form-group">
                                    <label>Payment Method</label>
                                    <select
                                        className="rn-form-select"
                                        value={paymentType}
                                        onChange={(e) => setPaymentType(e.target.value)}
                                    >
                                        <option value="Online">Online / UPI</option>
                                        <option value="Cash">Cash Payment</option>
                                        <option value="Bank Transfer">Bank Transfer</option>
                                        <option value="Offline">Other Offline</option>
                                    </select>
                                </div>

                                <div className="rn-form-group">
                                    <label>Adjust Rent Amount (₹)</label>
                                    <div className="input-with-icon">
                                        <input
                                            type="number"
                                            className="rn-form-input"
                                            value={rentAmount || ''}
                                            onChange={(e) => setRentAmount(e.target.value)}
                                            placeholder="Monthly rent amount"
                                        />
                                    </div>
                                    <p className="input-hint">Update this only if rent amount has changed.</p>
                                </div>
                            </div>
                        </div>

                        <div className="rn-modal-footer">
                            <button className="rn-secondary-btn" onClick={() => setIsPaymentModalOpen(false)} disabled={isSubmitting}>
                                Cancel
                            </button>
                            <button
                                className={`rn-save-btn ${isSubmitting ? 'loading' : ''}`}
                                onClick={handleUpdatePayment}
                                disabled={isSubmitting || (!addPaymentAmount && !isCorrectionMode)}
                            >
                                {isSubmitting ? 'Processing...' : (
                                    isCorrectionMode 
                                    ? `Correct Total to ₹${Number(correctedTotalPaid || 0).toLocaleString()}` 
                                    : `Add ₹${Number(addPaymentAmount || 0).toLocaleString()} & Save`
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Payment History Modal */}
            {showHistoryModal && selectedRenterForHistory && (
                <div className="rn-modal-overlay">
                    <div className="rn-modal-content premium-modal" style={{ maxWidth: '700px' }}>
                        <div className="rn-modal-header">
                            <div>
                                <h3>Payment History</h3>
                                <p style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                                    {selectedRenterForHistory.name} - {selectedRenterForHistory.property}
                                </p>
                            </div>
                            <button className="rn-close-btn" onClick={() => setShowHistoryModal(false)}>
                                <IoCloseOutline size={24} />
                            </button>
                        </div>

                        <div style={{
                            background: '#f8fafc',
                            borderRadius: '14px',
                            border: '1px solid #e2e8f0',
                            overflow: 'hidden',
                            marginBottom: '20px'
                        }}>
                            {[
                                { label: 'Rent Amount', value: `₹${Number(selectedRenterForHistory.rentAmount).toLocaleString()}`, color: '#334155' },
                                { label: 'Advance Paid', value: `₹${Number(selectedRenterForHistory.deposit || 0).toLocaleString()}`, color: '#10b981' },
                                { label: 'Total Paid', value: `₹${Number(selectedRenterForHistory.paidAmount).toLocaleString()}`, color: '#10b981' },
                                {
                                    label: 'Balance',
                                    value: `₹${Math.max(0, Number(selectedRenterForHistory.rentAmount) - Number(selectedRenterForHistory.paidAmount)).toLocaleString()}`,
                                    color: (selectedRenterForHistory.rentAmount - selectedRenterForHistory.paidAmount) > 0 ? '#ef4444' : '#10b981'
                                }
                            ].map((row, i, arr) => (
                                <div key={row.label} style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    padding: '14px 20px',
                                    borderBottom: i < arr.length - 1 ? '1px solid #e2e8f0' : 'none',
                                    background: i === arr.length - 1 ? '#f1f5f9' : 'transparent'
                                }}>
                                    <span style={{ fontSize: '13px', color: '#64748b', fontWeight: '500' }}>{row.label}</span>
                                    <strong style={{ fontSize: '15px', color: row.color, fontWeight: '700' }}>{row.value}</strong>
                                </div>
                            ))}
                        </div>


                        <div style={{ marginBottom: '15px' }}>
                            <h4 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '10px' }}>Transaction History</h4>
                        </div>

                        <div className="payment-history-container" style={{ maxHeight: '400px', overflowY: 'auto', paddingRight: '8px' }}>
                            {paymentHistory.length > 0 ? (
                                <div className="history-list">
                                    {paymentHistory.map((payment) => (
                                        <div key={payment.id} className="history-item">
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                                                <div style={{
                                                    width: '42px',
                                                    height: '42px',
                                                    borderRadius: '12px',
                                                    background: payment.status === 'Completed' ? '#dcfce7' : '#fef3c7',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    color: payment.status === 'Completed' ? '#15803d' : '#92400e'
                                                }}>
                                                    <IoReceiptOutline size={20} />
                                                </div>
                                                <div>
                                                    <div className="history-date">
                                                        {new Date(payment.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                                    </div>
                                                    <div style={{ fontSize: '12px', color: '#64748b', fontWeight: '500' }}>
                                                        {payment.type || 'Standard Payment'} • {payment.paymentMethod || 'Online'}
                                                    </div>
                                                </div>
                                                <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                        <div className="history-amount">{formatCurrency(payment.amount)}</div>
                                                        <div className="history-quick-actions" style={{ display: 'flex', gap: '4px' }}>
                                                            <button 
                                                                className="rn-icon-btn edit-small" 
                                                                onClick={() => handleEditTransaction(payment)}
                                                                title="Edit amount"
                                                                style={{ color: '#1aa79c', padding: '4px', background: '#f0fdfa', borderRadius: '6px', border: 'none', display: 'flex' }}
                                                            >
                                                                <IoCreateOutline size={14} />
                                                            </button>
                                                            <button 
                                                                className="rn-icon-btn delete-small" 
                                                                onClick={() => handleDeleteTransaction(payment)}
                                                                title="Delete this transaction"
                                                                style={{ color: '#ef4444', padding: '4px', background: '#fef2f2', borderRadius: '6px', border: 'none', display: 'flex' }}
                                                            >
                                                                <IoTrashOutline size={14} />
                                                            </button>
                                                        </div>
                                                    </div>
                                                    <div style={{
                                                        fontSize: '10px',
                                                        fontWeight: '700',
                                                        textTransform: 'uppercase',
                                                        color: payment.status === 'Completed' ? '#10b981' : '#f59e0b'
                                                    }}>
                                                        {payment.status || 'Completed'}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="rn-empty-state" style={{ padding: '2rem' }}>
                                    <IoReceiptOutline size={48} style={{ opacity: 0.2, marginBottom: '1rem' }} />
                                    <p>No payment history records found.</p>
                                </div>
                            )}
                        </div>

                        <div className="rn-modal-footer">
                            <button className="rn-secondary-btn" onClick={() => setShowHistoryModal(false)}>
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {showDeleteModal && (
                <div className="rn-modal-overlay">
                    <div className="rn-modal-content delete-modal">
                        <div className="rn-modal-header delete-header">
                            <div className="delete-icon-outer">
                                <IoTrashOutline size={24} />
                            </div>
                            <h3>Remove Renter</h3>
                            <button className="rn-close-btn" onClick={() => setShowDeleteModal(false)}>
                                <IoCloseOutline size={24} />
                            </button>
                        </div>

                        <div className="rn-modal-inner">
                            <div className="delete-confirm-body">
                                <h4>
                                    Are you sure you want to remove this renter from this {renterToDelete?.property?.toLowerCase().includes('pg') ? 'PG' : (renterToDelete?.property?.toLowerCase().includes('apartment') ? 'Apartment' : 'Property')} completely?
                                </h4>
                                <p>This will also cancel any active bookings for <strong>{renterToDelete?.name}</strong>. Their data will no longer appear in your active renters list.</p>

                                <div className="delete-info-box">
                                    <div className="info-row">
                                        <span>Renter Name</span>
                                        <strong>{renterToDelete?.name}</strong>
                                    </div>
                                    <div className="info-row">
                                        <span>Property</span>
                                        <strong>{renterToDelete?.property}</strong>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="rn-modal-footer">
                            <button className="rn-secondary-btn" onClick={() => setShowDeleteModal(false)}>
                                Not now, cancel
                            </button>
                            <button className="rn-delete-btn" onClick={confirmDeleteRenter}>
                                Yes, Remove Completely
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
