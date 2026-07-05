import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, ChevronDown } from 'lucide-react';
import './PrivacyPolicy.css';

const policies = [
    {
        id: 1,
        title: '1. Information We Collect',
        content: "We collect personal details such as name, contact information, email address, and preferences, along with usage data including browsing history on our platform, search queries, booking history, and device information — all to improve our services.",
    },
    {
        id: 2,
        title: '2. How We Use Your Information',
        content: "Your information is used to process bookings and payments, improve StayZen's app and website experience, and send notifications, offers, and relevant updates. We never use your data for undisclosed purposes.",
    },
    {
        id: 3,
        title: '3. Data Protection',
        content: "Your data is stored securely and will never be sold to third parties. We use industry-standard encryption and multi-factor authentication to protect user accounts and sensitive information.",
    },
    {
        id: 4,
        title: '4. Cookies',
        content: "StayZen uses cookies to enhance your browsing experience, remember your preferences, and analyze platform performance. You can disable cookies in your browser settings; however, some features may not function correctly.",
    },
    {
        id: 5,
        title: '5. Third-Party Services',
        content: "We may use trusted third-party partners such as payment gateways (Razorpay) and analytics tools (Firebase Analytics). These partners adhere to strict data privacy standards and are contractually obligated to protect your data.",
    },
    {
        id: 6,
        title: '6. Your Rights',
        content: "You have the right to access, correct, or request deletion of your personal data at any time. To exercise these rights, please contact us at support@stayzen.in and we will respond within 7 business days.",
    },
    {
        id: 7,
        title: '7. Policy Updates',
        content: "StayZen may revise this Privacy Policy occasionally to reflect changes in our practices or legal requirements. We will notify you of significant changes via email or in-app notifications. Continued use of our services implies your acceptance of the updated policy.",
    },
];

const AccordionItem = ({ policy, index }) => {
    const [isOpen, setIsOpen] = useState(false);
    return (
        <motion.div
            className={`privacy-accordion-item ${isOpen ? 'open' : ''}`}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.07 + 0.2 }}
        >
            <button className="privacy-accordion-header" onClick={() => setIsOpen(!isOpen)}>
                <span className="privacy-number">0{policy.id}</span>
                <span className="privacy-title">{policy.title}</span>
                <ChevronDown size={20} className={`privacy-chevron ${isOpen ? 'rotated' : ''}`} />
            </button>
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        className="privacy-accordion-body"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: 'easeInOut' }}
                    >
                        <p>{policy.content}</p>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
};

const PrivacyPolicy = () => {
    return (
        <div className="privacy-page-container">
            <motion.div
                className="privacy-hero"
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
            >
                <div className="privacy-badge">
                    <Shield size={14} />
                    <span>DATA & PRIVACY</span>
                </div>
                <h1>Privacy <span>Policy</span></h1>
                <p>We're committed to protecting your personal data. Here's how we collect, use, and safeguard your information. Last updated: April 2025.</p>
            </motion.div>

            <div className="privacy-accordion-list">
                {policies.map((policy, index) => (
                    <AccordionItem key={policy.id} policy={policy} index={index} />
                ))}
            </div>

            <motion.div
                className="privacy-footer-note"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.8 }}
            >
                <Shield size={20} />
                <p>Your data is protected. For queries, contact <a href="mailto:support@stayzen.in">support@stayzen.in</a></p>
            </motion.div>
        </div>
    );
};

export default PrivacyPolicy;
