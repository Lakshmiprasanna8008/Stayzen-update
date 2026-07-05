import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Facebook, Twitter, Instagram, Linkedin, Mail, Phone, MapPin } from 'lucide-react';
import { db } from '../../firebase';
import { doc, getDocFromServer } from 'firebase/firestore';
import './Footer.css';

const defaultData = {
    description: 'Redefining modern living with curated spaces and seamless technology. Your journey to a perfect home starts here.',
    email: 'support@stayzen.in',
    phone: '+91 98765 43210',
    address: 'Hitech City, Hyderabad, Telangana, India',
    facebook: '', twitter: '', instagram: '', linkedin: '',
    copyrightText: 'StayZen. All rights reserved.',
};

// Ensure URL always has https:// prefix
const fixUrl = (url) => {
    if (!url || url === '#' || url.trim() === '') return null;
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    return 'https://' + url;
};

const Footer = () => {
    const [data, setData] = useState(defaultData);

    useEffect(() => {
        const fetchFooterData = async () => {
            try {
                const ref = doc(db, 'settings', 'footer');
                const snap = await getDocFromServer(ref);
                if (snap.exists()) {
                    setData(prev => ({ ...prev, ...snap.data() }));
                }
            } catch (err) {
                console.error('Footer fetch error:', err);
            }
        };
        fetchFooterData();
    }, []);

    return (
        <footer className="footer-root">
            <div className="footer-content">
                <div className="footer-section brand-info">
                    <Link to="/" className="footer-brand">
                        <img src="/logo.svg" className="footer-logo" alt="StayZen" />
                        <span className="brand-main">tay<span>Zen</span></span>
                    </Link>
                    <p className="footer-desc">{data.description}</p>
                    <div className="social-links">
                        <a href={fixUrl(data.facebook) || '#'} target={fixUrl(data.facebook) ? '_blank' : '_self'} rel="noopener noreferrer"><Facebook size={20} /></a>
                        <a href={fixUrl(data.twitter) || '#'} target={fixUrl(data.twitter) ? '_blank' : '_self'} rel="noopener noreferrer"><Twitter size={20} /></a>
                        <a href={fixUrl(data.instagram) || '#'} target={fixUrl(data.instagram) ? '_blank' : '_self'} rel="noopener noreferrer"><Instagram size={20} /></a>
                        <a href={fixUrl(data.linkedin) || '#'} target={fixUrl(data.linkedin) ? '_blank' : '_self'} rel="noopener noreferrer"><Linkedin size={20} /></a>
                    </div>
                </div>

                <div className="footer-section links-group">
                    <h3>Quick Links</h3>
                    <ul>
                        <li><Link to="/">Explore</Link></li>
                        <li><Link to="/about">About Us</Link></li>
                        <li><Link to="/blogs">Blogs</Link></li>
                        <li><Link to="/help">Help Center</Link></li>
                    </ul>
                </div>

                <div className="footer-section links-group">
                    <h3>Legal</h3>
                    <ul>
                        <li><Link to="/privacy">Privacy Policy</Link></li>
                        <li><Link to="/terms">Terms of Service</Link></li>
                        <li><Link to="/help">Cancellation Policy</Link></li>
                        <li><Link to="/contact">Contact Support</Link></li>
                    </ul>
                </div>

                <div className="footer-section contact-info">
                    <h3>Contact Us</h3>
                    <div className="contact-item">
                        <Mail size={18} />
                        <span>{data.email}</span>
                    </div>
                    <div className="contact-item">
                        <Phone size={18} />
                        <span>{data.phone}</span>
                    </div>
                    <div className="contact-item">
                        <MapPin size={18} />
                        <span>{data.address}</span>
                    </div>
                </div>
            </div>
            <div className="footer-bottom">
                <p>&copy; {new Date().getFullYear()} {data.copyrightText}</p>
            </div>
        </footer>
    );
};

export default Footer;


