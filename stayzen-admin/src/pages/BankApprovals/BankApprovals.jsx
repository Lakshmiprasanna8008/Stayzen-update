import React, { useState, useEffect } from 'react';
import { db } from '../../firebase';
import { collection, query, where, onSnapshot, doc, updateDoc, getDoc } from 'firebase/firestore';
import { CheckCircle, XCircle, Clock, Search, ExternalLink, Landmark } from 'lucide-react';
import './BankApprovals.css';

const BankApprovals = () => {
    const [approvals, setApprovals] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [actionLoading, setActionLoading] = useState(null);
    const [activeTab, setActiveTab] = useState('Pending');

    useEffect(() => {
        const q = collection(db, 'bank');

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setApprovals(data);
            setLoading(false);
        });

        return () => unsubscribe();
    }, []);

    const handleApprove = async (approval) => {
        if (!window.confirm(`Are you sure you want to approve bank details for ${approval.accountHolderName}?`)) return;
        
        setActionLoading(approval.id);
        const CLOUD_FUNCTION_URL = import.meta.env.VITE_CREATE_ACCOUNT_URL || "https://createrazorpayaccount-oesugqjthq-el.a.run.app";

        try {
            const response = await fetch(CLOUD_FUNCTION_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    userId: approval.id,
                    accountHolderName: approval.accountHolderName,
                    accountNumber: approval.accountNumber,
                    ifscCode: approval.ifscCode,
                    bankName: approval.bankName,
                    panNumber: approval.panNumber || '',
                    aadhaarNumber: approval.aadhaarNumber || ''
                })
            });

            if (response.ok) {
                const result = await response.json();
                alert(`✅ Successfully linked! Razorpay Account ID: ${result.razorpayAccountId}`);
            } else {
                let errorMsg = "Verification failed";
                try {
                    const errData = await response.json();
                    errorMsg = errData.details || errData.error || errorMsg;
                } catch (e) {
                    errorMsg = `Server error (${response.status}). Please ensure Cloud Functions are deployed.`;
                }
                throw new Error(errorMsg);
            }
        } catch (error) {
            console.error("Approval flow failed:", error);
            alert(`⚠️ Error: ${error.message}`);
        } finally {
            setActionLoading(null);
        }
    };

    const handleManualLink = async (approval) => {
        const accountId = window.prompt(`Enter the Razorpay Account ID for ${approval.accountHolderName} (e.g., acc_XXXXXXX):`);
        
        if (!accountId) return;

        setActionLoading(approval.id);
        try {
            await updateDoc(doc(db, 'bank', approval.id), {
                razorpayAccountId: accountId.trim(),
                onboardingStatus: 'Linked',
                verified: true,
                updatedAt: new Date().toISOString()
            });
            alert('✅ Success: Bank details linked manually!');
        } catch (error) {
            console.error("Manual link failed:", error);
            alert('⚠️ Failed to save account ID.');
        } finally {
            setActionLoading(null);
        }
    };

    const handleReject = async (approval) => {
        if (!window.confirm(`Are you sure you want to REJECT bank details for ${approval.accountHolderName}? If already linked, this will remove the link.`)) return;
        
        setActionLoading(approval.id);
        try {
            await updateDoc(doc(db, 'bank', approval.id), {
                onboardingStatus: 'Rejected',
                verified: false,
                razorpayAccountId: null,
                updatedAt: new Date().toISOString()
            });
            alert('Bank details rejected and link removed.');
        } catch (error) {
            console.error("Reject failed:", error);
            alert('Failed to update status.');
        } finally {
            setActionLoading(null);
        }
    };

    const filteredApprovals = approvals.filter(item => {
        const matchesSearch = (
            item.accountHolderName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            item.bankName?.toLowerCase().includes(searchQuery.toLowerCase())
        );
        
        const status = item.onboardingStatus || 'Pending';
        if (activeTab === 'Pending') return status === 'Pending' && matchesSearch;
        if (activeTab === 'Approved') return status === 'Linked' && matchesSearch;
        if (activeTab === 'Rejected') return status === 'Rejected' && matchesSearch;
        return matchesSearch;
    });

    return (
        <div className="BankApprovals-bank-approvals-container">
            <div className="BankApprovals-page-header">
                <div className="BankApprovals-header-left">
                    <div className="BankApprovals-header-icon-box"><Landmark size={24} /></div>
                    <div>
                        <h1>Bank Detail Approvals</h1>
                        <p>Verify and link vendor bank accounts for automated payouts.</p>
                    </div>
                </div>

                <div className="BankApprovals-header-actions">
                    <div className="BankApprovals-search-box">
                        <Search size={18} />
                        <input
                            type="text"
                            placeholder="Search by vendor name or bank..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                </div>
            </div>

            <div className="BankApprovals-approval-tabs">
                {['Pending', 'Approved', 'Rejected'].map(tab => (
                    <button
                        key={tab}
                        className={`BankApprovals-tab-btn ${activeTab === tab ? 'BankApprovals-active' : ''}`}
                        onClick={() => setActiveTab(tab)}
                    >
                        {tab}
                        <span className="BankApprovals-count-badge">
                            {tab === 'Pending' ? approvals.filter(a => (a.onboardingStatus || 'Pending') === 'Pending').length :
                             tab === 'Approved' ? approvals.filter(a => a.onboardingStatus === 'Linked').length :
                             approvals.filter(a => a.onboardingStatus === 'Rejected').length}
                        </span>
                    </button>
                ))}
            </div>

            <div className="BankApprovals-approvals-table-card">
                <div className="BankApprovals-table-responsive">
                    <table className="BankApprovals-approvals-table">
                        <thead>
                            <tr>
                                <th>Vendor Details</th>
                                <th>Bank Account Info</th>
                                <th>IFSC & Branch</th>
                                <th>KYC Documents</th>
                                <th>Status</th>
                                <th className="BankApprovals-text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan="5" className="BankApprovals-loading-state">Loading bank details...</td>
                                </tr>
                            ) : filteredApprovals.length > 0 ? (
                                filteredApprovals.map((approval) => (
                                    <tr key={approval.id}>
                                        <td>
                                            <div className="BankApprovals-vendor-cell">
                                                <span className="BankApprovals-v-name">{approval.accountHolderName}</span>
                                                <span className="BankApprovals-v-id">ID: {approval.id.substring(0, 8)}...</span>
                                            </div>
                                        </td>
                                        <td>
                                            <div className="BankApprovals-bank-cell">
                                                <span className="BankApprovals-b-name">{approval.bankName}</span>
                                                <span className="BankApprovals-b-acc">Acc: {approval.accountNumber}</span>
                                            </div>
                                        </td>
                                        <td>
                                            <div className="BankApprovals-ifsc-cell">
                                                <span className="BankApprovals-i-code">{approval.ifscCode}</span>
                                            </div>
                                        </td>
                                        <td>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                                <div style={{ fontSize: '12px' }}>
                                                    <span style={{ fontWeight: 700, color: '#64748b' }}>PAN: </span>
                                                    <span style={{ color: approval.panNumber ? '#0f172a' : '#ef4444' }}>
                                                        {approval.panNumber || 'Not submitted'}
                                                    </span>
                                                </div>
                                                <div style={{ fontSize: '12px' }}>
                                                    <span style={{ fontWeight: 700, color: '#64748b' }}>Aadhaar: </span>
                                                    <span style={{ color: approval.aadhaarNumber ? '#0f172a' : '#ef4444' }}>
                                                        {approval.aadhaarNumber ? `XXXX XXXX ${approval.aadhaarNumber.slice(-4)}` : 'Not submitted'}
                                                    </span>
                                                </div>
                                                <div style={{ display: 'flex', gap: '6px' }}>
                                                    {approval.panImageUrl && (
                                                        <a href={approval.panImageUrl} target="_blank" rel="noreferrer"
                                                            style={{ fontSize: '11px', color: '#1aa79c', fontWeight: 700, textDecoration: 'none' }}>
                                                            View PAN ↗
                                                        </a>
                                                    )}
                                                    {approval.aadhaarImageUrl && (
                                                        <a href={approval.aadhaarImageUrl} target="_blank" rel="noreferrer"
                                                            style={{ fontSize: '11px', color: '#1aa79c', fontWeight: 700, textDecoration: 'none' }}>
                                                            View Aadhaar ↗
                                                        </a>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td>
                                            <span className={`BankApprovals-status-pill ${approval.verified ? 'BankApprovals-verified' : (approval.onboardingStatus?.toLowerCase() || 'pending')}`}>
                                                {approval.verified ? <><CheckCircle size={12} /> Linked</> :
                                                    approval.onboardingStatus === 'Rejected' ? <><XCircle size={12} /> Rejected</> :
                                                        <><Clock size={12} /> Pending</>}
                                            </span>
                                        </td>
                                        <td className="BankApprovals-text-right">
                                            <div className="BankApprovals-action-buttons">
                                                {!approval.verified && approval.onboardingStatus !== 'Rejected' ? (
                                                    <>
                                                        <button
                                                            className={`BankApprovals-btn-approve ${actionLoading === approval.id ? 'BankApprovals-loading' : ''}`}
                                                            onClick={() => handleApprove(approval)}
                                                            disabled={actionLoading === approval.id}
                                                        >
                                                            {actionLoading === approval.id ? 'Processing...' : 'Verify & Link'}
                                                        </button>
                                                        <button
                                                            className="BankApprovals-btn-manual"
                                                            onClick={() => handleManualLink(approval)}
                                                            title="Manually link Account ID"
                                                        >
                                                            Link ID
                                                        </button>
                                                        <button
                                                            className="BankApprovals-btn-reject"
                                                            onClick={() => handleReject(approval)}
                                                        >
                                                            Reject
                                                        </button>
                                                    </>
                                                ) : (
                                                    <div className="BankApprovals-completed-actions">
                                                        <span className="BankApprovals-completed-text">
                                                            {approval.razorpayAccountId ? `RZP: ${approval.razorpayAccountId}` : 'No further action'}
                                                        </span>
                                                        {approval.onboardingStatus !== 'Rejected' && (
                                                            <button
                                                                className="BankApprovals-btn-reject-small"
                                                                onClick={() => handleReject(approval)}
                                                                disabled={actionLoading === approval.id}
                                                                title="Reject this approval"
                                                            >
                                                                <XCircle size={16} />
                                                            </button>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="5" className="BankApprovals-empty-state">
                                        <div className="BankApprovals-empty-content">
                                            <Landmark size={48} />
                                            <p>No bank details found for this category.</p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default BankApprovals;
