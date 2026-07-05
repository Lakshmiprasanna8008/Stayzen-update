import React, { useState, useEffect } from 'react';
import './Notifications.css';
import { Bell, CheckCircle, AlertCircle, Info, ArrowRight, Clock } from 'lucide-react';
import { motion } from 'framer-motion';
import { auth } from '../firebase';
import { subscribeToUserNotifications, markNotificationAsRead, markAllNotificationsRead } from '../services/dataService';
// import { formatDistanceToNow } from 'date-fns'; // Removed due to missing dependency

const Notifications = () => {
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const user = auth.currentUser;
        if (!user) {
            setLoading(false);
            return;
        }

        const unsubscribe = subscribeToUserNotifications(user.uid, (data) => {
            setNotifications(data);
            setLoading(false);
        });

        return () => unsubscribe();
    }, []);

    const markAllRead = async () => {
        const user = auth.currentUser;
        if (user) {
            await markAllNotificationsRead(user.uid);
        }
    };

    const formatTimeAgo = (dateString) => {
        if (!dateString) return 'Just now';
        try {
            const date = new Date(dateString);
            const now = new Date();
            const seconds = Math.floor((now - date) / 1000);
            
            if (seconds < 60) return 'Just now';
            const minutes = Math.floor(seconds / 60);
            if (minutes < 60) return `${minutes}m ago`;
            const hours = Math.floor(minutes / 60);
            if (hours < 24) return `${hours}h ago`;
            const days = Math.floor(hours / 24);
            if (days < 30) return `${days}d ago`;
            
            return date.toLocaleDateString();
        } catch (e) {
            return 'Recently';
        }
    };

    const handleNotifClick = async (notif) => {
        if (!notif.read) {
            await markNotificationAsRead(notif.id);
        }
    };

    const getIcon = (type) => {
        switch (type) {
            case 'success': return <CheckCircle size={20} />;
            case 'alert': return <AlertCircle size={20} />;
            default: return <Info size={20} />;
        }
    };

    if (loading) {
        return (
            <div className="intel-dashboard notif-view">
                <div className="intel-content-wrapper center-flex">
                    <div className="loading-spinner-elegant"></div>
                </div>
            </div>
        );
    }

    return (
        <div className="intel-dashboard notif-view">
            <div className="intel-content-wrapper">
                <div className="notif-page-header">
                    <h2>Notifications</h2>
                    {notifications.length > 0 && notifications.some(n => !n.read) && (
                        <button className="mark-all-read-btn" onClick={markAllRead}>
                            <CheckCircle size={14} /> Mark all as read
                        </button>
                    )}
                </div>
                {notifications.length > 0 ? (
                    <div className="notif-list">
                        <div className="notif-group-title">All Notifications</div>
                        {notifications.map((notif) => (
                            <motion.div
                                key={notif.id}
                                className={`notif-card ${!notif.read ? 'unread' : ''}`}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.3 }}
                                onClick={() => handleNotifClick(notif)}
                            >
                                <div className="notif-icon-box">
                                    {getIcon(notif.type)}
                                </div>
                                <div className="notif-content">
                                    <div className="notif-header">
                                        <h3>{notif.title}</h3>
                                        <span className="notif-time">
                                            {formatTimeAgo(notif.createdAt)}
                                        </span>
                                    </div>
                                    <p className="notif-message">{notif.message}</p>
                                    {notif.link && (
                                        <div className="notif-action-link">
                                            View Details <ArrowRight size={14} />
                                        </div>
                                    )}
                                </div>
                            </motion.div>
                        ))}
                    </div>
                ) : (
                    <div className="notif-empty">
                        <div className="empty-icon">
                            <Bell size={32} />
                        </div>
                        <h3>All caught up!</h3>
                        <p>You have no new notifications at the moment.</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Notifications;
