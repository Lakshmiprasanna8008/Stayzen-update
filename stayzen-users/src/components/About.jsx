import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Info, Shield, Users, Target, Globe, Zap, Award } from 'lucide-react';
import { db } from '../firebase';
import { doc, getDocFromServer } from 'firebase/firestore';
import './About.css';

const defaultData = {
    heroTitle: 'Redefining Modern Living Space',
    heroDescription: 'StayZen is the next-generation housing ecosystem designed for the modern nomad, the professional, and the student. We bridge the gap between premium comfort and intelligent technology.',
    missionText: 'Our mission is to democratize access to premium living spaces through advanced AI-driven matching and secure transaction protocols. We believe that finding a home should be as easy as booking a flight, with zero compromises on safety or quality.',
    stat1Label: 'Verified Listings', stat1Value: '12K+',
    stat2Label: 'Active Users',      stat2Value: '45K+',
    stat3Label: 'Cities Covered',    stat3Value: '85+',
    stat4Label: 'Booking Success',   stat4Value: '99.9%',
    value1Title: 'Trust & Safety',
    value1Desc: 'Every property goes through a rigorous 50-point verification check by our security protocols.',
    value2Title: 'User Experience',
    value2Desc: 'We prioritize a seamless, intuitive interface that makes finding your next home effortless.',
    value3Title: 'Community First',
    value3Desc: 'Building a global ecosystem of happy residents and reliable property owners.',
};

const About = () => {
    const [data, setData] = useState(defaultData);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetch = async () => {
            try {
                const snap = await getDocFromServer(doc(db, 'settings', 'about'));
                if (snap.exists()) setData(prev => ({ ...prev, ...snap.data() }));
            } catch (e) {
                console.error('About fetch error:', e);
            } finally {
                setLoading(false);
            }
        };
        fetch();
    }, []);

    const stats = [
        { label: data.stat1Label, value: data.stat1Value, icon: <Shield className="stat-icon" /> },
        { label: data.stat2Label, value: data.stat2Value, icon: <Users className="stat-icon" /> },
        { label: data.stat3Label, value: data.stat3Value, icon: <Globe className="stat-icon" /> },
        { label: data.stat4Label, value: data.stat4Value, icon: <Zap className="stat-icon" /> },
    ];

    const values = [
        { title: data.value1Title, description: data.value1Desc, icon: <Shield size={24} /> },
        { title: data.value2Title, description: data.value2Desc, icon: <Award size={24} /> },
        { title: data.value3Title, description: data.value3Desc, icon: <Users size={24} /> },
    ];

    if (loading) return <div className="about-loading"><div className="about-spinner" /></div>;

    return (
        <div className="intel-about-container">
            <motion.div
                className="about-hero glass-panel"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
            >
                <div className="hero-content">
                    <div className="about-badge">
                        <Info size={14} />
                        <span>ABOUT STAYZEN</span>
                    </div>
                    <h1>{data.heroTitle}</h1>
                    <p>{data.heroDescription}</p>
                </div>
                <div className="hero-visual">
                    <img src="https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1200&q=100" alt="Team" />
                    <div className="visual-overlay" />
                </div>
            </motion.div>

            <div className="stats-grid">
                {stats.map((stat, index) => (
                    <motion.div
                        key={index}
                        className="stat-card"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.1 + 0.3 }}
                    >
                        <div className="stat-header">
                            {stat.icon}
                            <span className="stat-value">{stat.value}</span>
                        </div>
                        <span className="stat-label">{stat.label}</span>
                    </motion.div>
                ))}
            </div>

            <div className="about-section">
                <div className="section-title-box">
                    <Target className="section-icon" />
                    <h2>Our Mission</h2>
                </div>
                <div className="mission-content glass-panel">
                    <p>{data.missionText}</p>
                </div>
            </div>

            <div className="values-grid">
                {values.map((value, index) => (
                    <motion.div
                        key={index}
                        className="value-card glass-panel"
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.1 + 0.6 }}
                    >
                        <div className="value-icon-box">{value.icon}</div>
                        <h3>{value.title}</h3>
                        <p>{value.description}</p>
                    </motion.div>
                ))}
            </div>

            <footer className="about-footer">
                <div className="footer-line" />
                <p>© {new Date().getFullYear()} StayZen. All rights reserved.</p>
            </footer>
        </div>
    );
};

export default About;
