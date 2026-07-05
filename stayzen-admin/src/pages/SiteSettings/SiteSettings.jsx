import React, { useState, useEffect } from 'react';
import { db } from '../../firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import {
    Save, Loader2, CheckCircle, Globe, Mail, Phone, MapPin,
    Facebook, Twitter, Instagram, Linkedin, FileText, Info,
    Target, Users, Shield, Award
} from 'lucide-react';
import './SiteSettings.css';

const defaultFooter = {
    description: 'Redefining modern living with curated spaces and seamless technology. Your journey to a perfect home starts here.',
    email: 'support@stayzen.in',
    phone: '+91 98765 43210',
    address: 'Hitech City, Hyderabad, Telangana, India',
    facebook: '#', twitter: '#', instagram: '#', linkedin: '#',
    copyrightText: 'StayZen. All rights reserved.',
};

const defaultAbout = {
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

const SiteSettings = () => {
    const [activeTab, setActiveTab] = useState('footer');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);

    const [footerData, setFooterData] = useState(defaultFooter);
    const [aboutData, setAboutData] = useState(defaultAbout);

    useEffect(() => {
        const fetchAll = async () => {
            try {
                const [footerSnap, aboutSnap] = await Promise.all([
                    getDoc(doc(db, 'settings', 'footer')),
                    getDoc(doc(db, 'settings', 'about')),
                ]);
                if (footerSnap.exists()) setFooterData(p => ({ ...p, ...footerSnap.data() }));
                if (aboutSnap.exists()) setAboutData(p => ({ ...p, ...aboutSnap.data() }));
            } catch (err) {
                console.error('Error loading settings:', err);
            } finally {
                setLoading(false);
            }
        };
        fetchAll();
    }, []);

    const handleFooterChange = (e) => { setFooterData(p => ({ ...p, [e.target.name]: e.target.value })); setSaved(false); };
    const handleAboutChange = (e) => { setAboutData(p => ({ ...p, [e.target.name]: e.target.value })); setSaved(false); };

    // Auto-fix URLs before saving
    const fixUrl = (url) => {
        if (!url || url.trim() === '' || url === '#') return '';
        if (url.startsWith('http://') || url.startsWith('https://')) return url;
        return 'https://' + url.trim();
    };

    const sanitizedFooter = () => ({
        ...footerData,
        facebook: fixUrl(footerData.facebook),
        twitter: fixUrl(footerData.twitter),
        instagram: fixUrl(footerData.instagram),
        linkedin: fixUrl(footerData.linkedin),
    });

    const handleSave = async () => {
        setSaving(true);
        try {
            const now = new Date().toISOString();
            await Promise.all([
                setDoc(doc(db, 'settings', 'footer'), { ...sanitizedFooter(), updatedAt: now }, { merge: true }),
                setDoc(doc(db, 'settings', 'about'), { ...aboutData, updatedAt: now }, { merge: true }),
            ]);
            setSaved(true);
            setTimeout(() => setSaved(false), 3000);
        } catch (err) {
            console.error('Save error:', err);
            alert('Failed to save. Check console.');
        } finally {
            setSaving(false);
        }
    };

    if (loading) return (
        <div className="SiteSettings-site-settings-loading">
            <Loader2 size={32} className="SiteSettings-spin" />
            <p>Loading settings...</p>
        </div>
    );

    return (
        <div className="SiteSettings-site-settings-container">
            {/* Header */}
            <div className="SiteSettings-site-settings-header">
                <div className="SiteSettings-ss-header-left">
                    <div className="SiteSettings-ss-header-icon"><Globe size={22} /></div>
                    <div>
                        <h1>Users Site Settings</h1>
                        <p>Manage footer & About Us content for the live users website.</p>
                    </div>
                </div>
                <button
                    className={`SiteSettings-ss-save-btn ${saving ? 'SiteSettings-saving' : ''} ${saved ? 'SiteSettings-saved' : ''}`}
                    onClick={handleSave}
                    disabled={saving}
                >
                    {saving ? <><Loader2 size={16} className="SiteSettings-spin" /> Saving...</>
                        : saved ? <><CheckCircle size={16} /> Saved!</>
                        : <><Save size={16} /> Save All Changes</>}
                </button>
            </div>

            {/* Tabs */}
            <div className="SiteSettings-ss-tabs">
                <button className={`SiteSettings-ss-tab ${activeTab === 'footer' ? 'SiteSettings-active' : ''}`} onClick={() => setActiveTab('footer')}>
                    <FileText size={16} /> Footer Settings
                </button>
                <button className={`SiteSettings-ss-tab ${activeTab === 'about' ? 'SiteSettings-active' : ''}`} onClick={() => setActiveTab('about')}>
                    <Info size={16} /> About Us Page
                </button>
            </div>

            {/* ── FOOTER TAB ── */}
            {activeTab === 'footer' && (
                <div className="SiteSettings-site-settings-grid">
                    <div className="SiteSettings-ss-card SiteSettings-full-width">
                        <div className="SiteSettings-ss-card-header"><FileText size={18} /><h2>Brand Description</h2></div>
                        <div className="SiteSettings-ss-field">
                            <label>Footer Description Text</label>
                            <textarea name="description" value={footerData.description} onChange={handleFooterChange} rows={3} placeholder="Enter footer description..." />
                        </div>
                        <div className="SiteSettings-ss-field">
                            <label>Copyright Text</label>
                            <input type="text" name="copyrightText" value={footerData.copyrightText} onChange={handleFooterChange} placeholder="StayZen. All rights reserved." />
                        </div>
                    </div>

                    <div className="SiteSettings-ss-card">
                        <div className="SiteSettings-ss-card-header"><Mail size={18} /><h2>Contact Information</h2></div>
                        <div className="SiteSettings-ss-field">
                            <label><Mail size={14} /> Email</label>
                            <input type="email" name="email" value={footerData.email} onChange={handleFooterChange} placeholder="support@stayzen.in" />
                        </div>
                        <div className="SiteSettings-ss-field">
                            <label><Phone size={14} /> Phone</label>
                            <input type="text" name="phone" value={footerData.phone} onChange={handleFooterChange} placeholder="+91 XXXXX XXXXX" />
                        </div>
                        <div className="SiteSettings-ss-field">
                            <label><MapPin size={14} /> Address</label>
                            <input type="text" name="address" value={footerData.address} onChange={handleFooterChange} placeholder="City, State, India" />
                        </div>
                    </div>

                    <div className="SiteSettings-ss-card">
                        <div className="SiteSettings-ss-card-header"><Globe size={18} /><h2>Social Media Links</h2></div>
                        <div className="SiteSettings-ss-field">
                            <label><Facebook size={14} /> Facebook URL</label>
                            <input type="url" name="facebook" value={footerData.facebook} onChange={handleFooterChange} placeholder="https://facebook.com/stayzen" />
                        </div>
                        <div className="SiteSettings-ss-field">
                            <label><Twitter size={14} /> Twitter / X URL</label>
                            <input type="url" name="twitter" value={footerData.twitter} onChange={handleFooterChange} placeholder="https://twitter.com/stayzen" />
                        </div>
                        <div className="SiteSettings-ss-field">
                            <label><Instagram size={14} /> Instagram URL</label>
                            <input type="url" name="instagram" value={footerData.instagram} onChange={handleFooterChange} placeholder="https://instagram.com/stayzen" />
                        </div>
                        <div className="SiteSettings-ss-field">
                            <label><Linkedin size={14} /> LinkedIn URL</label>
                            <input type="url" name="linkedin" value={footerData.linkedin} onChange={handleFooterChange} placeholder="https://linkedin.com/company/stayzen" />
                        </div>
                    </div>
                </div>
            )}

            {/* ── ABOUT US TAB ── */}
            {activeTab === 'about' && (
                <div className="SiteSettings-site-settings-grid">
                    {/* Hero Section */}
                    <div className="SiteSettings-ss-card SiteSettings-full-width">
                        <div className="SiteSettings-ss-card-header"><Info size={18} /><h2>Hero Section</h2></div>
                        <div className="SiteSettings-ss-field">
                            <label>Page Title (H1)</label>
                            <input type="text" name="heroTitle" value={aboutData.heroTitle} onChange={handleAboutChange} placeholder="Redefining Modern Living Space" />
                        </div>
                        <div className="SiteSettings-ss-field">
                            <label>Hero Description</label>
                            <textarea name="heroDescription" value={aboutData.heroDescription} onChange={handleAboutChange} rows={3} placeholder="Brief intro about StayZen..." />
                        </div>
                    </div>

                    {/* Mission */}
                    <div className="SiteSettings-ss-card SiteSettings-full-width">
                        <div className="SiteSettings-ss-card-header"><Target size={18} /><h2>Our Mission</h2></div>
                        <div className="SiteSettings-ss-field">
                            <label>Mission Statement</label>
                            <textarea name="missionText" value={aboutData.missionText} onChange={handleAboutChange} rows={4} placeholder="Our mission is to..." />
                        </div>
                    </div>

                    {/* Stats */}
                    <div className="SiteSettings-ss-card SiteSettings-full-width">
                        <div className="SiteSettings-ss-card-header"><Award size={18} /><h2>Stats / Numbers</h2></div>
                        <div className="SiteSettings-ss-stats-grid">
                            {[1, 2, 3, 4].map(i => (
                                <div key={i} className="SiteSettings-ss-stat-group">
                                    <div className="SiteSettings-ss-field">
                                        <label>Stat {i} — Value</label>
                                        <input type="text" name={`stat${i}Value`} value={aboutData[`stat${i}Value`]} onChange={handleAboutChange} placeholder="12K+" />
                                    </div>
                                    <div className="SiteSettings-ss-field">
                                        <label>Stat {i} — Label</label>
                                        <input type="text" name={`stat${i}Label`} value={aboutData[`stat${i}Label`]} onChange={handleAboutChange} placeholder="Verified Listings" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Values */}
                    <div className="SiteSettings-ss-card SiteSettings-full-width">
                        <div className="SiteSettings-ss-card-header"><Users size={18} /><h2>Core Values (3 Cards)</h2></div>
                        <div className="SiteSettings-ss-values-grid">
                            {[1, 2, 3].map(i => (
                                <div key={i} className="SiteSettings-ss-value-group">
                                    <div className="SiteSettings-ss-field">
                                        <label>Value {i} — Title</label>
                                        <input type="text" name={`value${i}Title`} value={aboutData[`value${i}Title`]} onChange={handleAboutChange} placeholder="Trust & Safety" />
                                    </div>
                                    <div className="SiteSettings-ss-field">
                                        <label>Value {i} — Description</label>
                                        <textarea name={`value${i}Desc`} value={aboutData[`value${i}Desc`]} onChange={handleAboutChange} rows={2} placeholder="Description..." />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Note */}
            <div className="SiteSettings-ss-note">
                <CheckCircle size={16} />
                <p>Changes are saved to Firestore and reflect on the live users website automatically.</p>
            </div>
        </div>
    );
};

export default SiteSettings;
