import React, { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../../firebase';
import {
    Users, Search, Trash2, MapPin, Sparkles, MessageSquare,
    ExternalLink, Image as ImageIcon, ShieldCheck, Globe, X
} from 'lucide-react';
import { getDocs, where } from 'firebase/firestore';
import './RoommateMatching.css';

const RoommateMatching = () => {
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedPost, setSelectedPost] = useState(null);
    const [showPostModal, setShowPostModal] = useState(false);
    const [interestData, setInterestData] = useState({}); // { postId: [interests] }
    const [selectedInterests, setSelectedInterests] = useState([]);
    const [showInterestsModal, setShowInterestsModal] = useState(false);
    const [loadingInterests, setLoadingInterests] = useState(false);

    useEffect(() => {
        const q = query(collection(db, "roommate_requests"), orderBy("createdAt", "desc"));
        const unsubscribe = onSnapshot(q, async (snapshot) => {
            const data = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setPosts(data);
            setLoading(false);

            // Fetch interest counts for each post
            data.forEach(async (post) => {
                const intQ = query(collection(db, "chat_requests"), where("requestId", "==", post.id));
                const intSnap = await getDocs(intQ);
                const interests = intSnap.docs.map(d => ({ id: d.id, ...d.data() }));
                setInterestData(prev => ({ ...prev, [post.id]: interests }));
            });
        });
        return () => unsubscribe();
    }, []);

    const handleDelete = async (postId, postData) => {
        if (window.confirm("Are you sure you want to delete this post? This will remove all associated chat requests and notifications as well.")) {
            try {
                // 1. Delete from roommate_requests
                await deleteDoc(doc(db, "roommate_requests", postId));

                // 2. Delete from properties (the broadcasted version)
                const propSearchQuery = query(collection(db, "properties"), where("originalId", "==", postId));
                const propSnap = await getDocs(propSearchQuery);
                const propDeletions = propSnap.docs.map(item => deleteDoc(doc(db, "properties", item.id)));
                await Promise.all(propDeletions);

                // 3. Cascade Cleanup: Delete all associated chat_requests
                const chatReqQuery = query(collection(db, "chat_requests"), where("requestId", "==", postId));
                const chatReqSnap = await getDocs(chatReqQuery);
                const chatReqDeletions = chatReqSnap.docs.map(item => deleteDoc(doc(db, "chat_requests", item.id)));
                await Promise.all(chatReqDeletions);

                // 4. Cleanup: Notifications
                const notifQuery = query(collection(db, "notifications"), where("type", "==", "roommate_request"));
                const notifSnap = await getDocs(notifQuery);
                const relevantNotifs = notifSnap.docs.filter(d => d.data().message?.includes(postData.propertyName));
                const notifDeletions = relevantNotifs.map(item => deleteDoc(doc(db, "notifications", item.id)));
                await Promise.all(notifDeletions);

                alert("Post and all associated data deleted successfully.");
            } catch (err) {
                console.error("Delete Error:", err);
                alert("Failed to delete post.");
            }
        }
    };

    const filteredPosts = posts.filter(post =>
        (post.userName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (post.location || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (post.propertyName || '').toLowerCase().includes(searchTerm.toLowerCase())
    );

    const handleViewPost = (post) => {
        setSelectedPost(post);
        setShowPostModal(true);
    };

    const handleShowInterests = (postId) => {
        setSelectedInterests(interestData[postId] || []);
        setShowInterestsModal(true);
    };

    return (
        <div className="RoommateMatching-admin-page RoommateMatching-roommate-admin">
            <header className="RoommateMatching-page-header">
                <div className="RoommateMatching-header-info">
                    <h1>Roommate Matching Management</h1>
                    <p>Overview of all user residency network posts.</p>
                </div>
            </header>

            <div className="RoommateMatching-controls-bar RoommateMatching-glass-card">
                <div className="RoommateMatching-search-box">
                    <Search size={18} />
                    <input
                        type="text"
                        placeholder="Search posts..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <div className="RoommateMatching-stats-pill">
                    <Users size={16} />
                    <span>{posts.length} Active Posts</span>
                </div>
            </div>

            <div className="RoommateMatching-posts-table-wrapper RoommateMatching-glass-card">
                <table className="RoommateMatching-admin-table RoommateMatching-desktop-only">
                    <thead>
                        <tr>
                            <th>User</th>
                            <th>Property & Location</th>
                            <th>Sharing & Rent</th>
                            <th>Interests</th>
                            <th>Posted On</th>
                            <th className="RoommateMatching-text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan="6" className="RoommateMatching-loading-cell">Loading requests...</td></tr>
                        ) : filteredPosts.length === 0 ? (
                            <tr><td colSpan="6" className="RoommateMatching-empty-cell">No matching requests found.</td></tr>
                        ) : filteredPosts.map((post) => (
                            <tr key={post.id} className="RoommateMatching-post-row">
                                <td className="RoommateMatching-user-cell">
                                    <div className="RoommateMatching-user-profile">
                                        <div className="RoommateMatching-avatar-small">
                                            {post.userName?.charAt(0) || 'U'}
                                        </div>
                                        <div className="RoommateMatching-user-details">
                                            <span className="RoommateMatching-name">{post.userName}</span>
                                            <span className="RoommateMatching-email">{post.userEmail}</span>
                                        </div>
                                    </div>
                                </td>
                                <td>
                                    <div className="RoommateMatching-prop-info">
                                        <div className="RoommateMatching-prop-type-tag">
                                            {post.isExternal ? (
                                                <span className="RoommateMatching-badge RoommateMatching-external"><Globe size={10} /> External</span>
                                            ) : (
                                                <span className="RoommateMatching-badge RoommateMatching-internal"><ShieldCheck size={10} /> StayZen Resident</span>
                                            )}
                                        </div>
                                        <span className="RoommateMatching-prop-name">@{post.propertyName}</span>
                                        <div className="RoommateMatching-location-info">
                                            <MapPin size={12} />
                                            <span>{post.location}</span>
                                        </div>
                                    </div>
                                </td>
                                <td>
                                    <div className="RoommateMatching-rent-badge">
                                        <span className="RoommateMatching-sharing">{post.sharingType}</span>
                                        <span className="RoommateMatching-price">{post.rent}</span>
                                    </div>
                                </td>
                                <td>
                                    <button 
                                        className={`RoommateMatching-interest-pill ${(interestData[post.id]?.length || 0) > 0 ? 'active' : ''}`}
                                        onClick={() => handleShowInterests(post.id)}
                                    >
                                        <MessageSquare size={14} />
                                        <span>{interestData[post.id]?.length || 0} Interested</span>
                                    </button>
                                </td>
                                <td>
                                    <span className="RoommateMatching-date-text">
                                        {new Date(post.createdAt).toLocaleDateString()}
                                    </span>
                                </td>
                                <td className="RoommateMatching-text-right">
                                    <div className="RoommateMatching-action-buttons">
                                        <button className="RoommateMatching-view-btn" onClick={() => handleViewPost(post)} title="View Full Details">
                                            <ExternalLink size={16} />
                                        </button>
                                        <button className="RoommateMatching-del-btn" onClick={() => handleDelete(post.id, post)} title="Delete Post">
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                {/* Mobile Card View */}
                <div className="RoommateMatching-mobile-only RoommateMatching-cards-grid">
                    {loading ? (
                        <div className="RoommateMatching-loading-cell">Loading requests...</div>
                    ) : filteredPosts.length === 0 ? (
                        <div className="RoommateMatching-empty-cell">No matching requests found.</div>
                    ) : filteredPosts.map((post) => (
                        <div key={post.id} className="RoommateMatching-mobile-post-card">
                            <div className="RoommateMatching-card-header">
                                <div className="RoommateMatching-user-profile">
                                    <div className="RoommateMatching-avatar-small">
                                        {post.userName?.charAt(0) || 'U'}
                                    </div>
                                    <div className="RoommateMatching-user-details">
                                        <span className="RoommateMatching-name">{post.userName}</span>
                                        <span className="RoommateMatching-date-text">{new Date(post.createdAt).toLocaleDateString()}</span>
                                    </div>
                                </div>
                                <div className="RoommateMatching-action-buttons">
                                    <button className="RoommateMatching-view-btn" onClick={() => handleViewPost(post)}>
                                        <ExternalLink size={14} />
                                    </button>
                                    <button className="RoommateMatching-del-btn" onClick={() => handleDelete(post.id, post)}>
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                            </div>
                            
                            <div className="RoommateMatching-card-body">
                                <div className="RoommateMatching-prop-info">
                                    <span className="RoommateMatching-prop-name">@{post.propertyName}</span>
                                    <div className="RoommateMatching-location-info">
                                        <MapPin size={12} />
                                        <span>{post.location}</span>
                                    </div>
                                </div>
                                <div className="RoommateMatching-price-tag">
                                    <span>{post.sharingType}</span>
                                    <span className="RoommateMatching-price">{post.rent}</span>
                                </div>
                            </div>

                            <div className="RoommateMatching-card-footer">
                                <button 
                                    className={`RoommateMatching-interest-pill ${(interestData[post.id]?.length || 0) > 0 ? 'active' : ''}`}
                                    onClick={() => handleShowInterests(post.id)}
                                >
                                    <MessageSquare size={14} />
                                    <span>{interestData[post.id]?.length || 0} Members Interested</span>
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Post Details Modal */}
            {showPostModal && selectedPost && (
                <div className="RoommateMatching-modal-overlay" onClick={() => setShowPostModal(false)}>
                    <div className="RoommateMatching-modal-content" onClick={e => e.stopPropagation()}>
                        <div className="RoommateMatching-modal-header">
                            <div className="RoommateMatching-modal-title">
                                <ImageIcon size={20} />
                                <div>
                                    <h3>Post Details</h3>
                                    <p>Broadcast ID: #{selectedPost.id.substring(0,8)}</p>
                                </div>
                            </div>
                            <button className="RoommateMatching-close-btn" onClick={() => setShowPostModal(false)}><X size={24} /></button>
                        </div>
                        <div className="RoommateMatching-modal-body">
                            <div className="RoommateMatching-poster-card">
                                <div className="RoommateMatching-avatar-large">
                                    {selectedPost.userName?.charAt(0) || 'U'}
                                </div>
                                <div className="RoommateMatching-poster-info">
                                    <h4>{selectedPost.userName}</h4>
                                    <p>{selectedPost.userEmail}</p>
                                    <div className="RoommateMatching-poster-meta">
                                        <span className="RoommateMatching-meta-tag">{selectedPost.posterGender}</span>
                                        <span className="RoommateMatching-meta-tag">{selectedPost.posterOccupation}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="RoommateMatching-post-details">
                                <div className="RoommateMatching-detail-section">
                                    <label>Property & Location</label>
                                    <p><strong>{selectedPost.propertyName}</strong> • {selectedPost.location}</p>
                                </div>
                                <div className="RoommateMatching-detail-section">
                                    <label>Stay Configuration</label>
                                    <p>{selectedPost.sharingType} • {selectedPost.rent}</p>
                                </div>
                                <div className="RoommateMatching-detail-section">
                                    <label>Roommate Preference</label>
                                    <p>Prefers: {selectedPost.preferredGender} roommate</p>
                                </div>
                                <div className="RoommateMatching-detail-section">
                                    <label>Description & Amenities</label>
                                    <p>{selectedPost.description || 'No description provided.'}</p>
                                    <div className="RoommateMatching-amenities-list">
                                        {selectedPost.amenities?.split(',').map((a, i) => (
                                            <span key={i} className="RoommateMatching-amenity-chip">{a.trim()}</span>
                                        ))}
                                    </div>
                                </div>
                                {selectedPost.propertyImages?.length > 0 && (
                                    <div className="RoommateMatching-image-gallery">
                                        {selectedPost.propertyImages.map((img, i) => (
                                            <img key={i} src={img} alt="Property" />
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Interests Modal */}
            {showInterestsModal && (
                <div className="RoommateMatching-modal-overlay" onClick={() => setShowInterestsModal(false)}>
                    <div className="RoommateMatching-modal-content" style={{ maxWidth: '500px' }} onClick={e => e.stopPropagation()}>
                        <div className="RoommateMatching-modal-header">
                            <div className="RoommateMatching-modal-title">
                                <Users size={20} />
                                <div>
                                    <h3>Interested Members</h3>
                                    <p>{selectedInterests.length} people requested to connect</p>
                                </div>
                            </div>
                            <button className="RoommateMatching-close-btn" onClick={() => setShowInterestsModal(false)}><X size={24} /></button>
                        </div>
                        <div className="RoommateMatching-modal-body">
                            <div className="RoommateMatching-interests-list">
                                {selectedInterests.length > 0 ? (
                                    selectedInterests.map((int) => (
                                        <div key={int.id} className="RoommateMatching-interest-row">
                                            <div className="RoommateMatching-user-profile">
                                                <div className="RoommateMatching-avatar-small">
                                                    {int.senderName?.charAt(0).toUpperCase() || 'U'}
                                                </div>
                                                <div className="RoommateMatching-user-details">
                                                    <span className="RoommateMatching-name">{int.senderName}</span>
                                                    <span className={`RoommateMatching-status RoommateMatching-status-${int.status}`}>{int.status}</span>
                                                </div>
                                            </div>
                                            <div className="RoommateMatching-interest-date">
                                                {new Date(int.createdAt).toLocaleDateString()}
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <p className="RoommateMatching-empty-msg">No one has shown interest yet.</p>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default RoommateMatching;
