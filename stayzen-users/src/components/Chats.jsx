import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate, useLocation } from 'react-router-dom';
import { MessageSquare, Search, Send, X, User, Clock, Menu, MoreVertical, Trash2, AlertTriangle, ChevronLeft } from 'lucide-react';
import { auth } from '../firebase';
import { 
    subscribeToUserChats, 
    subscribeToMessages, 
    sendMessage, 
    clearChatHistory, 
    reportChatProtocol, 
    markChatAsRead, 
    subscribeToPresence, 
    updateUserPresence,
    blockChatProtocol, 
    unblockChatProtocol 
} from '../services/dataService';
import './Chats.css';

const Chats = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [chats, setChats] = useState([]);
    const [activeChat, setActiveChat] = useState(null);
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(true);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [showMenu, setShowMenu] = useState(false);
    const [otherParticipantStatus, setOtherParticipantStatus] = useState(null);
    const messagesEndRef = useRef(null);

    useEffect(() => {
        if (!auth.currentUser) return;
        const unsubscribe = subscribeToUserChats(auth.currentUser.uid, (data) => {
            setChats(data);
            setLoading(false);

            // AUTO-SELECT CHAT from navigation state (Only if we don't have an active chat yet)
            if (location.state?.activeChatId && !activeChat) {
                const target = data.find(c => c.id === location.state.activeChatId);
                if (target) {
                    setActiveChat(target);
                    // Clear the state from the router so it doesn't trigger again
                    navigate(location.pathname, { replace: true, state: {} });
                }
            } else if (activeChat) {
                const updated = data.find(c => c.id === activeChat.id);
                if (updated) {
                    setActiveChat(updated);
                    if (updated.unreadCounts?.[auth.currentUser.uid] > 0) {
                        markChatAsRead(updated.id, auth.currentUser.uid);
                    }
                }
            }
        });
        return () => unsubscribe();
    }, [activeChat?.id, location.state, navigate, location.pathname]);

    useEffect(() => {
        if (!auth.currentUser) return;
        
        // Initial presence update
        updateUserPresence(auth.currentUser.uid, true);
        
        // Heartbeat for current user
        const heartbeat = setInterval(() => {
            updateUserPresence(auth.currentUser.uid, true);
        }, 30000);
        
        return () => {
            clearInterval(heartbeat);
            updateUserPresence(auth.currentUser.uid, false);
        };
    }, []);

    useEffect(() => {
        if (activeChat) {
            const otherId = activeChat.participants.find(p => p !== auth.currentUser.uid);
            const unsubscribe = subscribeToPresence(otherId, (data) => {
                setOtherParticipantStatus(data);
            });
            return () => unsubscribe();
        } else {
            setOtherParticipantStatus(null);
        }
    }, [activeChat?.id]);

    useEffect(() => {
        if (activeChat) {
            const clearedAt = activeChat.clearedAt?.[auth.currentUser.uid] || null;
            const unsubscribe = subscribeToMessages(activeChat.id, (data) => {
                setMessages(data);
            }, clearedAt);
            return () => unsubscribe();
        }
    }, [activeChat?.id, activeChat?.clearedAt?.[auth.currentUser.uid]]);

    useEffect(() => {
        if (messages.length > 0) {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages]);

    // Hide app header on mobile when a chat is open
    useEffect(() => {
        if (activeChat && window.innerWidth <= 768) {
            document.body.classList.add('chat-open-mobile');
        } else {
            document.body.classList.remove('chat-open-mobile');
        }
        return () => document.body.classList.remove('chat-open-mobile');
    }, [activeChat]);

    const handleSendMessage = async (e) => {
        e.preventDefault();
        if (!newMessage.trim() || !activeChat) return;
        try {
            await sendMessage(activeChat.id, {
                text: newMessage,
                senderId: auth.currentUser.uid,
                participants: activeChat.participants
            });
            setNewMessage('');
        } catch (error) {
            console.error("Error sending message:", error);
        }
    };

    const handleSelectChat = (chat) => {
        setActiveChat(chat);
        if (chat.unreadCounts?.[auth.currentUser.uid] > 0) {
            markChatAsRead(chat.id, auth.currentUser.uid);
        }
        if (window.innerWidth < 768) setSidebarOpen(false);
    };

    const handleClearChat = async () => {
        if (!activeChat || !window.confirm("Are you sure you want to clear this chat history for yourself?")) return;
        try {
            await clearChatHistory(activeChat.id, auth.currentUser.uid);
            setShowMenu(false);
        } catch (error) {
            alert("Clear protocol failed. Try again.");
        }
    };

    const handleReport = async () => {
        if (!activeChat) return;
        const reason = window.prompt("Reason for reporting this user to Admin:");
        if (!reason) return;
        try {
            await reportChatProtocol({
                chatId: activeChat.id,
                reportedBy: auth.currentUser.uid,
                reporterName: auth.currentUser.displayName || auth.currentUser.email,
                targetUserId: getOtherParticipant(activeChat.participants),
                reason: reason
            });
            alert("Report sent to StayZen Admin. We will investigate.");
            setShowMenu(false);
        } catch (error) {
            alert("Report delivery failed.");
        }
    };

    const handleBlock = async () => {
        if (!activeChat) return;
        const isBlocked = activeChat.status === 'blocked';
        
        if (isBlocked) {
            if (activeChat.blockedBy !== auth.currentUser.uid) {
                alert("Only the person who initiated the block can unblock this user.");
                return;
            }
            if (!window.confirm("Do you want to unblock this user?")) return;
            try {
                await unblockChatProtocol(activeChat.id);
                setShowMenu(false);
                alert("User has been unblocked.");
            } catch (error) {
                alert("Unblock failed.");
            }
        } else {
            if (!window.confirm("Are you sure you want to block this user?")) return;
            try {
                await blockChatProtocol(activeChat.id, auth.currentUser.uid);
                setShowMenu(false);
                alert("User has been blocked.");
            } catch (error) {
                alert("Block failed.");
            }
        }
    };

    const getOtherParticipant = (participants) => {
        return participants.find(p => p !== auth.currentUser.uid);
    };

    const getParticipantName = (chat) => {
        const otherId = getOtherParticipant(chat.participants);
        return chat.participantNames?.[otherId] || `Resident ${otherId.slice(0, 5)}`;
    };

    const filteredChats = chats.filter(chat => {
        const name = getParticipantName(chat);
        return name.toLowerCase().includes(searchTerm.toLowerCase());
    });

    return (
        <div className="chats-root">
            <div className={`chats-container glass-panel ${activeChat ? 'has-active-chat' : ''}`}>
                <div className={`chats-sidebar ${sidebarOpen ? 'open' : ''}`}>
                    <div className="sidebar-search">
                        <div className="search-vial">
                            <Search size={16} />
                            <input
                                type="text"
                                placeholder="Search conversations..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                    </div>
                    <div className="chats-list">
                        {loading ? (
                            Array(3).fill(0).map((_, i) => <div key={i} className="chat-skeleton"></div>)
                        ) : filteredChats.length > 0 ? (
                            filteredChats.map(chat => {
                                const unreadCount = chat.unreadCounts?.[auth.currentUser.uid] || 0;
                                return (
                                    <motion.div
                                        key={chat.id}
                                        className={`chat-item ${activeChat?.id === chat.id ? 'active' : ''} ${unreadCount > 0 ? 'has-unread' : ''}`}
                                        onClick={() => handleSelectChat(chat)}
                                        whileTap={{ scale: 0.98 }}
                                    >
                                        <div className="chat-avatar">
                                            <User size={20} />
                                            {unreadCount > 0 && <span className="unread-dot-indicator"></span>}
                                        </div>
                                        <div className="chat-info">
                                            <div className="chat-info-top">
                                                <span className="participant-name">{getParticipantName(chat)}</span>
                                                <span className="chat-time">{chat.lastMessageAt ? new Date(chat.lastMessageAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</span>
                                            </div>
                                            <div className="chat-info-bottom">
                                                <p className="last-msg">{chat.lastMessage || 'No messages yet'}</p>
                                                {unreadCount > 0 && (
                                                    <span className="unread-badge">{unreadCount}</span>
                                                )}
                                            </div>
                                        </div>
                                    </motion.div>
                                );
                            })
                        ) : (
                            <div className="empty-chats">
                                <MessageSquare size={40} className="empty-icon" />
                                <p>No active protocols found</p>
                            </div>
                        )}
                    </div>
                </div>

                <div className="chat-main" onClick={() => {
                    if (window.innerWidth < 768 && sidebarOpen) setSidebarOpen(false);
                    if (showMenu) setShowMenu(false);
                }}>
                    {activeChat ? (
                        <>
                            <div className="chat-header">
                                <div className="header-user">
                                    <button className="mobile-back-btn" onClick={() => { setActiveChat(null); setSidebarOpen(true); }}><ChevronLeft size={24} /></button>
                                    <div className="chat-avatar mini">
                                        <User size={16} />
                                    </div>
                                    <div className="user-details">
                                        <h3>{getParticipantName(activeChat)}</h3>
                                        <div className="status-container">
                                            <span className={`status-dot ${otherParticipantStatus?.isOnline ? 'online' : 'offline'}`}></span>
                                            <span className="status-text">
                                                {otherParticipantStatus?.isOnline ? 'Online' : 'Offline'}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                <div className="header-actions">
                                    <button className="chat-menu-trigger" onClick={(e) => { e.stopPropagation(); setShowMenu(!showMenu); }}>
                                        <MoreVertical size={20} />
                                    </button>
                                    <AnimatePresence>
                                        {showMenu && (
                                            <motion.div
                                                className="chat-menu-dropdown"
                                                initial={{ opacity: 0, y: -10 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                exit={{ opacity: 0, y: -10 }}
                                            >
                                                <button className="menu-item" onClick={handleClearChat}>
                                                    <Trash2 size={16} /> <span>Clear History</span>
                                                </button>
                                                <button className="menu-item danger" onClick={handleBlock}>
                                                    {activeChat.status === 'blocked' ? (
                                                        activeChat.blockedBy === auth.currentUser.uid ? (
                                                            <><Clock size={16} /> <span>Unblock Resident</span></>
                                                        ) : (
                                                            <><X size={16} /> <span>User Blocked</span></>
                                                        )
                                                    ) : (
                                                        <><X size={16} /> <span>Block Resident</span></>
                                                    )}
                                                </button>
                                                <button className="menu-item danger" onClick={handleReport}>
                                                    <AlertTriangle size={16} /> <span>Report Resident</span>
                                                </button>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>
                            </div>
                            <div className="messages-area">
                                {messages.map((msg, i) => (
                                    <motion.div
                                        key={i}
                                        className={`msg-wrapper ${msg.senderId === auth.currentUser.uid ? 'sent' : 'received'}`}
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                    >
                                        <div className="msg-bubble">
                                            {msg.text}
                                            <span className="msg-time">{new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                        </div>
                                    </motion.div>
                                ))}
                                {messages.length === 0 && (
                                    <div className="empty-messages">
                                        <MessageSquare size={32} />
                                        <p>Secure protocol established. Start your conversation.</p>
                                    </div>
                                )}
                                <div ref={messagesEndRef} />
                            </div>
                            {activeChat.status === 'disconnected' || activeChat.status === 'blocked' ? (
                                <div className="disconnected-notice">
                                    <AlertTriangle size={20} />
                                    <span>
                                        {activeChat.status === 'blocked' 
                                            ? "User Blocked. Communication Channel Closed." 
                                            : "Communication Protocol Terminated. Channel is Read-Only."}
                                    </span>
                                </div>
                            ) : (
                                <form onSubmit={handleSendMessage} className="chat-input-area">
                                    <input
                                        type="text"
                                        placeholder="Enter encrypted message..."
                                        value={newMessage}
                                        onChange={(e) => setNewMessage(e.target.value)}
                                    />
                                    <button type="submit" disabled={!newMessage.trim()}>
                                        <Send size={18} />
                                    </button>
                                </form>
                            )}
                        </>
                    ) : (
                        <div className="no-active-chat">
                            <div className="intel-logo-dim">
                                <img src="/logo.svg" alt="StayZen" />
                            </div>
                            <h3>Secure Messaging Channel</h3>
                            <p>Select a verified resident to initialize communication.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Chats;
