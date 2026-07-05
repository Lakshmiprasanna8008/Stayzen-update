import React, { useState, useEffect } from 'react';
import { IoSearchOutline, IoCheckmarkCircleOutline, IoCloseCircleOutline, IoEyeOutline, IoCalendarOutline } from 'react-icons/io5';
import './bookings.css';
import { db } from '../firebase';
import { collection, addDoc } from 'firebase/firestore';
import { subscribeToBookings, updateBookingStatus, addRenter, addPayment, sendNotification, getUserNotificationSettings } from '../services/dataService';

export default function BookingsPage({ setActiveTab, userId }) {
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterStatus, setFilterStatus] = useState('All');
    const [filterDate, setFilterDate] = useState('');
    const [selectedBooking, setSelectedBooking] = useState(null);

    const [showApprovalModal, setShowApprovalModal] = useState(false);
    const [approvalTarget, setApprovalTarget] = useState(null);
    const [rentDueDay, setRentDueDay] = useState(new Date().toISOString().split('T')[0]);

    useEffect(() => {
        if (!userId) return;
        const unsubscribe = subscribeToBookings(userId, (data) => {
            const sorted = data.sort((a, b) => new Date(b.createdAt || b.date || 0) - new Date(a.createdAt || a.date || 0));
            setBookings(sorted);
            setLoading(false);
        });
        return () => unsubscribe();
    }, [userId]);

    const handleUpdateStatus = async (id, status) => {
        if (!window.confirm(`Are you sure you want to mark this as ${status}?`)) return;
        try {
            await updateBookingStatus(id, status);
        } catch (error) {
            console.error("Error updating status:", error);
        }
    };

    const handleMarkRentPaid = async (bookingId) => {
        if (!window.confirm("Are you sure you want to mark the rent for this booking as Paid?")) return;
        try {
            await updateBookingStatus(bookingId, selectedBooking.status, { rentPaid: 'Paid to Vendor' });
            setSelectedBooking(prev => prev ? { ...prev, rentPaid: 'Paid to Vendor' } : null);
            alert("Rent marked as paid successfully.");
        } catch (error) {
            console.error("Error marking rent as paid:", error);
            alert("Failed to update payment status.");
        }
    };

    const confirmApprove = async () => {
        const booking = approvalTarget;
        if (!booking) return;

        try {
            const parseAmount = (val) => {
                if (!val) return 0;
                return Number(String(val).replace(/[^0-9.]/g, '')) || 0;
            };

            let finalRentAmount = parseAmount(booking.monthlyRent || booking.rent);

            const newRenterId = await addRenter({
                name: booking.userName || 'Unknown',
                userId: booking.userId || booking.user_id || null,
                phone: booking.userPhone || '',
                email: booking.email || '',
                property: booking.propertyName || 'Unknown Property',
                unit: booking.unit || 'Unit 1',
                rentAmount: finalRentAmount || 8000,
                rentDueDay: new Date(rentDueDay).getDate(),
                paidAmount: 0,
                deposit: (booking.advance && booking.advance !== '0') ? Number(booking.advance) : 1000,
                rentStatus: 'Pending',
                paymentType: '-',
                ownerId: userId || null,
                joinedDate: new Date().toISOString(),
            });

            const targetUserId = booking.userId || booking.user_id;
            const cycleDay = new Date(rentDueDay).getDate();
            if (targetUserId) {
                await addPayment({
                    userId: targetUserId,
                    renterId: newRenterId, // Link the renter ID for better sync
                    bookingId: booking.id,
                    propertyName: booking.propertyName,
                    amount: finalRentAmount,
                    status: 'Pending',
                    type: 'Rent',
                    description: `Monthly Rent Due (Every month on ${cycleDay})`,
                    ownerId: userId || null,
                    createdAt: new Date().toISOString()
                });
            }

            await updateBookingStatus(booking.id, 'Booked', {
                renterId: newRenterId,
                approvedAt: new Date().toISOString()
            });

            // Notify User (if enabled)
            if (targetUserId) {
                try {
                    const settings = await getUserNotificationSettings(targetUserId);
                    if (settings && settings.pushEnabled !== false) {
                        await sendNotification({
                            userId: targetUserId,
                            type: 'BOOKING_APPROVED',
                            title: 'Booking Approved!',
                            message: `Your booking for ${booking.propertyName} has been approved. Welcome home!`,
                            targetId: booking.id
                        });
                    }

                    // 📧 Send Email Notification to User
                    if (booking.email) {
                        await addDoc(collection(db, 'mail'), {
                            to: booking.email,
                            message: {
                                subject: 'Residency Verified - Welcome to StayZen!',
                                html: `
                                    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: auto; border: 1px solid #e2e8f0; border-radius: 12px; padding: 25px;">
                                        <h2 style="color: #1aa79c; text-align: center;">🎉 Congratulations!</h2>
                                        <p>Hello <strong>${booking.userName}</strong>,</p>
                                        <p>Your residency for <strong>${booking.propertyName} (Unit: ${booking.unit})</strong> has been successfully verified/approved by the property manager.</p>
                                        <div style="background: #f0fdf4; padding: 20px; border-radius: 10px; border-left: 4px solid #10b981; margin: 20px 0;">
                                            <p style="margin: 0; color: #15803d; font-weight: 600;">Welcome Home!</p>
                                            <p style="margin: 5px 0 0 0; font-size: 14px;">You can now log in to the StayZen app to manage your rent, maintenance requests, and stay details.</p>
                                        </div>
                                        <p><strong>Rent Cycle:</strong> Your monthly rent will be generated on the ${cycleDay}th of every month.</p>
                                        <p>If you have any questions, feel free to contact your property manager through the app.</p>
                                        <br>
                                        <p style="text-align: center; color: #94a3b8; font-size: 12px;">Thank you for being part of the StayZen community.</p>
                                    </div>
                                `
                            }
                        });
                    }
                } catch (err) {
                    console.error("Error sending notification/email:", err);
                }
            }

            setShowApprovalModal(false);
            if (setActiveTab) setActiveTab('renters');

        } catch (error) {
            console.error("Approval Error:", error);
            alert("Failed to approve booking.");
        }
    };

    const formatDate = (dateString) => {
        if (!dateString) return '-';
        return new Date(dateString).toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });
    };

    const filteredBookings = bookings.filter(booking => {
        const matchesSearch = (booking.userName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (booking.propertyName || '').toLowerCase().includes(searchTerm.toLowerCase());
        let matchesStatus = filterStatus === 'All' ||
            (filterStatus === 'Payment Pending' && ['Upcoming', 'Pending', 'Advance Paid'].includes(booking.status)) ||
            (filterStatus === 'Booked' && ['Booked', 'Confirmed', 'Completed'].includes(booking.status)) ||
            (booking.status === filterStatus);

        // Date Filtering Logic
        let matchesDate = true;
        if (filterDate) {
            const bookingDateStr = booking.createdAt || booking.date || '';
            if (bookingDateStr) {
                const bDate = new Date(bookingDateStr).toISOString().split('T')[0];
                matchesDate = bDate === filterDate;
            } else {
                matchesDate = false;
            }
        }

        return matchesSearch && matchesStatus && matchesDate;
    });

    return (
        <div className="bk-container">
            {/* Sticky Header Section */}
            <div className="bk-sticky-top">
                <div className="bk-header">
                    <div className="bk-header-title">
                        <h2>Bookings</h2>
                        <p>Track tour requests, confirm residencies, and manage reservations.</p>
                    </div>
                </div>

                <div className="bk-actions-bar">
                    <div className="bk-search-wrapper">
                        <IoSearchOutline className="bk-search-icon" size={18} />
                        <input
                            type="text"
                            placeholder="Search by guest or property..."
                            className="bk-search-input"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <div className="bk-date-filter-wrapper">
                        <label className="bk-date-label">Filter by Booking Date:</label>
                        <div className="bk-date-input-group">
                            <input
                                type="date"
                                className="bk-date-picker"
                                value={filterDate}
                                onChange={(e) => setFilterDate(e.target.value)}
                            />
                            {filterDate && (
                                <button className="bk-clear-date" onClick={() => setFilterDate('')}>Reset</button>
                            )}
                        </div>
                    </div>
                    <div className="bk-filters">
                        {['All', 'Payment Pending', 'Booked', 'Cancelled', 'Rejected'].map(status => (
                            <button
                                key={status}
                                onClick={() => setFilterStatus(status)}
                                className={`bk-filter-tab ${filterStatus === status ? 'active' : ''}`}
                            >
                                {status}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            <div className="bk-table-container">
                <div className="bk-table-wrapper">
                    <table className="bk-table">
                        <thead>
                            <tr>
                                <th>Guest Profile</th>
                                <th>Property</th>
                                <th>Move-in Date</th>
                                <th>Details</th>
                                <th>Advance</th>
                                <th>Status</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td colSpan="7" style={{ textAlign: 'center', padding: '100px', color: '#64748b' }}>Loading manifest records...</td></tr>
                            ) : filteredBookings.length > 0 ? (
                                filteredBookings.map((booking) => (
                                    <tr key={booking.id}>
                                        <td data-label="Guest">
                                            <div className="bk-user-profile">
                                                <div className="bk-avatar">{(booking.userName || 'G').charAt(0).toUpperCase()}</div>
                                                <div>
                                                    <div className="bk-user-name">{booking.userName || 'Guest User'}</div>
                                                    <div className="bk-user-contact">{booking.userPhone || '-'}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td data-label="Property"><div className="bk-prop-name">{booking.propertyName}</div></td>
                                        <td data-label="Move-in"><div className="bk-move-in">{formatDate(booking.moveInDate)}</div></td>
                                        <td data-label="Details">
                                            <div className="bk-details-badge">
                                                {booking.stayType && <span className="detail-tag">{booking.stayType}</span>}
                                                {booking.occupation && <span className="detail-tag">{booking.occupation}</span>}
                                                {!(booking.stayType || booking.occupation) && <span className="detail-tag">General</span>}
                                            </div>
                                        </td>
                                        <td data-label="Advance"><div className="bk-advance-val">₹{Number(booking.advance || 0).toLocaleString()}</div></td>
                                        <td data-label="Status">
                                            <span className={`bk-status-pill ${booking.status?.toLowerCase().replace(' ', '-') || 'pending'}`}>
                                                {booking.status || 'Pending'}
                                            </span>
                                        </td>
                                        <td data-label="Actions">
                                            <div className="bk-action-btns">
                                                <button className="bk-icon-btn view" title="View Protocol" onClick={() => setSelectedBooking(booking)}><IoEyeOutline size={18} /></button>

                                                {/* Approve shows if not strictly 'Confirmed' logic, allowing re-approval if needed */}
                                                {booking.status !== 'Booked' && (
                                                    <button className="bk-icon-btn approve" title="Confirm Residency" onClick={() => { setApprovalTarget(booking); setShowApprovalModal(true); }}>
                                                        <IoCheckmarkCircleOutline size={18} />
                                                    </button>
                                                )}

                                                <button className="bk-icon-btn reject" title="Cancel/Reject" onClick={() => handleUpdateStatus(booking.id, 'Rejected')}>
                                                    <IoCloseCircleOutline size={18} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr className="bk-empty-state">
                                    <td colSpan="7">No bookings found for the selected filter.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Premium Approval Modal */}
            {showApprovalModal && (
                <div className="bk-modal-overlay">
                    <div className="bk-modal-content">
                        <div className="bk-modal-header">
                            <h3>Verify Residency</h3>
                            <button onClick={() => setShowApprovalModal(false)}><IoCloseCircleOutline size={24} /></button>
                        </div>
                        <div className="bk-approval-body">
                            <div className="bk-user-summary">
                                <div className="bk-avatar large">{(approvalTarget?.userName || 'G').charAt(0)}</div>
                                <h4>{approvalTarget?.userName}</h4>
                                <p>{approvalTarget?.propertyName}</p>
                            </div>
                            <div className="bk-rent-config">
                                <label><IoCalendarOutline size={16} /> Select Rent Commencement Date</label>
                                <input
                                    type="date"
                                    className="bk-date-input"
                                    value={rentDueDay}
                                    onChange={(e) => {
                                        setRentDueDay(e.target.value); // Store full date string
                                    }}
                                />
                                <p className="hint">The recurring monthly rent will be generated based on this selected day.</p>
                            </div>
                        </div>
                        <div className="bk-modal-footer">
                            <button className="bk-confirm-btn" onClick={confirmApprove}>Complete Verification</button>
                            <button className="bk-cancel-btn" onClick={() => setShowApprovalModal(false)}>Cancel</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Receipt/View Modal */}
            {selectedBooking && (
                <div className="bk-modal-overlay">
                    <div className="bk-modal-content">
                        <div className="bk-modal-header">
                            <h3>Booking Manifest</h3>
                            <button onClick={() => setSelectedBooking(null)}><IoCloseCircleOutline size={24} /></button>
                        </div>

                        <div className="bk-profile-header">
                            <div className="bk-avatar xl">{(selectedBooking.userName || 'G').charAt(0).toUpperCase()}</div>
                            <div className="bk-profile-info">
                                <h4>{selectedBooking.userName || 'Guest User'}</h4>
                                <p>{selectedBooking.userPhone || 'No Contact'}</p>
                                {selectedBooking.email && <p style={{ fontSize: '0.75rem', opacity: 0.8 }}>{selectedBooking.email}</p>}
                            </div>
                        </div>

                        <div className="bk-details-list">
                             <div className="detail-row">
                                 <span>Target Property</span>
                                 <strong>{selectedBooking.propertyName}</strong>
                             </div>
                             <div className="detail-row">
                                 <span>Move-in Date</span>
                                 <strong>{formatDate(selectedBooking.moveInDate)}</strong>
                             </div>
                             {selectedBooking.checkOutDate && (
                                 <div className="detail-row">
                                     <span>Check-out Date</span>
                                     <strong>{formatDate(selectedBooking.checkOutDate)} at {selectedBooking.checkOutTime || '11:00'}</strong>
                                 </div>
                             )}
                             {selectedBooking.durationDays && (
                                 <div className="detail-row">
                                     <span>Stay Duration</span>
                                     <strong>{selectedBooking.durationDays} {selectedBooking.durationDays === 1 ? 'Day' : 'Days'}</strong>
                                 </div>
                             )}
                             <div className="detail-row">
                                 <span>Unit / Room Type</span>
                                 <strong>{selectedBooking.stayType || selectedBooking.unitDetails || 'Not Specified'}</strong>
                             </div>
                             {selectedBooking.totalRent !== undefined ? (
                                 <div className="detail-row">
                                     <span>Total Rent</span>
                                     <strong>₹{Number(selectedBooking.totalRent || 0).toLocaleString()} <span style={{ fontSize: '12px', background: selectedBooking.rentPaid === 'Paid Online' ? '#d1fae5' : '#fee2e2', color: selectedBooking.rentPaid === 'Paid Online' ? '#065f46' : '#991b1b', padding: '2px 6px', borderRadius: '4px', marginLeft: '6px' }}>{selectedBooking.rentPaid || 'Pending'}</span></strong>
                                 </div>
                             ) : (
                                 <div className="detail-row">
                                     <span>Rent Amount</span>
                                     <strong>{selectedBooking.monthlyRent || selectedBooking.rent || '-'}</strong>
                                 </div>
                             )}
                             <div className="detail-row">
                                 <span>Advance Paid</span>
                                 <strong style={{ color: 'var(--bk-success)' }}>
                                     ₹{Number(selectedBooking.advance || 0).toLocaleString()} 
                                     {selectedBooking.advancePaid && <span style={{ fontSize: '12px', background: '#d1fae5', color: '#065f46', padding: '2px 6px', borderRadius: '4px', marginLeft: '6px', fontWeight: 'normal' }}>{selectedBooking.advancePaid}</span>}
                                 </strong>
                             </div>
                             {selectedBooking.paymentOption && (
                                 <div className="detail-row">
                                     <span>Payment Selection</span>
                                     <strong style={{ textTransform: 'capitalize', color: '#0f766e' }}>{selectedBooking.paymentOption === 'full' ? 'Paid Full (Rent + Advance)' : (selectedBooking.paymentOption === 'rent' ? 'Paid Rent Only' : 'Paid Advance Only')}</strong>
                                 </div>
                             )}
                             <div className="detail-row">
                                 <span>Status</span>
                                 <span className={`bk-status-pill ${selectedBooking.status?.toLowerCase().replace(' ', '-') || 'pending'}`}>
                                     {selectedBooking.status || 'Pending'}
                                 </span>
                             </div>

                             <div className="bk-notes-box">
                                 <span className="bk-notes-label">Internal Notes</span>
                                 <p className="bk-notes-content">
                                     {selectedBooking.message || 'No specific notes provided by the user for this booking.'}
                                 </p>
                             </div>
                         </div>

                        <div className="bk-modal-footer">
                             {selectedBooking.rentPaid === 'Pending' && (
                                 <button className="bk-confirm-btn" style={{ background: '#0284c7', marginRight: 'auto' }} onClick={() => handleMarkRentPaid(selectedBooking.id)}>Mark Rent as Paid</button>
                             )}
                            <button className="bk-confirm-btn" onClick={() => { setApprovalTarget(selectedBooking); setShowApprovalModal(true); setSelectedBooking(null); }}>Approve Renter</button>
                            <button className="bk-cancel-btn" onClick={() => setSelectedBooking(null)}>Dismiss</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
