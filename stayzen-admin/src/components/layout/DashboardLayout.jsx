import React from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import {
    Bell,
    Search,
    LogOut,
    CalendarClock,
    ChevronDown,
    User,
    Settings,
    LayoutDashboard,
    LayoutGrid,
    Building2,
    Users,
    Menu,
    X
} from 'lucide-react';
import './DashboardLayout.css';
import logoImg from '../../assets/logo.jpg';
import { db } from '../../firebase';
import { collection, query, where, onSnapshot, updateDoc, doc, writeBatch } from 'firebase/firestore';

const DashboardLayout = ({ onLogout }) => {
    const location = useLocation();
    const navigate = useNavigate();
    const [notifications, setNotifications] = React.useState([]);
    const [isNotifOpen, setIsNotifOpen] = React.useState(false);
    const [isUserMenuOpen, setIsUserMenuOpen] = React.useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = React.useState(false);
    const notifRef = React.useRef(null);
    const userMenuRef = React.useRef(null);

    const unreadCount = notifications.filter(n => n.status === 'unread').length;

    const getPageTitle = () => {
        const path = location.pathname.split('/')[1];
        if (!path || path === 'dashboard') return 'Dashboard Overview';
        return path.charAt(0).toUpperCase() + path.slice(1).replace('-', ' ');
    };

    React.useEffect(() => {
        // Query both 'admin' specific and 'global' system notifications
        console.log("DEBUG: Initializing notification listener for admin/global...");
        const notifQuery = query(
            collection(db, 'notifications'),
            where('targetId', 'in', ['admin', 'global'])
        );

        const unsubscribe = onSnapshot(notifQuery, (snapshot) => {
            console.log(`DEBUG: Notification snapshot received. Count: ${snapshot.size}`);
            const notifs = snapshot.docs.map(doc => {
                const data = doc.data();
                return {
                    id: doc.id,
                    ...data,
                    // Standardize: ensure both status and read fields are interpreted correctly
                    status: data.status || (data.read === true ? 'read' : 'unread'),
                    read: data.read !== undefined ? data.read : (data.status === 'read'),
                    createdAt: data.createdAt
                };
            }).sort((a, b) => {
                const dateA = a.createdAt ? new Date(a.createdAt) : new Date(0);
                const dateB = b.createdAt ? new Date(b.createdAt) : new Date(0);
                return dateB - dateA;
            });
            console.log("DEBUG: Processed notifications (sorted):", notifs.length);
            setNotifications(notifs);
        }, (error) => {
            console.error("CRITICAL: Notification Sync Error:", error);
            if (error.code === 'failed-precondition') {
                console.error("ERROR: Likely missing a composite index for 'targetId IN [...]' and 'orderBy createdAt'.");
            }
        });

        return () => unsubscribe();
    }, []);

    React.useEffect(() => {
        const handleClickOutside = (event) => {
            if (notifRef.current && !notifRef.current.contains(event.target)) {
                setIsNotifOpen(false);
            }
            if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
                setIsUserMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleMarkAllRead = async () => {
        try {
            const unread = notifications.filter(n => !n.read);
            if (unread.length === 0) return;

            const batch = writeBatch(db);
            unread.forEach(n => {
                const notifRef = doc(db, 'notifications', n.id);
                batch.update(notifRef, { read: true, status: 'read' });
            });
            await batch.commit();
            setIsNotifOpen(false);
        } catch (error) {
            console.error("Error marking all as read:", error);
        }
    };

    const handleMarkAsRead = async (id) => {
        try {
            const notifRef = doc(db, 'notifications', id);
            await updateDoc(notifRef, { read: true, status: 'read' });
        } catch (error) {
            console.error("Error marking notification as read:", error);
        }
    };

    return (
        <div className="dashboard-layout">
            <header className="topbar">
                <button className="mobile-menu-toggle" onClick={() => setIsSidebarOpen(!isSidebarOpen)}>
                    {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
                </button>
                <div className="topbar-left">
                    <div className="brand-box">
                        <img src={logoImg} alt="StayZen" className="brand-logo" />
                        <h1 className="brand-text">StayZen</h1>
                    </div>
                    <div className="header-divider"></div>
                    <div className="title-section">
                        <h2 className="title-text">{getPageTitle()}</h2>
                        <div className="date-badge">
                            <CalendarClock size={16} />
                            <span>{new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                        </div>
                    </div>
                </div>

                <div className="topbar-center">
                    <div className="search-bar">
                        <Search size={18} className="search-icon" />
                        <input type="text" placeholder="Search for properties, users or transactions..." />
                    </div>
                </div>

                <div className="topbar-right">
                    <div className="action-icons">
                        <div className="notif-wrapper" ref={notifRef}>
                            <button className={`icon-btn ${isNotifOpen ? 'active' : ''}`} onClick={() => setIsNotifOpen(!isNotifOpen)}>
                                <Bell size={20} />
                                {unreadCount > 0 && <span className="notif-badge">{unreadCount}</span>}
                            </button>
                            {isNotifOpen && (
                                <div className="notif-dropdown">
                                    <div className="notif-header">
                                        <h3>Notifications</h3>
                                        {unreadCount > 0 && <button onClick={handleMarkAllRead}>Mark all as read</button>}
                                    </div>
                                    <div className="notif-list">
                                        {notifications.length > 0 ? notifications.map(n => (
                                            <div 
                                                key={n.id} 
                                                className={`notif-item ${!n.read ? 'unread' : ''}`}
                                                onClick={() => handleMarkAsRead(n.id)}
                                            >
                                                <div className="notif-icon-circle">
                                                    <Bell size={14} />
                                                </div>
                                                <div className="notif-content">
                                                    <p className="notif-title">{n.title}</p>
                                                    <p className="notif-msg">{n.message}</p>
                                                    <span className="notif-time">
                                                        {n.createdAt ? new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just now'}
                                                    </span>
                                                </div>
                                            </div>
                                        )) : (
                                            <div className="notif-empty">No new notifications</div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="user-profile-nav" ref={userMenuRef}>
                        <div className="profile-pill" onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}>
                            <div className="avatar">YA</div>
                            <div className="user-info">
                                <span className="user-name">Yashwanth</span>
                                <span className="user-role">Super Admin</span>
                            </div>
                            <ChevronDown size={14} className={`chevron ${isUserMenuOpen ? 'up' : ''}`} />
                        </div>

                        {isUserMenuOpen && (
                            <div className="user-dropdown">
                                <button className="dropdown-item">
                                    <User size={16} />
                                    <span>My Profile</span>
                                </button>
                                <button className="dropdown-item">
                                    <Settings size={16} />
                                    <span>Settings</span>
                                </button>
                                <div className="dropdown-divider"></div>
                                <button className="dropdown-item logout" onClick={onLogout}>
                                    <LogOut size={16} />
                                    <span>Log out</span>
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </header>
            <div className="main-container">
                <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
                
                <main className="page-content" onClick={() => window.innerWidth < 768 && setIsSidebarOpen(false)}>
                    <Outlet />
                </main>

                {/* Mobile Bottom Navigation */}
                <nav className="mobile-bottom-nav">
                    <button 
                        className={`nav-item ${location.pathname === '/dashboard' || location.pathname === '/' ? 'active' : ''}`}
                        onClick={() => navigate('/dashboard')}
                    >
                        <LayoutGrid size={22} />
                        <span>Home</span>
                    </button>
                    <button 
                        className={`nav-item ${location.pathname === '/properties' ? 'active' : ''}`}
                        onClick={() => navigate('/properties')}
                    >
                        <Building2 size={22} />
                        <span>Props</span>
                    </button>
                    <button 
                        className={`nav-item ${location.pathname === '/users' ? 'active' : ''}`}
                        onClick={() => navigate('/users')}
                    >
                        <Users size={22} />
                        <span>Users</span>
                    </button>
                    <button 
                        className={`nav-item ${location.pathname === '/bookings' ? 'active' : ''}`}
                        onClick={() => navigate('/bookings')}
                    >
                        <CalendarClock size={22} />
                        <span>Bookings</span>
                    </button>
                </nav>
            </div>
        </div>
    );
};

export default DashboardLayout;
