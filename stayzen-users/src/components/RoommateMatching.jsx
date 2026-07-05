import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Users, Search, MessageSquare, Plus, X, Send, User, MapPin, Briefcase, Sparkles,
    Shield, Home, Check, Play, Clock, Camera, Image as ImageIcon, Trash2, SearchX, ExternalLink, UserX, ChevronDown, Pencil
} from 'lucide-react';
import { db, storage, auth } from '../firebase';
import { collection, addDoc, updateDoc, doc, getDocs, query, where, onSnapshot, setDoc, deleteDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import {
    subscribeToRoommateRequests,
    getRoommateRequestsPaginated,
    createRoommateRequest,
    updateRoommateRequest,
    deleteRoommateRequest,
    subscribeToMessages,
    sendMessage,
    findOrCreateChat,
    subscribeToUserBookings,
    POSTS_COLLECTION,
    triggerEmailProtocol,
    subscribeToUserFavorites,
    toggleFavorite,
    subscribeToPresence,
    updateUserPresence
} from '../services/dataService';
import PropertyCard from './shared/PropertyCard';
import './RoommateMatching.css';

export default function RoommateMatching() {
    const navigate = useNavigate();
    const location = useLocation();
    const [requests, setRequests] = useState([]);
    const [userFavorites, setUserFavorites] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [activeChat, setActiveChat] = useState(null);
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');
    const [isChatOpen, setIsChatOpen] = useState(false);
    const [activeBookings, setActiveBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [lastVisible, setLastVisible] = useState(null);
    const [isMoreLoading, setIsMoreLoading] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const [displayLimit, setDisplayLimit] = useState(8);

    const [formData, setFormData] = useState({
        bookingId: 'manual',
        propertyName: '',
        location: '',
        qualities: '',
        sharingType: '2x Sharing',
        description: '',
        rent: '',
        amenities: '',
        images: [],
        posterGender: 'Male',
        posterOccupation: '',
        preferredGender: 'Any',
        phoneNumber: '',
        realName: ''
    });

    const [uploading, setUploading] = useState(false);
    const [selectedFiles, setSelectedFiles] = useState([]);
    const [previews, setPreviews] = useState([]);
    const [activeTab, setActiveTab] = useState('browse');
    const [chatRequests, setChatRequests] = useState([]);
    const [sentRequests, setSentRequests] = useState([]);
    const [openDropdown, setOpenDropdown] = useState(null);
    const [editingRequestId, setEditingRequestId] = useState(null);
    const [friends, setFriends] = useState([]);
    const [activeChatParticipantId, setActiveChatParticipantId] = useState(null);

    useEffect(() => {
        const unsubscribe = subscribeToRoommateRequests((data, lastDoc) => {
            setRequests(data);
            setLastVisible(lastDoc);
            setLoading(false);
            if (data.length < 30) setHasMore(false);
        }, 30);

        let unsubscribeChatRequests = () => { };
        let unsubscribeSentRequests = () => { };
        let unsubscribeBookings = () => { };
        let unsubscribeFavs = () => { };

        if (auth.currentUser) {
            // Received Requests
            const receivedQ = query(
                collection(db, "chat_requests"),
                where("targetUserId", "==", auth.currentUser.uid),
                where("status", "==", "pending")
            );
            const unsubscribeReceived = onSnapshot(receivedQ, (snapshot) => {
                setChatRequests(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
            });

            // Friends (Accepted - where I am the target)
            const acceptedReceivedQ = query(
                collection(db, "chat_requests"),
                where("targetUserId", "==", auth.currentUser.uid),
                where("status", "in", ["accepted", "disconnected"])
            );
            const unsubscribeAcceptedReceived = onSnapshot(acceptedReceivedQ, (snapshot) => {
                const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data(), isTarget: true }));
                setFriends(prev => {
                    const otherFriends = prev.filter(f => !f.isTarget);
                    return [...otherFriends, ...data];
                });
            });

            // Friends (Accepted - where I am the sender)
            const acceptedSentQ = query(
                collection(db, "chat_requests"),
                where("senderId", "==", auth.currentUser.uid),
                where("status", "in", ["accepted", "disconnected"])
            );
            const unsubscribeAcceptedSent = onSnapshot(acceptedSentQ, (snapshot) => {
                const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data(), isSender: true }));
                setFriends(prev => {
                    const otherFriends = prev.filter(f => !f.isSender);
                    return [...otherFriends, ...data];
                });
            });

            unsubscribeChatRequests = () => {
                unsubscribeReceived();
                unsubscribeAcceptedReceived();
                unsubscribeAcceptedSent();
            };

            // Sent Requests (Both Pending and Accepted)
            const sentQ = query(
                collection(db, "chat_requests"),
                where("senderId", "==", auth.currentUser.uid)
            );
            unsubscribeSentRequests = onSnapshot(sentQ, (snapshot) => {
                setSentRequests(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
            });

            unsubscribeBookings = subscribeToUserBookings(auth.currentUser.uid, (data) => {
                const confirmed = data.filter(b =>
                    b.status === 'Booked' || b.status === 'Confirmed' || b.status === 'Completed'
                );
                setActiveBookings(confirmed);
            });

            unsubscribeFavs = subscribeToUserFavorites(auth.currentUser.uid, (data) => {
                const favIds = data.map(f => f.propertyId);
                setUserFavorites(favIds);
            });
        }

        return () => {
            unsubscribe();
            unsubscribeBookings();
            unsubscribeChatRequests();
            unsubscribeSentRequests();
            unsubscribeFavs();
        };
    }, []);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (openDropdown && !event.target.closest('.premium-select-container')) {
                setOpenDropdown(null);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [openDropdown]);

    useEffect(() => {
        if (location.state?.autoChat && !loading && requests.length > 0) {
            const req = requests.find(r => r.userId === location.state.autoChat.userId);
            if (req) {
                handleRequestChat(req);
                window.history.replaceState({}, document.title);
            }
        }
    }, [location.state, loading, requests]);

    const handleToggleFavorite = useCallback(async (e, prop) => {
        e.stopPropagation();
        if (!auth.currentUser) return navigate('/auth');
        try { await toggleFavorite(auth.currentUser.uid, prop); }
        catch (error) { console.error("Error toggling favorite:", error); }
    }, [navigate]);

    const handleRequestChat = useCallback(async (req) => {
        if (!auth.currentUser) return navigate('/auth');
        try {
            const currentSent = sentRequests.find(sr => sr.requestId === (req.id || req.userId));
            if (currentSent) return;

            await addDoc(collection(db, "chat_requests"), {
                requestId: req.id || req.userId,
                senderId: auth.currentUser.uid,
                senderName: auth.currentUser.displayName || auth.currentUser.email.split('@')[0],
                targetUserId: req.userId,
                targetUserName: req.userName,
                propertyName: req.propertyName,
                status: 'pending',
                createdAt: new Date().toISOString()
            });

            await addDoc(collection(db, "notifications"), {
                targetId: req.userId,
                title: 'New Roommate Request',
                message: `${auth.currentUser.displayName || auth.currentUser.email.split('@')[0]} wants to chat about ${req.propertyName}`,
                type: 'roommate_request',
                read: false,
                createdAt: new Date().toISOString()
            });

            if (req.userEmail) {
                const mailSubject = `New Connection Request on StayZen`;
                const mailHTML = `
                    <div style="font-family: sans-serif; padding: 20px; color: #333; background: #fafafa; border-radius: 8px;">
                        <h2 style="color: #45A194; margin-bottom: 5px;">StayZen Connections</h2>
                        <hr style="border: 0; background: #eee; height: 1px; margin-bottom: 20px;" />
                        <p style="font-size: 16px;">Hello,</p>
                        <p style="font-size: 16px;"><strong>${auth.currentUser.displayName || auth.currentUser.email.split('@')[0]}</strong> has requested to connect with you regarding your listing at <strong>${req.propertyName}</strong>.</p>
                        <p style="font-size: 16px; margin-top: 20px;">
                            <a href="https://stayzen-dcc00.web.app/roommates" style="background: #45A194; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
                                View Request
                            </a>
                        </p>
                        <p style="font-size: 14px; color: #777; margin-top: 30px;">Best Regards,<br/><strong>The StayZen Team</strong></p>
                        <p style="font-size: 11px; color: #aaa; margin-top: 20px; font-style: italic;">StayZen India, Inc. Please refer to this secure link to handle your requests.</p>
                    </div>
                `;
                triggerEmailProtocol(req.userEmail, mailSubject, mailHTML);
            }
        } catch (error) { console.error(error); }
    }, [sentRequests]);

    const handleConnectAction = useCallback((userId, userName) => {
        const req = requests.find(r => r.userId === userId);
        if (req) {
            const status = getSentStatus(req.id || req.userId);
            if (status === 'accepted') {
                handleStartChat(userId, userName);
            } else if (!status) {
                handleRequestChat(req);
            }
        }
    }, [requests, handleRequestChat]);

    const handleRemoveConnection = useCallback(async (e, reqId, status) => {
        e.stopPropagation();
        try {
            const q = query(collection(db, "chat_requests"), where("senderId", "==", auth.currentUser.uid), where("requestId", "==", reqId));
            const snap = await getDocs(q);
            if (!snap.empty) {
                await deleteDoc(doc(db, "chat_requests", snap.docs[0].id));
            }
        } catch (error) { console.error(error); }
    }, []);

    const handleStartChat = useCallback(async (targetUserId, targetUserName) => {
        if (!auth.currentUser) return navigate('/auth');
        try {
            const chatId = await findOrCreateChat(auth.currentUser.uid, targetUserId, auth.currentUser.displayName, targetUserName);
            navigate('/chats', { state: { activeChatId: chatId } });
        } catch (error) { console.error("Error starting chat:", error); }
    }, [navigate]);

    const handleToggleFriendStatus = async (requestDocId, currentStatus, targetUserId, targetUserName) => {
        const isRemoving = currentStatus !== 'disconnected';
        const action = isRemoving ? "remove" : "add";
        
        if (!window.confirm(`Are you sure you want to ${action} chat for ${targetUserName}?`)) return;
        
        try {
            const chatId = await findOrCreateChat(auth.currentUser.uid, targetUserId, auth.currentUser.displayName, targetUserName);
            const newStatus = isRemoving ? 'disconnected' : 'accepted';
            
            // 1. Update Chat Request Status
            await updateDoc(doc(db, "chat_requests", requestDocId), {
                status: newStatus,
                updatedAt: new Date().toISOString()
            });

            // 2. Update Chat Status
            await updateDoc(doc(db, "chats", chatId), {
                status: newStatus,
                disconnectedAt: isRemoving ? new Date().toISOString() : null,
                disconnectedBy: isRemoving ? auth.currentUser.uid : null
            });

            // Removed automatic navigation. User stays on the same page.
        } catch (error) {
            console.error(`Error toggling friend status:`, error);
        }
    };

    const handlePermanentRemove = async (requestDocId, targetUserId, targetUserName) => {
        if (!window.confirm(`Are you sure you want to remove ${targetUserName} from your friends list? Chats will be preserved as read-only.`)) return;
        
        try {
            const chatId = [auth.currentUser.uid, targetUserId].sort().join('_');
            
            // 1. Delete Chat Request (Removes from friends list)
            await deleteDoc(doc(db, "chat_requests", requestDocId));

            // 2. Set Chat to Read-Only (Disconnected)
            await updateDoc(doc(db, "chats", chatId), {
                status: 'disconnected',
                disconnectedAt: new Date().toISOString(),
                disconnectedBy: auth.currentUser.uid
            });

            alert(`${targetUserName} has been removed from your friends.`);
        } catch (error) {
            console.error("Removal Failed:", error);
        }
    };

    useEffect(() => {
        if (activeChat) {
            const unsubscribe = subscribeToMessages(activeChat.id, (data) => {
                setMessages(data);
            });
            return () => unsubscribe();
        }
    }, [activeChat?.id]);

    const handleImageSelect = (e) => {
        const files = Array.from(e.target.files);
        if (files.length + selectedFiles.length > 5) return;
        setSelectedFiles(prev => [...prev, ...files]);
        const newPreviews = files.map(file => URL.createObjectURL(file));
        setPreviews(prev => [...prev, ...newPreviews]);
    };

    const removeImage = (index) => {
        setSelectedFiles(prev => prev.filter((_, i) => i !== index));
        setPreviews(prev => prev.filter((_, i) => i !== index));
    };

    const handleCreateRequest = async (e) => {
        e.preventDefault();
        const isStayZenBooking = formData.bookingId !== 'manual';
        if (isStayZenBooking && !formData.bookingId) return; 

        setUploading(true);
        try {
            // Manual Validation for Mandatory Fields
            if (!formData.realName || !formData.phoneNumber || !formData.posterOccupation) {
                alert("Please fill in the mandatory fields: Full Name, Phone, and Occupation.");
                setUploading(false);
                return;
            }
            if (isStayZenBooking && !formData.bookingId) {
                alert("Please select a valid booking.");
                setUploading(false);
                return;
            }

            let uploadedUrls = formData.propertyImages || [];
            if (selectedFiles.length > 0) {
                const newUrls = [];
                for (const file of selectedFiles) {
                    const storageRef = ref(storage, `roommate_requests/${Date.now()}_${file.name}`);
                    const snapshot = await uploadBytes(storageRef, file);
                    const url = await getDownloadURL(snapshot.ref);
                    newUrls.push(url);
                }
                uploadedUrls = [...uploadedUrls, ...newUrls];
            }

            let finalPropName = formData.propertyName || 'Other';
            let finalLocation = formData.location || 'Not Specified';
            let finalRent = formData.rent || 'Price on request';
            let finalImage = uploadedUrls[0] || '';

            if (isStayZenBooking) {
                const selectedBooking = activeBookings.find(b => b.id === formData.bookingId);
                if (selectedBooking) {
                    finalPropName = selectedBooking.propertyName;
                    finalLocation = selectedBooking.location;
                    finalRent = selectedBooking.rent || selectedBooking.price;
                    if (!finalImage) finalImage = selectedBooking.image;
                }
            }

            // Create requestData with strict fallbacks
            const requestData = {
                bookingId: formData.bookingId || 'manual',
                realName: (formData.realName || '').trim(),
                phoneNumber: (formData.phoneNumber || '').trim(),
                propertyName: finalPropName || 'Other',
                location: finalLocation || 'Not Specified',
                userId: auth.currentUser.uid,
                userName: formData.realName || auth.currentUser.displayName || auth.currentUser.email.split('@')[0],
                userEmail: auth.currentUser.email,
                type: 'Roommate Matching',
                isExternal: !isStayZenBooking,
                createdAt: formData.createdAt || new Date().toISOString(),
                qualities: formData.qualities || 'Flexible',
                rent: finalRent || 'Price on request',
                amenities: formData.amenities || 'Not specified',
                description: formData.description || '',
                sharingType: formData.sharingType || '2x Sharing',
                posterGender: formData.posterGender || 'Male',
                preferredGender: formData.preferredGender || 'Any',
                posterOccupation: formData.posterOccupation || '',
                propertyImages: uploadedUrls || [],
                propertyImage: finalImage || ''
            };

            const postData = {
                ...requestData,
                name: `Roommate @ ${requestData.propertyName}`,
                postType: 'roommate',
                isLive: true,
                gender: requestData.posterGender,
                preference: requestData.preferredGender,
                sharing: requestData.sharingType
            };

            if (editingRequestId) {
                await updateRoommateRequest(editingRequestId, requestData);
                const q = query(collection(db, POSTS_COLLECTION), where("originalId", "==", editingRequestId));
                const snap = await getDocs(q);
                if (!snap.empty) {
                    await updateDoc(doc(db, POSTS_COLLECTION, snap.docs[0].id), postData);
                } else {
                    await setDoc(doc(db, POSTS_COLLECTION, editingRequestId), postData, { merge: true });
                }
                alert("Updated successfully!");
            } else {
                const requestId = await createRoommateRequest(requestData);
                await setDoc(doc(db, POSTS_COLLECTION, requestId), {
                    ...postData,
                    originalId: requestId
                });
                alert("Broadcasted successfully!");
            }

            setIsCreateModalOpen(false);
            setEditingRequestId(null);
            setActiveTab('my-posts'); // Switch to Your Posts tab to see the new post
            setFormData({
                bookingId: 'manual', propertyName: '', location: '', qualities: '',
                sharingType: '2x Sharing', description: '', rent: '', amenities: '',
                posterGender: 'Male', posterOccupation: '', preferredGender: 'Any',
                phoneNumber: '', realName: ''
            });
            setSelectedFiles([]);
            setPreviews([]);
        } catch (error) {
            console.error("Save Error:", error);
            alert("Error: " + error.message);
        } finally {
            setUploading(false);
        }
    };

    const handleEditRequest = (req) => {
        setEditingRequestId(req.id);
        const mappedReq = {
            ...req,
            bookingId: req.bookingId || 'manual',
            realName: req.userName || req.realName || '',
            phoneNumber: req.phoneNumber || ''
        };
        setFormData(mappedReq);
        setPreviews(req.propertyImages || []);
        setIsCreateModalOpen(true);
    };

    const handleDeleteRequest = async (requestId) => {
        try {
            await deleteRoommateRequest(requestId);
        } catch (error) {
            console.error(error);
        }
    };

    const handleIgnoreRequest = async (requestId) => {
        try {
            await deleteDoc(doc(db, "chat_requests", requestId));
        } catch (err) { console.error(err); }
    };

    const handleAcceptRequest = async (chatReq) => {
        try {
            await updateDoc(doc(db, "chat_requests", chatReq.id), { status: 'accepted' });
            const chatId = await findOrCreateChat(
                chatReq.senderId,
                auth.currentUser.uid,
                chatReq.senderName,
                auth.currentUser.displayName || auth.currentUser.email.split('@')[0]
            );

            await addDoc(collection(db, "notifications"), {
                targetId: chatReq.senderId,
                title: 'Accepted',
                message: `${auth.currentUser.displayName} accepted!`,
                type: 'request_accepted',
                read: false,
                createdAt: new Date().toISOString()
            });
            handleStartChat(chatReq.senderId, chatReq.senderName);
        } catch (err) { console.error(err); }
    };

    const handleSendMessage = async (e) => {
        e.preventDefault();
        if (!newMessage.trim() || !activeChat) return;
        try {
            await sendMessage(activeChat, {
                text: newMessage,
                senderId: auth.currentUser.uid,
                participants: activeChat.split('_')
            });
            setNewMessage('');
        } catch (error) { console.error(error); }
    };
    
    const handleLoadMore = async () => {
        if (isMoreLoading) return;
        if (displayLimit < filteredRequests.length) {
            setDisplayLimit(prev => prev + 8);
            return;
        }
        if (hasMore) {
            setIsMoreLoading(true);
            try {
                const { requests: moreRequests, lastVisible: last } = await getRoommateRequestsPaginated(lastVisible, 24);
                if (!moreRequests || moreRequests.length === 0) {
                    setHasMore(false);
                } else {
                    setRequests(prev => [...prev, ...moreRequests]);
                    setLastVisible(last);
                    setDisplayLimit(prev => prev + 8);
                    if (moreRequests.length < 24) setHasMore(false);
                }
            } catch (error) { console.error(error); }
            finally { setIsMoreLoading(false); }
        }
    };

    const filteredRequests = requests.filter(req => {
        const matchesSearch = (req.location || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (req.propertyName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (req.userName || '').toLowerCase().includes(searchQuery.toLowerCase());
            
        // Hide own requests in Browse
        const isNotOwn = req.userId !== auth.currentUser?.uid;
        
        return matchesSearch && isNotOwn;
    });

    const getSentStatus = (reqId) => {
        const sr = sentRequests.find(s => s.requestId === reqId);
        return sr ? sr.status : null;
    };

    return (
        <div className="rm-container">
            <header className="rm-header">
                <div className="rm-header-content">
                    <h1>Residency Network</h1>
                    <p>Connect with verified residents in your building or area.</p>
                </div>
                <button className="rm-create-btn" onClick={() => auth.currentUser ? setIsCreateModalOpen(true) : navigate('/auth')}>
                    <Plus size={20} /> <span>Find a Roommate</span>
                </button>
            </header>

            <div className="rm-search-bar">
                <Search size={20} />
                <input type="text" placeholder="Search..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
            </div>

            <div className="rm-tabs">
                <button className={activeTab === 'browse' ? 'active' : ''} onClick={() => setActiveTab('browse')}>Browse</button>
                {auth.currentUser && (
                    <>
                        <button className={activeTab === 'my-posts' ? 'active' : ''} onClick={() => setActiveTab('my-posts')}>Your Posts</button>
                        <button className={activeTab === 'sent-requests' ? 'active' : ''} onClick={() => setActiveTab('sent-requests')}>Sent Requests</button>
                        <button className={activeTab === 'requests' ? 'active' : ''} onClick={() => setActiveTab('requests')}>
                            Received {chatRequests.length > 0 && <span className="req-count">{chatRequests.length}</span>}
                        </button>
                        <button className={activeTab === 'friends' ? 'active' : ''} onClick={() => setActiveTab('friends')}>
                            Friends {friends.length > 0 && <span className="req-count friends-count">{friends.length}</span>}
                        </button>
                    </>
                )}
            </div>

            <div className="rm-grid">
                {activeTab === 'browse' && (
                    loading ? (
                        Array(6).fill(0).map((_, i) => (
                            <div key={i} className="skeleton-card glass-card"></div>
                        ))
                    ) : filteredRequests.length > 0 ? (
                        filteredRequests.slice(0, displayLimit).map((req) => {
                            const status = getSentStatus(req.id || req.userId);
                            return (
                                <div key={req.id} className="rm-card-wrapper">
                                    <PropertyCard
                                        item={{ 
                                            ...req, 
                                            postType: 'roommate',
                                            isPending: status === 'pending',
                                            isAccepted: status === 'accepted'
                                        }}
                                        isFavorite={userFavorites.includes(req.id)}
                                        onToggleFavorite={handleToggleFavorite}
                                        onStartChat={handleConnectAction}
                                    />
                                    {status && (
                                        <button 
                                            className="rm-remove-overlay-btn" 
                                            onClick={(e) => handleRemoveConnection(e, req.id || req.userId, status)}
                                            style={status === 'pending' ? { background: 'rgba(100, 116, 139, 0.9)' } : {}}
                                        >
                                            {status === 'pending' ? <X size={16} /> : <Trash2 size={16} />}
                                            {status === 'pending' ? 'Cancel' : 'Remove'}
                                        </button>
                                    )}
                                </div>
                            );
                        })
                    ) : (
                        <div className="empty-state bread-center">
                            <SearchX size={64} />
                            <h3>No residents found</h3>
                            <p>Try searching another location.</p>
                        </div>
                    )
                )}

                {activeTab === 'my-posts' && (
                    requests.filter(r => r.userId === auth.currentUser?.uid).length > 0 ? (
                        requests.filter(r => r.userId === auth.currentUser?.uid).map((req) => (
                            <div key={req.id} className="rm-owner-card-wrapper">
                                <PropertyCard
                                    item={{ ...req, postType: 'roommate' }}
                                    isFavorite={userFavorites.includes(req.id)}
                                    onToggleFavorite={handleToggleFavorite}
                                    onStartChat={() => {}} 
                                />
                                <div className="owner-card-actions">
                                    <button className="owner-edit-btn" onClick={() => handleEditRequest(req)} title="Edit Post">
                                        <Pencil size={18} />
                                    </button>
                                    <button className="owner-delete-btn" onClick={() => handleDeleteRequest(req.id)} title="Delete Post">
                                        <Trash2 size={18} />
                                    </button>
                                </div>
                            </div>
                        ))
                    ) : (
                        <div className="empty-state bread-center">
                            <h3>No posts yet</h3>
                            <p>Share your stay and find your perfect roommate!</p>
                        </div>
                    )
                )}

                {activeTab === 'sent-requests' && (
                    sentRequests.length === 0 ? <div className="empty-state bread-center"><h3>No sent requests</h3><p>Start connecting with people!</p></div> :
                        sentRequests.map(sent => {
                            const reqData = requests.find(r => (r.id === sent.requestId || r.userId === sent.requestId));
                            if (!reqData) return null;
                            return (
                                <div key={sent.id} className="rm-card-wrapper">
                                    <PropertyCard
                                        item={{ 
                                            ...reqData, 
                                            postType: 'roommate',
                                            isPending: sent.status === 'pending',
                                            isAccepted: sent.status === 'accepted'
                                        }}
                                        isFavorite={userFavorites.includes(reqData.id)}
                                        onToggleFavorite={handleToggleFavorite}
                                        onStartChat={sent.status === 'accepted' ? handleConnectAction : null} 
                                    />
                                    <button 
                                        className="rm-remove-overlay-btn" 
                                        onClick={(e) => handleRemoveConnection(e, reqData.id || reqData.userId, sent.status)}
                                        style={sent.status === 'pending' ? { background: 'rgba(100, 116, 139, 0.9)' } : {}}
                                    >
                                        {sent.status === 'pending' ? <X size={16} /> : <Trash2 size={16} />}
                                        {sent.status === 'pending' ? 'Cancel Request' : 'Remove Connection'}
                                    </button>
                                </div>
                            );
                        })
                )}

                {activeTab === 'requests' && (
                    <div className="rm-requests-container" style={{ gridColumn: '1 / -1' }}>
                        {chatRequests.length === 0 ? (
                            <div className="empty-state bread-center">
                                <Search size={64} opacity={0.3} />
                                <h3>No connection requests yet</h3>
                                <p>Your requests will appear here when someone wants to chat.</p>
                            </div>
                        ) : (
                            <div className="rm-requests-grid">
                                {chatRequests.map(req => (
                                    <motion.div 
                                        key={req.id} 
                                        className="req-modern-card glass-panel"
                                        initial={{ opacity: 0, x: -20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                    >
                                        <div className="req-card-left">
                                            <div className="req-avatar">
                                                {req.senderName?.charAt(0).toUpperCase() || 'U'}
                                            </div>
                                            <div className="req-details">
                                                <h4>{req.senderName}</h4>
                                                <p>Wants to chat about <span>{req.propertyName || 'their stay'}</span></p>
                                            </div>
                                        </div>
                                        <div className="req-card-actions">
                                            <button className="req-ignore-btn" onClick={() => handleIgnoreRequest(req.id)}>
                                                <X size={18} />
                                            </button>
                                            <button className="req-accept-btn" onClick={() => handleAcceptRequest(req)}>
                                                <Check size={18} /> Approve
                                            </button>
                                        </div>
                                    </motion.div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'friends' && (
                    <div className="rm-friends-container" style={{ gridColumn: '1 / -1' }}>
                        {friends.length === 0 ? (
                            <div className="empty-state bread-center">
                                <Search size={64} opacity={0.3} />
                                <h3>No friends yet</h3>
                                <p>Approve requests or get approved to see friends here!</p>
                            </div>
                        ) : (
                            <div className="rm-friends-grid">
                                {friends.map(friend => {
                                    const friendName = friend.isSender ? friend.targetUserName : friend.senderName;
                                    const friendId = friend.isSender ? friend.targetUserId : friend.senderId;
                                    return (
                                        <motion.div 
                                            key={friend.id} 
                                            className="friend-modern-card glass-panel"
                                            initial={{ opacity: 0, scale: 0.95 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                        >
                                            <div className="friend-card-left">
                                                <div className="friend-avatar">
                                                    {friendName?.charAt(0).toUpperCase() || 'U'}
                                                </div>
                                                <div className="friend-details">
                                                    <h4>{friendName}</h4>
                                                    <p>Connected via <span>{friend.propertyName}</span></p>
                                                </div>
                                            </div>
                                            <div className="friend-card-actions">
                                                <button className="friend-chat-btn" onClick={() => handleStartChat(friendId, friendName)}>
                                                    <MessageSquare size={16} /> Chat
                                                </button>
                                                <button 
                                                    className={`friend-remove-btn ${friend.status === 'disconnected' ? 'add-mode' : ''}`} 
                                                    onClick={() => handleToggleFriendStatus(friend.id, friend.status, friendId, friendName)}
                                                >
                                                    {friend.status === 'disconnected' ? 'Add Chat' : 'Remove Chat'}
                                                </button>
                                                <button 
                                                    className="friend-permanent-remove-btn" 
                                                    onClick={() => handlePermanentRemove(friend.id, friendId, friendName)}
                                                >
                                                    Remove Friend
                                                </button>
                                            </div>
                                        </motion.div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'browse' && (hasMore || displayLimit < filteredRequests.length) && filteredRequests.length > 0 && (
                    <div className="load-more-vial rm-load-more">
                        <button className="rm-submit-btn" style={{ maxWidth: '200px', margin: '0 auto' }} onClick={handleLoadMore} disabled={isMoreLoading}>
                            {isMoreLoading ? 'Syncing...' : 'Load More People'}
                        </button>
                    </div>
                )}
            </div>

            <AnimatePresence>
                {isCreateModalOpen && (
                    <div className="rm-modal-overlay">
                        <motion.div className="rm-modal glass-panel" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}>
                            <div className="rm-modal-header">
                                <h2>{editingRequestId ? 'Update Post' : 'Find a Roommate'}</h2>
                                <button onClick={() => { setIsCreateModalOpen(false); setEditingRequestId(null); }}><X size={24} /></button>
                            </div>
                            <form onSubmit={handleCreateRequest} className="rm-form">
                                <div className="rm-form-grid">
                                    <div className="rm-form-group">
                                        <label>Full Name <span style={{ color: '#ef4444' }}>*</span></label>
                                        <input type="text" placeholder="Name" value={formData.realName} onChange={(e) => setFormData({ ...formData, realName: e.target.value })} />
                                    </div>
                                    <div className="rm-form-group">
                                        <label>Phone <span style={{ color: '#ef4444' }}>*</span></label>
                                        <input type="tel" placeholder="Phone" value={formData.phoneNumber} onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })} />
                                    </div>
                                    <div className="rm-form-group full-width">
                                        <label>Your Stay <span style={{ color: '#ef4444' }}>*</span></label>
                                        <div className="premium-select-container">
                                            <div className={`premium-select-trigger ${openDropdown === 'booking' ? 'active' : ''}`} onClick={() => setOpenDropdown(openDropdown === 'booking' ? null : 'booking')}>
                                                <span>{formData.bookingId === 'manual' ? "Other Location" : activeBookings.find(b => b.id === formData.bookingId)?.propertyName || 'My Stay'}</span>
                                                <ChevronDown size={18} className="chevron-icon" style={{ transform: openDropdown === 'booking' ? 'rotate(180deg)' : 'rotate(0deg)', transition: '0.3s' }} />
                                            </div>
                                            <AnimatePresence>
                                                {openDropdown === 'booking' && (
                                                    <motion.div className="premium-select-options" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
                                                        <div className="premium-option" onClick={() => { setFormData({ ...formData, bookingId: 'manual' }); setOpenDropdown(null); }}>Other Location</div>
                                                        {activeBookings.map(b => <div key={b.id} className="premium-option" onClick={() => { setFormData({ ...formData, bookingId: b.id }); setOpenDropdown(null); }}>{b.propertyName}</div>)}
                                                    </motion.div>
                                                )}
                                            </AnimatePresence>
                                        </div>
                                    </div>

                                    {formData.bookingId === 'manual' && (
                                        <>
                                            <div className="rm-form-group"><label>Property</label><input type="text" placeholder="Optional" value={formData.propertyName} onChange={(e) => setFormData({ ...formData, propertyName: e.target.value })} /></div>
                                            <div className="rm-form-group"><label>Location</label><input type="text" placeholder="Optional" value={formData.location} onChange={(e) => setFormData({ ...formData, location: e.target.value })} /></div>
                                        </>
                                    )}

                                    <div className="rm-form-group">
                                        <label>Sharing</label>
                                        <div className="premium-select-container">
                                            <div className={`premium-select-trigger ${openDropdown === 'sharing' ? 'active' : ''}`} onClick={() => setOpenDropdown(openDropdown === 'sharing' ? null : 'sharing')}>
                                                <span>{formData.sharingType}</span>
                                                <ChevronDown size={18} className="chevron-icon" style={{ transform: openDropdown === 'sharing' ? 'rotate(180deg)' : 'rotate(0deg)', transition: '0.3s' }} />
                                            </div>
                                            <AnimatePresence>
                                                {openDropdown === 'sharing' && (
                                                    <motion.div className="premium-select-options" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
                                                        {['1x Private', '2x Sharing', '3x Sharing', '4x Sharing'].map(opt => <div key={opt} className="premium-option" onClick={() => { setFormData({ ...formData, sharingType: opt }); setOpenDropdown(null); }}>{opt}</div>)}
                                                    </motion.div>
                                                )}
                                            </AnimatePresence>
                                        </div>
                                    </div>

                                    <div className="rm-form-group"><label>Occupation <span style={{ color: '#ef4444' }}>*</span></label><input type="text" value={formData.posterOccupation} onChange={(e) => setFormData({ ...formData, posterOccupation: e.target.value })} /></div>

                                    <div className="rm-form-group">
                                        <label>Your Gender <span style={{ color: '#ef4444' }}>*</span></label>
                                        <div className="premium-select-container">
                                            <div className={`premium-select-trigger ${openDropdown === 'posterGender' ? 'active' : ''}`} onClick={() => setOpenDropdown(openDropdown === 'posterGender' ? null : 'posterGender')}><span>{formData.posterGender}</span><ChevronDown size={18} className="chevron-icon" style={{ transform: openDropdown === 'posterGender' ? 'rotate(180deg)' : 'rotate(0deg)', transition: '0.3s' }} /></div>
                                            <AnimatePresence>{openDropdown === 'posterGender' && <motion.div className="premium-select-options" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>{['Male', 'Female', 'Other'].map(opt => <div key={opt} className="premium-option" onClick={() => { setFormData({ ...formData, posterGender: opt }); setOpenDropdown(null); }}>{opt}</div>)}</motion.div>}</AnimatePresence>
                                        </div>
                                    </div>

                                    <div className="rm-form-group">
                                        <label>Looking for <span style={{ color: '#ef4444' }}>*</span></label>
                                        <div className="premium-select-container">
                                            <div className={`premium-select-trigger ${openDropdown === 'preferredGender' ? 'active' : ''}`} onClick={() => setOpenDropdown(openDropdown === 'preferredGender' ? null : 'preferredGender')}><span>{formData.preferredGender}</span><ChevronDown size={18} className="chevron-icon" style={{ transform: openDropdown === 'preferredGender' ? 'rotate(180deg)' : 'rotate(0deg)', transition: '0.3s' }} /></div>
                                            <AnimatePresence>{openDropdown === 'preferredGender' && <motion.div className="premium-select-options" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>{['Male', 'Female', 'Any'].map(opt => <div key={opt} className="premium-option" onClick={() => { setFormData({ ...formData, preferredGender: opt }); setOpenDropdown(null); }}>{opt}</div>)}</motion.div>}</AnimatePresence>
                                        </div>
                                    </div>

                                    <div className="rm-form-group"><label>Qualities</label><input type="text" value={formData.qualities} onChange={(e) => setFormData({ ...formData, qualities: e.target.value })} /></div>
                                    <div className="rm-form-group"><label>Rent</label><input type="text" value={formData.rent} onChange={(e) => setFormData({ ...formData, rent: e.target.value })} /></div>
                                    <div className="rm-form-group full-width"><label>Amenities</label><input type="text" value={formData.amenities} onChange={(e) => setFormData({ ...formData, amenities: e.target.value })} /></div>

                                    <div className="rm-form-group full-width">
                                        <label>Photos ({selectedFiles.length}/5)</label>
                                        <div className="image-upload-grid">
                                            {previews.map((src, idx) => (
                                                <div key={idx} className="preview-box">
                                                    <img src={src} alt="P" />
                                                    <button type="button" onClick={() => removeImage(idx)} className="remove-img"><X size={14} /></button>
                                                </div>
                                            ))}
                                            {previews.length < 5 && <label className="upload-trigger"><Camera size={24} /><span>Add Photo</span><input type="file" multiple onChange={handleImageSelect} style={{ display: 'none' }} /></label>}
                                        </div>
                                    </div>

                                    <div className="rm-form-group full-width"><label>Rules</label><textarea rows="2" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })}></textarea></div>
                                </div>
                                <button type="submit" className="rm-submit-btn" disabled={uploading}>{uploading ? 'Wait...' : 'Broadcast Roommate Request'}</button>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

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
}
