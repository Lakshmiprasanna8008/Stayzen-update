import React, { useState, useEffect } from 'react';
import './Users.css';
import { db } from '../../firebase';
import { collection, query, orderBy, doc, updateDoc, deleteDoc, getDocs, limit, startAfter } from 'firebase/firestore';
import { ShieldCheck, ShieldOff, UserCheck, UserX, Landmark, Trash2 } from 'lucide-react';

const Users = () => {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterRole, setFilterRole] = useState('all');

    const [lastDoc, setLastDoc] = useState(null);
    const [hasMore, setHasMore] = useState(true);
    const [isMoreLoading, setIsMoreLoading] = useState(false);
    const BATCH_SIZE = 15;

    useEffect(() => {
        const fetchInitialUsers = async () => {
            setLoading(true);
            try {
                const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(BATCH_SIZE));
                const snapshot = await getDocs(q);
                const userList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setUsers(userList);
                setLastDoc(snapshot.docs[snapshot.docs.length - 1]);
                if (snapshot.docs.length < BATCH_SIZE) setHasMore(false);
            } catch (error) {
                console.error("Error fetching users:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchInitialUsers();
    }, []);

    const fetchMoreUsers = async () => {
        if (!hasMore || isMoreLoading) return;
        setIsMoreLoading(true);
        try {
            const q = query(
                collection(db, 'users'),
                orderBy('createdAt', 'desc'),
                startAfter(lastDoc),
                limit(BATCH_SIZE)
            );
            const snapshot = await getDocs(q);
            const newList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            if (newList.length > 0) {
                setUsers(prev => [...prev, ...newList]);
                setLastDoc(snapshot.docs[snapshot.docs.length - 1]);
            }
            if (snapshot.docs.length < BATCH_SIZE) setHasMore(false);
        } catch (error) {
            console.error("Load more error:", error);
        } finally {
            setIsMoreLoading(false);
        }
    };

    const filteredUsers = users.filter(user => {
        const matchesSearch = (user.fullName || user.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (user.email || '').toLowerCase().includes(searchTerm.toLowerCase());

        let matchesFilter = filterRole === 'all';
        if (filterRole === 'Pending') matchesFilter = user.status === 'Pending';
        else if (filterRole === 'manager') matchesFilter = user.role === 'manager';
        else if (filterRole === 'user') matchesFilter = user.role === 'user';

        return matchesSearch && matchesFilter;
    });

    const [selectedBankUser, setSelectedBankUser] = useState(null);

    const handleVerifyBank = async (userId) => {
        try {
            await updateDoc(doc(db, 'users', userId), {
                'bankDetails.verified': true,
                'bankDetails.verifiedAt': new Date().toISOString()
            });
            setSelectedBankUser(null);
        } catch (error) {
            console.error("Error verifying bank:", error);
        }
    };

    const handleToggleManager = async (user) => {
        const newRole = user.role === 'manager' ? 'user' : 'manager';
        try {
            await updateDoc(doc(db, 'users', user.id), { role: newRole });
            setUsers(users.map(u => u.id === user.id ? { ...u, role: newRole } : u));
        } catch (error) {
            console.error("Error updating role:", error);
        }
    };

    const handleToggleStatus = async (user) => {
        const newStatus = user.status === 'Approved' ? 'Pending' : 'Approved';
        try {
            await updateDoc(doc(db, 'users', user.id), { status: newStatus });
            setUsers(users.map(u => u.id === user.id ? { ...u, status: newStatus } : u));
        } catch (error) {
            console.error("Error updating status:", error);
        }
    };

    const handleDeleteUser = async (userId) => {
        if (!window.confirm("Purge this user record permanently?")) return;
        try {
            await deleteDoc(doc(db, 'users', userId));
            setUsers(users.filter(u => u.id !== userId));
        } catch (error) {
            console.error("Error deleting user:", error);
        }
    };

    return (
        <div className="Users-users-admin">
            <div className="Users-page-header">
                <div className="Users-header-info">
                    <h1>Identity & Access</h1>
                    <p>Manage system actors, permissions, and financial verification status.</p>
                </div>
                <div className="Users-header-actions">
                    <div className="Users-search-box">
                        <input
                            type="text"
                            placeholder="Find user by name or email..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>
            </div>

            <div className="Users-filter-bar">
                {['all', 'manager', 'user', 'Pending'].map(f => (
                    <button
                        key={f}
                        className={`Users-filter-btn ${filterRole === f ? 'Users-active' : ''}`}
                        onClick={() => setFilterRole(f)}
                    >
                        {f.charAt(0).toUpperCase() + f.slice(1)}
                    </button>
                ))}
            </div>

            <div className="Users-users-table-card">
                <div className="Users-table-responsive">
                    <table className="Users-users-table">
                        <thead>
                            <tr>
                                <th>Actor Identity</th>
                                <th>Role</th>
                                <th>Account Status</th>
                                <th>Bank Verification</th>
                                <th className="Users-text-right">Orchestration</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td colSpan="5" className="Users-loading-cell">Synchronizing profiles...</td></tr>
                            ) : filteredUsers.length > 0 ? (
                                filteredUsers.map((user) => (
                                    <tr key={user.id}>
                                        <td>
                                            <div className="Users-user-cell">
                                                <div className="Users-u-avatar">{user.fullName?.charAt(0) || user.name?.charAt(0) || 'U'}</div>
                                                <div className="Users-u-info">
                                                    <span className="Users-u-name">{user.fullName || user.name || 'Anonymous'}</span>
                                                    <span className="Users-u-email">{user.email}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td>
                                            <span className={`Users-role-badge Users-${user.role || 'user'}`}>
                                                {user.role === 'manager' ? <ShieldCheck size={12} /> : <ShieldOff size={12} />}
                                                {user.role || 'user'}
                                            </span>
                                        </td>
                                        <td>
                                            <span className={`Users-status-badge Users-${(user.status || 'Pending').toLowerCase()}`}>
                                                {user.status || 'Pending'}
                                            </span>
                                        </td>
                                        <td>
                                            {user.bankDetails ? (
                                                <button 
                                                    className={`Users-bank-status-btn ${user.bankDetails.verified ? 'Users-verified' : 'Users-unverified'}`}
                                                    onClick={() => setSelectedBankUser(user)}
                                                >
                                                    <Landmark size={14} />
                                                    {user.bankDetails.verified ? 'Verified' : 'Review Details'}
                                                </button>
                                            ) : (
                                                <span className="Users-no-bank">Not Linked</span>
                                            )}
                                        </td>
                                        <td className="Users-text-right">
                                            <div className="Users-action-group">
                                                <button className="Users-btn-icon" onClick={() => handleToggleManager(user)} title="Toggle Role">
                                                    <ShieldCheck size={16} />
                                                </button>
                                                <button className="Users-btn-icon" onClick={() => handleToggleStatus(user)} title="Toggle Status">
                                                    {user.status === 'Approved' ? <UserX size={16} /> : <UserCheck size={16} />}
                                                </button>
                                                <button className="Users-btn-icon Users-danger" onClick={() => handleDeleteUser(user.id)} title="Purge Record">
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr><td colSpan="5" className="Users-empty-cell">No actors found matching criteria.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {hasMore && (
                    <div className="Users-load-more-wrap">
                        <button 
                            className="Users-load-more-btn" 
                            onClick={fetchMoreUsers} 
                            disabled={isMoreLoading}
                        >
                            {isMoreLoading ? 'Loading Actors...' : 'Load More Identities'}
                        </button>
                    </div>
                )}
            </div>

            {selectedBankUser && (
                <div className="Users-bank-modal-overlay">
                    <div className="Users-bank-modal">
                        <div className="Users-modal-header">
                            <h3>Financial Identity Verification</h3>
                            <button className="Users-close-modal" onClick={() => setSelectedBankUser(null)}>×</button>
                        </div>
                        <div className="Users-modal-body">
                            <div className="Users-bank-data-grid">
                                <div className="Users-data-item"><label>Account Holder</label><p>{selectedBankUser.bankDetails?.accountHolderName}</p></div>
                                <div className="Users-data-item"><label>Bank Name</label><p>{selectedBankUser.bankDetails?.bankName}</p></div>
                                <div className="Users-data-item"><label>Account Number</label><p className="Users-mono">{selectedBankUser.bankDetails?.accountNumber}</p></div>
                                <div className="Users-data-item"><label>IFSC Code</label><p className="Users-mono">{selectedBankUser.bankDetails?.ifscCode}</p></div>
                            </div>
                        </div>
                        <div className="Users-modal-footer">
                            {!selectedBankUser.bankDetails?.verified && (
                                <button className="Users-btn-verify" onClick={() => handleVerifyBank(selectedBankUser.id)}>
                                    Approve & Authenticate
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Users;
