import React, { useState, useEffect } from 'react';
import './Properties.css';
import { db } from '../../firebase';
import { Search, Check, X, Eye, MapPin, Building2, Phone, Mail, Globe, Layers, Calendar, Users, ClipboardList, Clock, IndianRupee } from 'lucide-react';
import { collection, query, onSnapshot, updateDoc, doc, orderBy, addDoc, where, getDocs, getDoc, limit } from 'firebase/firestore';

const Properties = () => {
    const [activeTab, setActiveTab] = useState('Processing');
    const [properties, setProperties] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedProperty, setSelectedProperty] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [showBookingsModal, setShowBookingsModal] = useState(false);
    const [propertyBookings, setPropertyBookings] = useState([]);
    const [loadingBookings, setLoadingBookings] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [commission, setCommission] = useState('');
    const [globalDefaultCommission, setGlobalDefaultCommission] = useState(null);
    const [commissionError, setCommissionError] = useState('');
    const [isApproving, setIsApproving] = useState(false);
    const [pendingEditData, setPendingEditData] = useState(null);
    const [loadingEditData, setLoadingEditData] = useState(false);

    // ── Load global commission default from settings ──
    useEffect(() => {
        const fetchGlobalCommission = async () => {
            try {
                const snap = await getDoc(doc(db, 'settings', 'payouts'));
                if (snap.exists()) {
                    const val = snap.data().adminCommission;
                    setGlobalDefaultCommission(val);
                }
            } catch (err) {
                console.error('Failed to load global commission:', err);
            }
        };
        fetchGlobalCommission();
    }, []);

    // ── Load properties ──
    useEffect(() => {
        setLoading(true);
        // Use orderBy at the query level for better performance
        const q = query(collection(db, 'properties'), orderBy('createdAt', 'desc'));

        const unsubscribe = onSnapshot(q, (querySnapshot) => {
            const propsData = [];
            querySnapshot.forEach((doc) => {
                propsData.push({ id: doc.id, ...doc.data() });
            });

            setProperties(propsData);
            setLoading(false);
        }, (error) => {
            console.error('Firestore error:', error);
            setProperties([]);
            setLoading(false);
        });

        return () => unsubscribe();
    }, []);

    const handleStatusUpdate = async (propertyId, newStatus) => {
        // If approving, commission MUST be explicitly confirmed via modal
        if (newStatus === 'Approved') {
            const commVal = Number(commission);
            if (commission === '' || isNaN(commVal) || commVal < 0 || commVal > 100) {
                setCommissionError('Please enter a valid commission (0–100%) before approving.');
                return;
            }
            setCommissionError('');
        }

        setIsApproving(true);
        try {
            const propertyRef = doc(db, 'properties', propertyId);
            const propertySnapshot = properties.find(p => p.id === propertyId);

            let updateData = {
                status: newStatus,
                updatedAt: new Date().toISOString()
            };

            if (newStatus === 'Rejected') {
                updateData.isLive = false;
            }

            // ── HANDLE EDIT REQUEST APPROVAL ──
            if (newStatus === 'Approved' && propertySnapshot.editStatus === 'Pending Approval') {
                const editRequestsRef = collection(db, 'property_edits');
                // Removed orderBy to avoid Firestore index requirement issues
                const q = query(
                    editRequestsRef,
                    where('propertyId', '==', propertyId),
                    where('status', '==', 'Pending')
                );
                const editSnap = await getDocs(q);
                
                if (!editSnap.empty) {
                    // Sort in-memory to find the latest request
                    const sortedDocs = editSnap.docs.sort((a,b) => 
                        new Date(b.data().createdAt || 0) - new Date(a.data().createdAt || 0)
                    );
                    
                    const editDoc = sortedDocs[0];
                    const newData = editDoc.data();
                    
                    // Merge new data
                    const { status: editStatusVal, propertyId: pid, id: eid, createdAt: ecat, ...actualData } = newData;
                    updateData = {
                        ...updateData,
                        ...actualData,
                        editStatus: 'Approved'
                    };
                    
                    await updateDoc(doc(db, 'property_edits', editDoc.id), {
                        status: 'Approved',
                        approvedAt: new Date().toISOString()
                    });
                }
            } else if (newStatus === 'Rejected' && propertySnapshot.editStatus === 'Pending Approval') {
                updateData.editStatus = 'Rejected';
                const editRequestsRef = collection(db, 'property_edits');
                const q = query(editRequestsRef, where('propertyId', '==', propertyId), where('status', '==', 'Pending'));
                const editSnap = await getDocs(q);
                for (const edoc of editSnap.docs) {
                    await updateDoc(doc(db, 'property_edits', edoc.id), { status: 'Rejected' });
                }
            }

            if (newStatus === 'Approved' && !propertySnapshot.commissionPercentage) {
                updateData.commissionPercentage = Number(commission);
            }

            await updateDoc(propertyRef, updateData);
            alert(`Property ${newStatus === 'Approved' ? 'approved' : 'rejected'} successfully!`);

            if (propertySnapshot) {
                // Determine target user UID for notification (prioritize ownerId/userId)
                // Use UID if available, fallback to email only as last resort
                const targetId = propertySnapshot.ownerId || propertySnapshot.userId || propertySnapshot.uid || propertySnapshot.email;

                if (targetId) {
                    await addDoc(collection(db, 'notifications'), {
                        type: 'PROPERTY_STATUS',
                        title: `Property ${newStatus}`,
                        message: `Your property "${propertySnapshot.name}" has been ${newStatus.toLowerCase()} by the admin.`,
                        targetId: targetId,
                        propertyId: propertyId,
                        status: 'unread',
                        createdAt: new Date().toISOString()
                    });
                }

                // 📧 Trigger Approval/Rejection Email
                if (propertySnapshot.email) {
                    const isApproved = newStatus === 'Approved';
                    const isEditRequest = propertySnapshot.editStatus === 'Pending Approval';
                    
                    await addDoc(collection(db, 'mail'), {
                        to: propertySnapshot.email,
                        message: {
                            subject: isApproved
                                ? (isEditRequest ? `Property Edits Approved: ${propertySnapshot.name}` : `Good News! Your ${propertySnapshot.type} is Approved`)
                                : `Update regarding your ${propertySnapshot.type} details`,
                            html: `
                                <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
                                    <h2 style="color: ${isApproved ? '#45A194' : '#ef4444'};">
                                        Hello ${propertySnapshot.manager},
                                    </h2>
                                    <p>Your ${propertySnapshot.type} <strong>"${propertySnapshot.name}"</strong> updates have been <strong>${newStatus.toLowerCase()}</strong> by the admin.</p>
                                    ${isApproved
                                    ? `<p>Your property details have been updated successfully. ${isEditRequest ? 'You can now publish your post with the new information.' : 'You can now log in to your dashboard and start hosting.'}</p>`
                                    : `<p>Please review your details and submit the changes again, or contact support if you have any questions.</p>`
                                }
                                    <br>
                                    <p>Best regards,<br>The StayZen Team</p>
                                </div>
                            `,
                        }
                    });
                }
            }
            if (showModal) setShowModal(false);
        } catch (error) {
            console.error('Status update error:', error);
        } finally {
            setIsApproving(false);
        }
    };

    // Direct quick-approve from table must go through modal so admin sets commission
    const handleQuickApprove = (prop) => {
        handleViewDetails(prop, 'approve');
    };

    const handleViewDetails = async (property, intent = 'view') => {
        setSelectedProperty(property);
        setCommissionError('');
        setPendingEditData(null);
        // If property already has commission set, show it.
        // Otherwise leave blank so admin MUST enter it.
        if (property.commissionPercentage !== undefined && property.commissionPercentage !== null) {
            setCommission(property.commissionPercentage);
        } else {
            // Pre-fill with global default if available so admin sees the suggestion
            setCommission(globalDefaultCommission !== null ? globalDefaultCommission : '');
        }
        setShowModal(true);

        // Fetch pending edit data if there is one
        if (property.editStatus === 'Pending Approval') {
            setLoadingEditData(true);
            try {
                const editRequestsRef = collection(db, 'property_edits');
                const q = query(
                    editRequestsRef,
                    where('propertyId', '==', property.id),
                    where('status', '==', 'Pending')
                );
                const editSnap = await getDocs(q);
                if (!editSnap.empty) {
                    const sorted = editSnap.docs.sort((a, b) =>
                        new Date(b.data().createdAt || 0) - new Date(a.data().createdAt || 0)
                    );
                    const latestEdit = sorted[0].data();
                    const { status: _s, propertyId: _pid, ownerId: _oid, createdAt, ...cleanEdit } = latestEdit;
                    setPendingEditData({ ...cleanEdit, requestedAt: createdAt });
                }
            } catch (err) {
                console.error('Failed to load pending edit:', err);
            } finally {
                setLoadingEditData(false);
            }
        }
    };

    const handleViewBookings = async (property) => {
        setSelectedProperty(property);
        setShowBookingsModal(true);
        setLoadingBookings(true);
        try {
            // Fetch all bookings for this specific property
            // We use both name match and propertyId for robustness
            const bookingsRef = collection(db, 'bookings');
            const q = query(
                bookingsRef,
                where('propertyName', '==', property.name)
            );
            const querySnapshot = await getDocs(q);
            const bookingsData = querySnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            
            // Filter by ID if available just in case of name collisions
            const filtered = property.id ? bookingsData.filter(b => !b.propertyId || b.propertyId === property.id) : bookingsData;
            
            setPropertyBookings(filtered.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)));
        } catch (error) {
            console.error("Error fetching bookings:", error);
            setPropertyBookings([]);
        } finally {
            setLoadingBookings(false);
        }
    };

    const filteredProperties = properties.filter(p => {
        const matchesTab = activeTab === 'Edits' ? p.editStatus === 'Pending Approval' : p.status === activeTab;
        const matchesSearch = p.name?.toLowerCase().includes(searchTerm.toLowerCase()) || 
                             p.manager?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                             p.city?.toLowerCase().includes(searchTerm.toLowerCase());
        return matchesTab && matchesSearch;
    });

    return (
        <div className="Properties-properties-page">
            <div className="Properties-page-header">
                <div className="Properties-header-info">
                    <h1>Property Listings</h1>
                    <p>Review and manage property registrations from managers.</p>
                </div>
                <div className="Properties-header-actions">
                    <div className="Properties-local-search">
                        <Search size={18} className="Properties-search-icon" />
                        <input 
                            type="text" 
                            placeholder="Filter by name or manager..." 
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>
            </div>

            <div className="Properties-tabs-container">
                <button className={`Properties-tab-btn ${activeTab === 'Processing' ? 'Properties-active' : ''}`} onClick={() => setActiveTab('Processing')}>
                    Processing <span>({properties.filter(p => p.status === 'Processing').length})</span>
                </button>
                <button className={`Properties-tab-btn ${activeTab === 'Edits' ? 'Properties-active' : ''}`} onClick={() => setActiveTab('Edits')}>
                    Edit Requests <span>({properties.filter(p => p.editStatus === 'Pending Approval').length})</span>
                </button>
                <button className={`Properties-tab-btn ${activeTab === 'Approved' ? 'Properties-active' : ''}`} onClick={() => setActiveTab('Approved')}>
                    Approved
                </button>
                <button className={`Properties-tab-btn ${activeTab === 'Rejected' ? 'Properties-active' : ''}`} onClick={() => setActiveTab('Rejected')}>
                    Rejected
                </button>
            </div>

            <div className="Properties-properties-list-container">
                {loading ? (
                    <div className="Properties-loading-state">
                        <div className="Properties-spinner"></div>
                        <span>Syncing properties...</span>
                    </div>
                ) : (
                    <>
                        {/* Desktop Table View */}
                        <div className="Properties-properties-table-card Properties-desktop-only">
                            <table className="Properties-properties-table">
                                <thead>
                                    <tr>
                                        <th>Property Name</th>
                                        <th>Manager</th>
                                        <th>Type</th>
                                        <th>Total Units</th>
                                        <th>Location</th>
                                        <th>Date Filed</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredProperties.map(prop => (
                                        <tr key={prop.id} className="Properties-property-row">
                                            <td>
                                                <div className="Properties-prop-name-cell">
                                                    <div className="Properties-prop-avatar">
                                                        <Building2 size={16} />
                                                    </div>
                                                    <span className="Properties-prop-name">{prop.name}</span>
                                                    {prop.editStatus === 'Pending Approval' && (
                                                        <span className="Properties-edit-indicator-badge">EDIT</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td>
                                                <span className="Properties-manager-name">{prop.manager}</span>
                                            </td>
                                            <td>
                                                <span className="Properties-badge-type">{prop.type === 'Room' ? 'Hotel' : prop.type}</span>
                                            </td>
                                            <td>
                                                <div className="Properties-rent-units">
                                                    <div className="Properties-units-text">{prop.units} Units</div>
                                                </div>
                                            </td>
                                            <td>
                                                <div className="Properties-location-cell">
                                                    <MapPin size={12} className="Properties-loc-icon" />
                                                    <span className="Properties-location-text">
                                                        {prop.city || prop.address?.city || 'N/A'}
                                                    </span>
                                                </div>
                                            </td>
                                            <td>
                                                <span className="Properties-date-text">{prop.createdAt ? new Date(prop.createdAt).toLocaleDateString() : 'N/A'}</span>
                                            </td>
                                            <td>
                                                <div className="Properties-action-btns">
                                                    {(prop.status !== 'Approved' || prop.editStatus === 'Pending Approval') && (
                                                        <button
                                                            className={`Properties-action-icon-btn Properties-approve ${prop.editStatus === 'Pending Approval' ? 'Properties-edit-mode' : ''}`}
                                                            title={prop.editStatus === 'Pending Approval' ? 'Approve Edits' : 'Set Commission & Approve'}
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleQuickApprove(prop);
                                                            }}
                                                        >
                                                            <Check size={16} />
                                                        </button>
                                                    )}
                                                    {(prop.status !== 'Rejected' || prop.editStatus === 'Pending Approval') && (
                                                        <button
                                                            className={`Properties-action-icon-btn Properties-reject ${prop.editStatus === 'Pending Approval' ? 'Properties-edit-mode' : ''}`}
                                                            title={prop.editStatus === 'Pending Approval' ? 'Reject Edits' : 'Reject'}
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleStatusUpdate(prop.id, 'Rejected');
                                                            }}
                                                        >
                                                            <X size={16} />
                                                        </button>
                                                    )}
                                                    <button className="Properties-view-details-btn" onClick={() => handleViewDetails(prop)}>
                                                        <Eye size={16} />
                                                        <span>View</span>
                                                    </button>
                                                    {prop.status === 'Approved' && (
                                                        <button 
                                                            className="Properties-action-icon-btn Properties-bookings" 
                                                            title="View Bookings"
                                                            style={{ background: '#eff6ff', color: '#3b82f6', borderColor: '#dbeafe' }}
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleViewBookings(prop);
                                                            }}
                                                        >
                                                            <Users size={16} />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile Card View */}
                        <div className="Properties-mobile-property-cards Properties-mobile-only">
                            {filteredProperties.map(prop => (
                                <div key={prop.id} className="Properties-mobile-prop-card" onClick={() => handleViewDetails(prop)}>
                                    <div className="Properties-card-top">
                                        <div className="Properties-card-title-group">
                                            <div className="Properties-card-avatar">
                                                <Building2 size={18} />
                                            </div>
                                            <div className="Properties-card-main-info">
                                                <span className="Properties-card-prop-name">
                                                    {prop.name}
                                                    {prop.editStatus === 'Pending Approval' && <span className="Properties-edit-indicator-badge">EDIT</span>}
                                                </span>
                                                <span className="Properties-card-manager">{prop.manager}</span>
                                            </div>
                                        </div>
                                        <span className="Properties-badge-type">{prop.type}</span>
                                    </div>
                                    <div className="Properties-card-details">
                                        <div className="Properties-card-detail-item">
                                            <Layers size={14} />
                                            <span>{prop.units} Units</span>
                                        </div>
                                        <div className="Properties-card-detail-item">
                                            <MapPin size={14} />
                                            <span>{prop.city || 'N/A'}</span>
                                        </div>
                                        <div className="Properties-card-detail-item">
                                            <Calendar size={14} />
                                            <span>{prop.createdAt ? new Date(prop.createdAt).toLocaleDateString() : 'N/A'}</span>
                                        </div>
                                    </div>
                                    <div className="Properties-card-actions">
                                        <div className="Properties-status-actions">
                                            {prop.status !== 'Approved' && (
                                                <button className="Properties-card-btn Properties-approve" onClick={(e) => { e.stopPropagation(); handleQuickApprove(prop); }}>
                                                    Approve
                                                </button>
                                            )}
                                            {prop.status !== 'Rejected' && (
                                                <button className="Properties-card-btn Properties-reject" onClick={(e) => { e.stopPropagation(); handleStatusUpdate(prop.id, 'Rejected'); }}>
                                                    Reject
                                                </button>
                                            )}
                                        </div>
                                        <button className="Properties-card-view-btn">
                                            <Eye size={16} />
                                            View Details
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </>
                )}
                {!loading && filteredProperties.length === 0 && (
                    <div className="Properties-empty-state">
                        <Building2 size={48} className="Properties-empty-icon" />
                        <p>No {activeTab.toLowerCase()} properties at the moment.</p>
                    </div>
                )}
            </div>

            {showModal && selectedProperty && (
                <div className="Properties-p-modal-overlay" onClick={() => setShowModal(false)}>
                    <div className="Properties-p-modal-container" onClick={e => e.stopPropagation()}>
                        <div className="Properties-p-modal-header">
                            <div className="Properties-p-modal-title-group">
                                <h2 className="Properties-p-modal-main-title">Property Registration</h2>
                                <div className="Properties-p-modal-status-line">
                                    <span className={`Properties-p-modal-status-tag Properties-${selectedProperty.status.toLowerCase()}`}>
                                        <span className="Properties-p-modal-dot"></span>
                                        {selectedProperty.status}
                                    </span>
                                    {selectedProperty.editStatus === 'Pending Approval' && (
                                        <span className="Properties-p-modal-status-tag Properties-processing" style={{ background: '#fffbeb', color: '#92400e', border: '1px solid #fde68a' }}>
                                            <Clock size={12} />
                                            EDIT PENDING
                                        </span>
                                    )}
                                    <span className="Properties-p-modal-id-tag">
                                        ID: {selectedProperty.id.substring(0, 8).toUpperCase()} • {selectedProperty.createdAt ? new Date(selectedProperty.createdAt).toLocaleDateString() : 'N/A'}
                                    </span>
                                </div>
                            </div>
                            <button className="Properties-p-modal-close-icon" onClick={() => setShowModal(false)}>
                                <X size={20} />
                            </button>
                        </div>

                        <div className="Properties-p-modal-body">
                            <div className="Properties-p-modal-content-left">

                                {/* ── PENDING EDIT BANNER + PROPOSED CHANGES ── */}
                                {selectedProperty.editStatus === 'Pending Approval' && (
                                    <section className="Properties-p-modal-section">
                                        <div className="Properties-p-modal-section-header" style={{ color: '#b45309' }}>
                                            <Clock size={15} />
                                            Proposed Changes (Awaiting Approval)
                                        </div>
                                        {loadingEditData ? (
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '16px', background: '#fffbeb', borderRadius: 14, border: '1px solid #fde68a', color: '#92400e', fontSize: 13 }}>
                                                <div className="Properties-spinner" style={{ width: 16, height: 16 }} />
                                                Loading proposed changes...
                                            </div>
                                        ) : pendingEditData ? (
                                            <div style={{ background: '#fffbeb', border: '1.5px solid #fde68a', borderRadius: 18, padding: 20 }}>
                                                <p style={{ fontSize: 12, color: '#92400e', fontWeight: 700, marginBottom: 14, marginTop: 0 }}>
                                                    ✏️ Vendor submitted these changes on {pendingEditData.requestedAt ? new Date(pendingEditData.requestedAt).toLocaleString() : 'N/A'}. Review carefully before approving.
                                                </p>
                                                <div className="Properties-p-modal-info-grid">
                                                    {/* Name */}
                                                    <div className="Properties-edit-diff-card">
                                                        <label>PROPERTY NAME</label>
                                                        <div className="Properties-edit-diff-values">
                                                            <span className="Properties-edit-old">{selectedProperty.name}</span>
                                                            {pendingEditData.name && pendingEditData.name !== selectedProperty.name && (
                                                                <><span className="Properties-edit-arrow">→</span><span className="Properties-edit-new">{pendingEditData.name}</span></>
                                                            )}
                                                        </div>
                                                    </div>
                                                    {/* Manager */}
                                                    <div className="Properties-edit-diff-card">
                                                        <label>MANAGED BY</label>
                                                        <div className="Properties-edit-diff-values">
                                                            <span className="Properties-edit-old">{selectedProperty.manager}</span>
                                                            {pendingEditData.manager && pendingEditData.manager !== selectedProperty.manager && (
                                                                <><span className="Properties-edit-arrow">→</span><span className="Properties-edit-new">{pendingEditData.manager}</span></>
                                                            )}
                                                        </div>
                                                    </div>
                                                    {/* Contact */}
                                                    <div className="Properties-edit-diff-card">
                                                        <label>CONTACT NUMBER</label>
                                                        <div className="Properties-edit-diff-values">
                                                            <span className="Properties-edit-old">{selectedProperty.contactNumber}</span>
                                                            {pendingEditData.contactNumber && pendingEditData.contactNumber !== selectedProperty.contactNumber && (
                                                                <><span className="Properties-edit-arrow">→</span><span className="Properties-edit-new">{pendingEditData.contactNumber}</span></>
                                                            )}
                                                        </div>
                                                    </div>
                                                    {/* Units */}
                                                    <div className="Properties-edit-diff-card">
                                                        <label>TOTAL UNITS</label>
                                                        <div className="Properties-edit-diff-values">
                                                            <span className="Properties-edit-old">{selectedProperty.units}</span>
                                                            {pendingEditData.units && String(pendingEditData.units) !== String(selectedProperty.units) && (
                                                                <><span className="Properties-edit-arrow">→</span><span className="Properties-edit-new">{pendingEditData.units}</span></>
                                                            )}
                                                        </div>
                                                    </div>
                                                    {/* Location */}
                                                    <div className="Properties-edit-diff-card" style={{ gridColumn: '1 / -1' }}>
                                                        <label>LOCATION</label>
                                                        <div className="Properties-edit-diff-values">
                                                            <span className="Properties-edit-old">
                                                                {[selectedProperty.address?.area || selectedProperty.colonyArea, selectedProperty.city, selectedProperty.state].filter(Boolean).join(', ')}
                                                            </span>
                                                            {pendingEditData.address && (
                                                                (() => {
                                                                    const newAddr = [pendingEditData.address?.area || pendingEditData.colonyArea, pendingEditData.city, pendingEditData.state].filter(Boolean).join(', ');
                                                                    const oldAddr = [selectedProperty.address?.area || selectedProperty.colonyArea, selectedProperty.city, selectedProperty.state].filter(Boolean).join(', ');
                                                                    return newAddr !== oldAddr ? (
                                                                        <><span className="Properties-edit-arrow">→</span><span className="Properties-edit-new">{newAddr}</span></>
                                                                    ) : null;
                                                                })()
                                                            )}
                                                        </div>
                                                    </div>
                                                    {/* Features */}
                                                    {pendingEditData.features && Object.entries(pendingEditData.features).filter(([_, v]) => v && v !== '').map(([k, v]) => {
                                                        const oldVal = selectedProperty.features?.[k];
                                                        return (
                                                            <div key={k} className="Properties-edit-diff-card">
                                                                <label>{k.replace(/([A-Z])/g, ' $1').toUpperCase().trim()}</label>
                                                                <div className="Properties-edit-diff-values">
                                                                    <span className="Properties-edit-old">{oldVal || '—'}</span>
                                                                    {String(v) !== String(oldVal || '') && (
                                                                        <><span className="Properties-edit-arrow">→</span><span className="Properties-edit-new">{v}</span></>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        ) : (
                                            <div style={{ padding: '14px 18px', background: '#fffbeb', borderRadius: 14, border: '1px solid #fde68a', color: '#92400e', fontSize: 13 }}>
                                                Edit request found but details could not be loaded.
                                            </div>
                                        )}
                                    </section>
                                )}

                                <section className="Properties-p-modal-section">
                                    <div className="Properties-p-modal-section-header">
                                        <Building2 size={15} />
                                        {selectedProperty.editStatus === 'Pending Approval' ? 'Current Registration Details' : 'Registration Overview'}
                                    </div>
                                    <div className="Properties-p-modal-info-grid">
                                        <div className="Properties-p-modal-data-card">
                                            <label>PROPERTY NAME</label>
                                            <p>{selectedProperty.name}</p>
                                        </div>
                                        <div className="Properties-p-modal-data-card">
                                            <label>MANAGED BY</label>
                                            <p>{selectedProperty.manager || 'Not Assigned'}</p>
                                        </div>
                                        <div className="Properties-p-modal-data-card">
                                            <label>PROPERTY TYPE</label>
                                            <p className="Properties-p-modal-accent-text">{selectedProperty.type}</p>
                                        </div>
                                        <div className={`Properties-p-modal-data-card Properties-p-modal-commission-box ${commissionError ? 'Properties-error' : (commission === '' ? 'Properties-pending' : 'Properties-valid')}`}>
                                            <label>ADMIN COMMISSION (%)</label>
                                            <div className="Properties-p-modal-input-group">
                                                <input
                                                    type="number"
                                                    placeholder={globalDefaultCommission !== null ? `Default: ${globalDefaultCommission}` : '0'}
                                                    value={commission}
                                                    onChange={(e) => { setCommission(e.target.value); setCommissionError(''); }}
                                                />
                                                <span className="Properties-p-modal-symbol">%</span>
                                            </div>
                                            {commissionError && <span className="Properties-p-modal-error-msg">{commissionError}</span>}
                                        </div>
                                    </div>
                                </section>

                                <section className="Properties-p-modal-section">
                                    <div className="Properties-p-modal-section-header">
                                        <MapPin size={15} />
                                        Physical Location
                                    </div>
                                    <div className="Properties-p-modal-address-hero">
                                        <div className="Properties-p-modal-address-text">
                                            <h4>Verified Property Address</h4>
                                            <p>{selectedProperty.colonyArea || selectedProperty.address?.area || ''}, {selectedProperty.city}, {selectedProperty.state || ''}</p>
                                        </div>
                                        <a
                                            href={selectedProperty.googleMapsLink || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(selectedProperty.name + ' ' + selectedProperty.city)}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="Properties-p-modal-map-link"
                                        >
                                            <Globe size={18} />
                                            View on Maps
                                        </a>
                                    </div>
                                </section>

                                {selectedProperty.propertyImages && selectedProperty.propertyImages.length > 0 && (
                                    <section className="Properties-p-modal-section">
                                        <div className="Properties-p-modal-section-header">Property Gallery</div>
                                        <div className="Properties-p-modal-gallery">
                                            {selectedProperty.propertyImages.map((img, i) => (
                                                <img key={i} src={img} alt="Preview" className="Properties-p-modal-gallery-item" />
                                            ))}
                                        </div>
                                    </section>
                                )}
                            </div>

                            <div className="Properties-p-modal-content-right">
                                <section className="Properties-p-modal-section">
                                    <div className="Properties-p-modal-section-header">Point of Contact</div>
                                    <div className="Properties-p-modal-contact-stack">
                                        <div className="Properties-p-modal-contact-card">
                                            <div className="Properties-p-modal-icon-disc"><Phone size={18} /></div>
                                            <div className="Properties-p-modal-stat-box">
                                                <label>DIRECT LINE</label>
                                                <span>{selectedProperty.contactNumber}</span>
                                            </div>
                                        </div>
                                        <div className="Properties-p-modal-contact-card">
                                            <div className="Properties-p-modal-icon-disc"><Mail size={18} /></div>
                                            <div className="Properties-p-modal-stat-box">
                                                <label>EMAIL ADDRESS</label>
                                                <span>{selectedProperty.email}</span>
                                            </div>
                                        </div>
                                    </div>
                                </section>

                                <section className="Properties-p-modal-section">
                                    <div className="Properties-p-modal-section-header">
                                        Property Specs
                                        {pendingEditData && (
                                            <span style={{ marginLeft: 8, fontSize: 10, background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a', padding: '2px 8px', borderRadius: 6, fontWeight: 800 }}>
                                                PROPOSED VALUES
                                            </span>
                                        )}
                                    </div>
                                    <div className="Properties-p-modal-specs-grid">
                                        {/* Units — show proposed if available */}
                                        <div className="Properties-p-modal-spec-item" style={pendingEditData && String(pendingEditData.units) !== String(selectedProperty.units) ? { border: '1.5px solid #fde68a', background: '#fffbeb' } : {}}>
                                            <label>UNITS</label>
                                            <p>
                                                {pendingEditData && String(pendingEditData.units) !== String(selectedProperty.units) ? (
                                                    <><s style={{ color: '#94a3b8', fontSize: 13 }}>{selectedProperty.units}</s> → <strong style={{ color: '#15803d' }}>{pendingEditData.units}</strong></>
                                                ) : (
                                                    pendingEditData ? pendingEditData.units || selectedProperty.units : selectedProperty.units
                                                )}
                                            </p>
                                        </div>
                                        {/* Features — show proposed features if pending edit, else show current. Always exclude roomType */}
                                        {(() => {
                                            const specsSource = pendingEditData?.features || selectedProperty.features;
                                            if (!specsSource) return null;
                                            const EXCLUDED_KEYS = ['roomType'];
                                            return Object.entries(specsSource)
                                                .filter(([k, v]) => v && v !== '' && !EXCLUDED_KEYS.includes(k))
                                                .map(([k, v]) => {
                                                    const oldVal = selectedProperty.features?.[k];
                                                    const isChanged = pendingEditData && String(v) !== String(oldVal || '');
                                                    return (
                                                        <div key={k} className="Properties-p-modal-spec-item"
                                                            style={isChanged ? { border: '1.5px solid #fde68a', background: '#fffbeb' } : {}}>
                                                            <label>{k.replace(/([A-Z])/g, ' $1').toUpperCase().trim()}</label>
                                                            <p>
                                                                {isChanged ? (
                                                                    <><s style={{ color: '#94a3b8', fontSize: 13 }}>{oldVal || '—'}</s> → <strong style={{ color: '#15803d' }}>{v}</strong></>
                                                                ) : v}
                                                            </p>
                                                        </div>
                                                    );
                                                });
                                        })()}
                                    </div>
                                </section>
                            </div>
                        </div>

                        <div className="Properties-p-modal-footer">
                            <button className="Properties-p-modal-btn-cancel" onClick={() => setShowModal(false)}>Close View</button>
                            <div className="Properties-p-modal-btn-group">
                                { (selectedProperty.status !== 'Rejected' || selectedProperty.editStatus === 'Pending Approval') && (
                                    <button className="Properties-p-modal-btn-deny" onClick={() => handleStatusUpdate(selectedProperty.id, 'Rejected')} disabled={isApproving}>
                                        {selectedProperty.editStatus === 'Pending Approval' ? 'Reject Changes' : 'Reject Listing'}
                                    </button>
                                )}
                                {(selectedProperty.status !== 'Approved' || selectedProperty.editStatus === 'Pending Approval') && (
                                    <button
                                        className="Properties-p-modal-btn-confirm"
                                        onClick={() => handleStatusUpdate(selectedProperty.id, 'Approved')}
                                        disabled={isApproving || (selectedProperty.status !== 'Approved' && commission === '')}
                                    >
                                        {isApproving ? 'Approving...' : (selectedProperty.editStatus === 'Pending Approval' ? 'Approve Changes' : 'Approve & List')}
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {showBookingsModal && selectedProperty && (
                <div className="Properties-modal-overlay" onClick={() => setShowBookingsModal(false)}>
                    <div className="Properties-details-modal Properties-bookings-modal" onClick={e => e.stopPropagation()}>
                        <div className="Properties-modal-header-modern">
                            <div className="Properties-header-left-group">
                                <div className="Properties-header-icon-wrapper">
                                    <ClipboardList size={24} />
                                </div>
                                <div className="Properties-header-text">
                                    <h2 className="Properties-roster-title">Property Bookings</h2>
                                    <p className="Properties-roster-subtitle">Guest roster for <strong>{selectedProperty.name}</strong></p>
                                </div>
                            </div>
                            <button className="Properties-modern-close-btn" onClick={() => setShowBookingsModal(false)}>
                                <X size={20} />
                            </button>
                        </div>

                        <div className="Properties-modal-body-modern">
                            {loadingBookings ? (
                                <div className="Properties-loading-state">
                                    <div className="Properties-spinner"></div>
                                    <span>Retrieving guest list...</span>
                                </div>
                            ) : propertyBookings.length > 0 ? (
                                <div className="Properties-bookings-table-wrapper">
                                    <table className="Properties-properties-table">
                                        <thead>
                                            <tr>
                                                <th>Customer Name</th>
                                                <th>Check-in/Out</th>
                                                <th>Units/Guests</th>
                                                <th>Amount Paid</th>
                                                <th>Status</th>
                                                <th>Date Booked</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {propertyBookings.map(booking => (
                                                <tr key={booking.id}>
                                                    <td>
                                                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                                                            <span style={{ fontWeight: 700, color: '#1e293b' }}>{booking.userName || 'Unknown Guest'}</span>
                                                            <span style={{ fontSize: '11px', color: '#64748b' }}>{booking.userEmail}</span>
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                                                            <Clock size={12} color="#94a3b8" />
                                                            <span>{booking.checkIn && booking.checkOut ? `${booking.checkIn} → ${booking.checkOut}` : 'N/A'}</span>
                                                        </div>
                                                    </td>
                                                    <td style={{ textAlign: 'center' }}>
                                                        <span className="Properties-badge-type">{booking.roomType || booking.unitType || 'Unit'} ({booking.guests || 1} Guests)</span>
                                                    </td>
                                                    <td>
                                                        <div style={{ fontWeight: 700, color: '#45A194', display: 'flex', alignItems: 'center' }}>
                                                            <IndianRupee size={14} />
                                                            <span>{booking.advance || booking.paidAmount || booking.totalAmount || 0}</span>
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <span className={`Properties-modern-badge Properties-${booking.status?.toLowerCase().replace(' ', '-') || 'pending'}`} style={{ fontSize: '10px', padding: '4px 8px' }}>
                                                            {booking.status || 'Pending'}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        <span style={{ fontSize: '12px', color: '#64748b' }}>
                                                            {booking.createdAt ? new Date(booking.createdAt).toLocaleDateString() : 'N/A'}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div className="Properties-empty-state">
                                    <Users size={48} className="Properties-empty-icon" />
                                    <p>No active bookings found for this property.</p>
                                </div>
                            )}
                        </div>

                        <div className="Properties-premium-footer">
                            <div className="Properties-bookings-count">
                                Total <strong>{propertyBookings.length}</strong> bookings discovered
                            </div>
                            <button className="Properties-modern-btn Properties-close" onClick={() => setShowBookingsModal(false)}>Close Roster</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};


export default Properties;
