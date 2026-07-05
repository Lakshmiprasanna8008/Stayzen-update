import React from 'react';
import { motion } from 'framer-motion';
import { Mail, Phone, Globe, MapPin, Users, MessageCircle } from 'lucide-react';
import './ContactUs.css';

const ContactUs = () => {
    const contactDetails = [
        {
            icon: <Mail size={24} />,
            label: 'Email',
            value: 'support@stayzen.in',
            href: 'mailto:support@stayzen.in',
        },
        {
            icon: <Phone size={24} />,
            label: 'Phone',
            value: '+91-XXXXXXXXXX',
            href: 'tel:+91XXXXXXXXXX',
        },
        {
            icon: <Globe size={24} />,
            label: 'Website',
            value: 'www.stayzen.in',
            href: 'https://www.stayzen.in',
        },
        {
            icon: <MapPin size={24} />,
            label: 'Address',
            value: 'StayZen Pvt. Ltd., Hyderabad, Telangana, India',
            href: null,
        },
    ];

    return (
        <div className="contact-page-container">
            <motion.div
                className="contact-hero"
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
            >
                <div className="contact-hero-badge">
                    <MessageCircle size={14} />
                    <span>GET IN TOUCH</span>
                </div>
                <h1>Contact <span>Us</span></h1>
                <p>We're here to help! Reach out to us through any of the channels below and we'll get back to you as soon as possible.</p>
            </motion.div>

            <div className="contact-cards-grid">
                {contactDetails.map((item, index) => (
                    <motion.div
                        key={index}
                        className="contact-card"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.1 + 0.2 }}
                    >
                        <div className="contact-card-icon">{item.icon}</div>
                        <p className="contact-card-label">{item.label}</p>
                        {item.href ? (
                            <a href={item.href} className="contact-card-value">{item.value}</a>
                        ) : (
                            <p className="contact-card-value">{item.value}</p>
                        )}
                    </motion.div>
                ))}
            </div>

            <motion.div
                className="contact-partnership-box"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 }}
            >
                <div className="partnership-icon-box">
                    <Users size={28} />
                </div>
                <div className="partnership-text">
                    <h3>Property Owners & Partnerships</h3>
                    <p>For property enrollment or partnership inquiries, please reach out to us at</p>
                    <a href="mailto:partners@stayzen.in">partners@stayzen.in</a>
                </div>
            </motion.div>
        </div>
    );
};

export default ContactUs;
