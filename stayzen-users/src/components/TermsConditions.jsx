import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FileText, ChevronDown } from 'lucide-react';
import './TermsConditions.css';

const terms = [
    {
        id: 1,
        title: '1. Acceptance of Terms',
        content: "By accessing or using StayZen's services, you agree to comply with and be bound by these Terms and Conditions. If you do not agree with any part of these terms, you may not use our services.",
    },
    {
        id: 2,
        title: '2. Services Overview',
        content: "StayZen is an online platform that connects users with verified PGs, hostels, and rental properties. We act as an intermediary between property owners and tenants. StayZen does not own or manage any of the listed properties.",
    },
    {
        id: 3,
        title: '3. User Responsibilities',
        content: "You must provide accurate information when creating an account or booking a property. You agree not to misuse, duplicate, or resell StayZen's content or listings. Any fraudulent activity will result in account termination.",
    },
    {
        id: 4,
        title: '4. Payments and Refunds',
        content: "All transactions must be completed through StayZen's secure payment channels. Refunds, if applicable, are subject to our cancellation policy. Partial refunds or full refunds depend on the property owner's policy and the time of cancellation.",
    },
    {
        id: 5,
        title: '5. Property Verification',
        content: "StayZen verifies listings based on available data and third-party checks. However, StayZen is not liable for inaccuracies provided by property owners. We encourage users to verify property details before booking.",
    },
    {
        id: 6,
        title: '6. Limitation of Liability',
        content: "StayZen is not responsible for any loss, damage, or dispute arising from your stay arrangements. We provide a platform for connection and are not liable for the quality of accommodations or services rendered by property owners.",
    },
    {
        id: 7,
        title: '7. Changes to Terms',
        content: "StayZen reserves the right to modify these terms at any time. Users are encouraged to review them periodically. Continued use of the platform after changes indicates your acceptance of the revised terms.",
    },
];

const AccordionItem = ({ term, index }) => {
    const [isOpen, setIsOpen] = useState(false);
    return (
        <motion.div
            className={`terms-accordion-item ${isOpen ? 'open' : ''}`}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.07 + 0.2 }}
        >
            <button className="terms-accordion-header" onClick={() => setIsOpen(!isOpen)}>
                <span className="terms-number">0{term.id}</span>
                <span className="terms-title">{term.title}</span>
                <ChevronDown size={20} className={`terms-chevron ${isOpen ? 'rotated' : ''}`} />
            </button>
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        className="terms-accordion-body"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: 'easeInOut' }}
                    >
                        <p>{term.content}</p>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
};

const TermsConditions = () => {
    return (
        <div className="terms-page-container">
            <motion.div
                className="terms-hero"
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
            >
                <div className="terms-badge">
                    <FileText size={14} />
                    <span>LEGAL DOCUMENT</span>
                </div>
                <h1>Terms & <span>Conditions</span></h1>
                <p>Please read these terms carefully before using StayZen's services. Last updated: April 2025.</p>
            </motion.div>

            <div className="terms-accordion-list">
                {terms.map((term, index) => (
                    <AccordionItem key={term.id} term={term} index={index} />
                ))}
            </div>

            <motion.div
                className="terms-footer-note"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.8 }}
            >
                <p>For any questions regarding these terms, contact us at <a href="mailto:support@stayzen.in">support@stayzen.in</a></p>
            </motion.div>
        </div>
    );
};

export default TermsConditions;
