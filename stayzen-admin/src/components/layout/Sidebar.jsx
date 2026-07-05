import React from 'react';
import { NavLink } from 'react-router-dom';
import {
    LayoutDashboard,
    Building2,
    CalendarClock,
    Tag,
    MessageSquare,
    LifeBuoy,
    Users,
    Bell,
    Settings,
    LogOut,
    BookOpen,
    X,
    Globe,
    Landmark
} from 'lucide-react';
import './Sidebar.css';

const Sidebar = ({ isOpen, onClose }) => {
    const menuItems = [
        { title: 'Dashboard', path: '/dashboard', icon: <LayoutDashboard size={20} /> },
        { title: 'Properties', path: '/properties', icon: <Building2 size={20} /> },
        { title: 'Bank Approvals', path: '/bank-approvals', icon: <Landmark size={20} /> },
        { title: 'Bookings', path: '/bookings', icon: <CalendarClock size={20} /> },
        { title: 'Feedback', path: '/feedback', icon: <MessageSquare size={20} /> },
        { title: 'Blogs', path: '/blogs', icon: <BookOpen size={20} /> },
        { title: 'Help Center', path: '/help-center', icon: <LifeBuoy size={20} /> },
        { title: 'Roommate Matching', path: '/roommate-matching', icon: <Users size={20} /> },
        { title: 'Users', path: '/users', icon: <Users size={20} /> },
        { title: 'Site Settings', path: '/site-settings', icon: <Globe size={20} /> },
    ];

    return (
        <>
            {isOpen && window.innerWidth < 768 && (
                <div className="sidebar-overlay" onClick={onClose}></div>
            )}
            <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
                <div className="sidebar-mobile-header">
                    <div className="sidebar-brand">StayZen Admin</div>
                    <button className="sidebar-close-btn" onClick={onClose}>
                        <X size={20} />
                    </button>
                </div>
                
                <nav className="sidebar-nav">
                    {menuItems.map((item, index) => (
                        <NavLink
                            key={index}
                            to={item.path}
                            className={({ isActive }) => (isActive ? 'sidebar-item active' : 'sidebar-item')}
                            onClick={() => {
                                if (window.innerWidth < 768) onClose();
                            }}
                        >
                            <span className="sidebar-icon">{item.icon}</span>
                            <span className="sidebar-title">{item.title}</span>
                        </NavLink>
                    ))}
                </nav>

                <div className="sidebar-footer">
                    <div className="admin-profile-pill">
                        <div className="admin-avatar">YA</div>
                        <div className="admin-info">
                            <span className="name">Yashwanth</span>
                            <span className="role">Super Admin</span>
                        </div>
                    </div>
                </div>
            </aside>
        </>
    );
};

export default Sidebar;
