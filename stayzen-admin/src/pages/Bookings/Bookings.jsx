import React, { useState, useEffect } from 'react';
import './Bookings.css';
import { db } from '../../firebase';
import { collection, query, onSnapshot, orderBy } from 'firebase/firestore';
import {
    Search,
    Download,
    MoreHorizontal,
    Building2,
    Calendar,
    Phone,
    ArrowUpDown,
    CheckCircle2,
    XCircle,
    Clock,
    ChevronRight,
    SearchX,
    User,
    Mail,
    CreditCard,
    Tag,
    IndianRupee,
    X,
    LayoutDashboard
} from 'lucide-react';

const Bookings = () => {
    const [filter, setFilter] = useState('all');
    const [searchTerm, setSearchTerm] = useState('');
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedBooking, setSelectedBooking] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [showOccupantsModal, setShowOccupantsModal] = useState(false);
    const [selectedPropertyForOccupants, setSelectedPropertyForOccupants] = useState(null);

    useEffect(() => {
        const q = query(collection(db, 'bookings'), orderBy('createdAt', 'desc'));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data(),
                displayId: doc.id.substring(0, 8).toUpperCase()
            }));
            setBookings(data);
            setLoading(false);
        }, (error) => {
            console.error("Bookings Fetch Error:", error);
            setLoading(false);
        });

        return () => unsubscribe();
    }, []);
    
    const handleViewDetails = (booking) => {
        setSelectedBooking(booking);
        setShowModal(true);
        setShowOccupantsModal(false); // Close occupants list if opening specific details
    };

    const handleShowOccupants = (booking) => {
        setSelectedPropertyForOccupants(booking);
        setShowOccupantsModal(true);
    };

    const cleanAmount = (val) => {
        if (!val) return 0;
        const cleaned = String(val).replace(/[^0-9.]/g, '');
        return cleaned ? Number(cleaned).toLocaleString() : 0;
    };

    const filteredBookings = bookings.filter(b => {
        const matchesFilter = filter === 'all' || (b.status || 'Upcoming').toLowerCase() === filter.toLowerCase();
        const matchesSearch =
            (b.propertyName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (b.userName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (b.id || '').toLowerCase().includes(searchTerm.toLowerCase());
        return matchesFilter && matchesSearch;
    });

    const getStatusIcon = (status) => {
        switch ((status || '').toLowerCase()) {
            case 'completed': return <CheckCircle2 size={14} />;
            case 'cancelled': return <XCircle size={14} />;
            case 'pending':
            case 'processing': return <Clock size={14} />;
            default: return <Calendar size={14} />;
        }
    };

    return (
        <div className="Bookings-bookings-view Bookings-animated-view">
            <div className="Bookings-bookings-header-wrap">
                <div className="Bookings-header-left">
                    <h1 className="Bookings-view-title">Ledger & Orchestration</h1>
                    <p className="Bookings-view-subtitle">Monitor system-wide stay transitions and financial settlement.</p>
                </div>
                <div className="Bookings-header-right">
                    <button className="Bookings-export-action-btn">
                        <Download size={18} />
                        <span>Export CSV</span>
                    </button>
                    <button className="Bookings-primary-action-btn">
                        <span>+ Manual Manifest</span>
                    </button>
                </div>
            </div>

            <div className="Bookings-bookings-controls-panel">
                <div className="Bookings-search-group">
                    <div className="Bookings-search-pill">
                        <Search size={18} className="Bookings-search-icon" />
                        <input
                            type="text"
                            placeholder="Search by ID, Property or User..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>
                <div className="Bookings-filter-group">
                    {['all', 'upcoming', 'processing', 'completed', 'cancelled'].map((f) => (
                        <button
                            key={f}
                            onClick={() => setFilter(f)}
                            className={`Bookings-filter-pill ${filter === f ? 'Bookings-active' : ''}`}
                        >
                            {f.charAt(0).toUpperCase() + f.slice(1)}
                        </button>
                    ))}
                </div>
            </div>

            <div className="Bookings-bookings-metrics-grid">
                <div className="Bookings-metric-card">
                    <div className="Bookings-metric-icon Bookings-blue"><Building2 size={20} /></div>
                    <div className="Bookings-metric-info">
                        <span className="Bookings-m-val">{bookings.length}</span>
                        <span className="Bookings-m-label">Total Volume</span>
                    </div>
                </div>
                <div className="Bookings-metric-card">
                    <div className="Bookings-metric-icon Bookings-green"><CheckCircle2 size={20} /></div>
                    <div className="Bookings-metric-info">
                        <span className="Bookings-m-val">{bookings.filter(b => (b.status || '').toLowerCase() === 'completed').length}</span>
                        <span className="Bookings-m-label">Settled Stays</span>
                    </div>
                </div>
                <div className="Bookings-metric-card">
                    <div className="Bookings-metric-icon Bookings-orange"><Clock size={20} /></div>
                    <div className="Bookings-metric-info">
                        <span className="Bookings-m-val">{bookings.filter(b => (b.status || '').toLowerCase() === 'processing').length}</span>
                        <span className="Bookings-m-label">In-Transit</span>
                    </div>
                </div>
            </div>

            <div className="Bookings-bookings-ledger-card">
                <div className="Bookings-table-responsive">
                    <table className="Bookings-ledger-table">
                        <thead>
                            <tr>
                                <th>Booking ID <ArrowUpDown size={12} /></th>
                                <th>Client / User</th>
                                <th>Property Details</th>
                                <th>Date & Lifecycle</th>
                                <th>Status</th>
                                <th className="Bookings-text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan="6" className="Bookings-loading-cell">
                                        <div className="Bookings-skeleton-loader">Synthesizing records...</div>
                                    </td>
                                </tr>
                            ) : filteredBookings.length > 0 ? (
                                filteredBookings.map((b) => (
                                    <tr key={b.id} className="Bookings-ledger-row">
                                        <td>
                                            <div className="Bookings-id-cell">
                                                <span className="Bookings-id-main">#{b.displayId}</span>
                                                <span className="Bookings-id-sub">UID: {b.id.substring(0, 8)}...</span>
                                            </div>
                                        </td>
                                        <td>
                                            <div className="Bookings-user-meta">
                                                <div className="Bookings-u-avatar">{b.userName?.charAt(0) || 'U'}</div>
                                                <div className="Bookings-u-info">
                                                    <span className="Bookings-u-name">{b.userName || 'Unknown User'}</span>
                                                    <span className="Bookings-u-phone"><Phone size={10} /> {b.userPhone || 'No contact'}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td>
                                            <div className="Bookings-prop-meta">
                                                <span className="Bookings-p-name">{b.propertyName || 'Property Deleted'}</span>
                                                <span className="Bookings-p-type">
                                                    {b.propertyType === 'Room' ? (b.propertyName?.toLowerCase().includes('pg') ? 'PG Stay' : 'Hotel/Stay') : (b.propertyType || 'Stay')}
                                                </span>
                                            </div>
                                        </td>
                                        <td>
                                            <div className="Bookings-date-meta">
                                                <div className="Bookings-d-row"><Calendar size={12} /> <span>{b.moveInDate || 'TBD'}</span></div>
                                                <div className="Bookings-d-row Bookings-sub"><Clock size={10} /> <span>{new Date(b.createdAt).toLocaleDateString()}</span></div>
                                            </div>
                                        </td>
                                        <td>
                                            <span className={`Bookings-status-tag Bookings-${(b.status || 'Upcoming').toLowerCase()}`}>
                                                {getStatusIcon(b.status)}
                                                {b.status || 'Upcoming'}
                                            </span>
                                        </td>
                                        <td className="Bookings-text-right">
                                            <div className="Bookings-action-stack">
                                                <button 
                                                    className="Bookings-view-details-action"
                                                    onClick={() => handleShowOccupants(b)}
                                                    title="View All Occupants"
                                                >
                                                    <ChevronRight size={16} />
                                                </button>
                                                <button className="Bookings-more-action">
                                                    <MoreHorizontal size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="6" className="Bookings-empty-state-cell">
                                        <div className="Bookings-empty-viz">
                                            <SearchX size={48} />
                                            <h3>No results found</h3>
                                            <p>Try adjusting your filters or search terms.</p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Occupants List Modal */}
            {showOccupantsModal && selectedPropertyForOccupants && (
                <div className="Bookings-modal-overlay" onClick={() => setShowOccupantsModal(false)}>
                    <div className="Bookings-modal-container" style={{ maxWidth: '600px' }} onClick={e => e.stopPropagation()}>
                        <div className="Bookings-modal-header">
                            <div className="Bookings-modal-title-wrap">
                                <div className="Bookings-modal-icon Bookings-blue"><LayoutDashboard size={20} /></div>
                                <div>
                                    <h2>Property Occupants</h2>
                                    <p>{selectedPropertyForOccupants.propertyName} • Total: {bookings.filter(bk => bk.propertyName === selectedPropertyForOccupants.propertyName).length}</p>
                                </div>
                            </div>
                            <button className="Bookings-modal-close" onClick={() => setShowOccupantsModal(false)}><X size={20} /></button>
                        </div>
                        <div className="Bookings-modal-body">
                            <div className="Bookings-occupants-list">
                                {bookings
                                    .filter(bk => bk.propertyName === selectedPropertyForOccupants.propertyName)
                                    .map((occ) => (
                                        <div key={occ.id} className="Bookings-occupant-row">
                                            <div className="Bookings-user-meta">
                                                <div className="Bookings-u-avatar">{occ.userName?.charAt(0) || 'U'}</div>
                                                <div className="Bookings-u-info">
                                                    <span className="Bookings-u-name">{occ.userName || 'Unknown User'}</span>
                                                    <span className="Bookings-u-phone">{occ.userPhone || 'No contact'}</span>
                                                </div>
                                            </div>
                                            <div className="Bookings-occ-status">
                                                <span className={`Bookings-status-tag Bookings-${(occ.status || 'Upcoming').toLowerCase()}`} style={{ fontSize: '10px', padding: '2px 8px' }}>
                                                    {occ.status || 'Stay'}
                                                </span>
                                            </div>
                                            <button 
                                                className="Bookings-occ-view-btn"
                                                onClick={() => handleViewDetails(occ)}
                                            >
                                                View Details
                                            </button>
                                        </div>
                                    ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {showModal && selectedBooking && (
                <div className="Bookings-modal-overlay" onClick={() => setShowModal(false)}>
                    <div className="Bookings-modal-container" onClick={e => e.stopPropagation()}>
                        <div className="Bookings-modal-header">
                            <div className="Bookings-modal-title-wrap">
                                <div className="Bookings-modal-icon"><Tag size={20} /></div>
                                <div>
                                    <h2>Booking Manifest</h2>
                                    <p>ID: #{selectedBooking.displayId} • Created {new Date(selectedBooking.createdAt).toLocaleDateString()}</p>
                                </div>
                            </div>
                            <button className="Bookings-modal-close" onClick={() => setShowModal(false)}><X size={20} /></button>
                        </div>

                        <div className="Bookings-modal-body">
                            <div className="Bookings-modal-section">
                                <div className="Bookings-section-header">
                                    <User size={16} />
                                    <span>Client / Guest Information</span>
                                </div>
                                <div className="Bookings-details-grid">
                                    <div className="Bookings-detail-item">
                                        <label>Full Name</label>
                                        <span>{selectedBooking.userName || 'N/A'}</span>
                                    </div>
                                    <div className="Bookings-detail-item">
                                        <label>Contact Number</label>
                                        <span className="Bookings-flex-center"><Phone size={14} /> {selectedBooking.userPhone || 'N/A'}</span>
                                    </div>
                                    <div className="Bookings-detail-item">
                                        <label>Email Address</label>
                                        <span className="Bookings-flex-center"><Mail size={14} /> {selectedBooking.userEmail || 'N/A'}</span>
                                    </div>
                                    <div className="Bookings-detail-item">
                                        <label>User UID</label>
                                        <span className="Bookings-mono">{selectedBooking.id}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="Bookings-modal-section">
                                <div className="Bookings-section-header">
                                    <Building2 size={16} />
                                    <span>Property & Stay Details</span>
                                </div>
                                <div className="Bookings-details-grid">
                                    <div className="Bookings-detail-item">
                                        <label>Property Name</label>
                                        <span className="Bookings-highlight">{selectedBooking.propertyName || 'N/A'}</span>
                                    </div>
                                    <div className="Bookings-detail-item">
                                        <label>Unit / Stay Type</label>
                                        <span>
                                            {selectedBooking.propertyType === 'Room' ? (selectedBooking.propertyName?.toLowerCase().includes('pg') ? 'PG Stay' : 'Hotel/Stay') : (selectedBooking.propertyType || 'Stay')}
                                        </span>
                                    </div>
                                    <div className="Bookings-detail-item">
                                        <label>Check-in Date</label>
                                        <span>{selectedBooking.moveInDate || 'TBD'}</span>
                                    </div>
                                    <div className="Bookings-detail-item">
                                        <label>Booking ID</label>
                                        <span className="Bookings-mono">#{selectedBooking.displayId}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="Bookings-modal-section">
                                <div className="Bookings-section-header">
                                    <CreditCard size={16} />
                                    <span>Financial Settlement</span>
                                </div>
                                <div className="Bookings-details-grid">
                                    <div className="Bookings-detail-item">
                                        <label>Monthly Rent</label>
                                        <span className="Bookings-amount" style={{ color: '#003366' }}>
                                            <IndianRupee size={16} />
                                            {cleanAmount(selectedBooking.monthlyRent || selectedBooking.rent)}
                                        </span>
                                    </div>
                                    <div className="Bookings-detail-item">
                                        <label>Booking Amount</label>
                                        <span className="Bookings-amount">
                                            <IndianRupee size={16} />
                                            {cleanAmount(selectedBooking.totalAmount || selectedBooking.paidAmount)}
                                        </span>
                                    </div>
                                    <div className="Bookings-detail-item">
                                        <label>Billing Cycle</label>
                                        <span className="Bookings-badge-cycle">
                                            {selectedBooking.paymentType === 'daily' ? 'Day-wise' : 'Monthly'}
                                        </span>
                                    </div>
                                    <div className="Bookings-detail-item">
                                        <label>Advance Amount</label>
                                        <span className="Bookings-amount" style={{ color: '#3b82f6' }}>
                                            <IndianRupee size={14} />
                                            {cleanAmount(selectedBooking.advance)}
                                        </span>
                                    </div>
                                    <div className="Bookings-detail-item">
                                        <label>Advance Status</label>
                                        <span className={`Bookings-status-badge ${selectedBooking.advancePaid || selectedBooking.advance ? 'Bookings-paid' : 'Bookings-unpaid'}`}>
                                            {selectedBooking.advancePaid || selectedBooking.advance ? 'Paid' : 'Not Paid'}
                                        </span>
                                    </div>
                                    <div className="Bookings-detail-item">
                                        <label>Current Status</label>
                                        <span className={`Bookings-status-tag Bookings-${(selectedBooking.status || 'Upcoming').toLowerCase()}`}>
                                            {getStatusIcon(selectedBooking.status)}
                                            {selectedBooking.status || 'Upcoming'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="Bookings-modal-footer">
                            <button className="Bookings-modal-btn-secondary" onClick={() => setShowModal(false)}>Close View</button>
                            <button className="Bookings-modal-btn-primary" onClick={() => window.print()}>
                                <Download size={16} />
                                Export Manifest
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Bookings;
