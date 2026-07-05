import React, { useState, useEffect } from 'react';
import './Settings.css';
import { db, storage } from '../../firebase';
import { doc, getDoc, setDoc, collection, onSnapshot, addDoc, deleteDoc, updateDoc, query, orderBy } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { CreditCard, Percent, Save, RefreshCw, Plus, Trash2, Image as ImageIcon, Loader2, FileText, Bell, ChevronDown, ChevronUp } from 'lucide-react';

const Settings = () => {
    const [activeTab, setActiveTab] = useState('payouts');

    // ── PAYOUTS ──────────────────────────────────────────
    const [commissions, setCommissions] = useState({ adminCommission: 10, vendorShare: 90 });
    const [isSaving, setIsSaving] = useState(false);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchSettings = async () => {
            try {
                const docSnap = await getDoc(doc(db, 'settings', 'payouts'));
                if (docSnap.exists()) setCommissions(docSnap.data());
            } catch (error) {
                console.error("Error fetching settings:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchSettings();
    }, []);

    const handleSavePayouts = async () => {
        setIsSaving(true);
        try {
            await setDoc(doc(db, 'settings', 'payouts'), commissions);
            alert("Payout settings updated successfully!");
        } catch (error) {
            console.error("Save error:", error);
            alert("Failed to save. Check console.");
        } finally {
            setIsSaving(false);
        }
    };

    // ── BANNERS ───────────────────────────────────────────
    const [banners, setBanners] = useState([]);
    const [bannerUploading, setBannerUploading] = useState(false);

    useEffect(() => {
        if (activeTab !== 'banners') return;
        const unsub = onSnapshot(query(collection(db, 'banners'), orderBy('createdAt', 'desc')), snap => {
            setBanners(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        });
        return unsub;
    }, [activeTab]);

    const handleBannerUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setBannerUploading(true);
        try {
            const storageRef = ref(storage, `banners/${Date.now()}_${file.name}`);
            const snap = await uploadBytes(storageRef, file);
            const url = await getDownloadURL(snap.ref);
            await addDoc(collection(db, 'banners'), {
                url,
                storagePath: snap.ref.fullPath,
                name: file.name,
                createdAt: new Date().toISOString()
            });
        } catch (err) { console.error(err); alert("Upload failed."); }
        finally { setBannerUploading(false); e.target.value = ''; }
    };

    const handleDeleteBanner = async (banner) => {
        if (!window.confirm("Delete this banner?")) return;
        try {
            if (banner.storagePath) await deleteObject(ref(storage, banner.storagePath));
            await deleteDoc(doc(db, 'banners', banner.id));
        } catch (err) { console.error(err); }
    };

    // ── FAQs ─────────────────────────────────────────────
    const [faqs, setFaqs] = useState([]);
    const [faqForm, setFaqForm] = useState({ question: '', answer: '' });
    const [showFaqForm, setShowFaqForm] = useState(false);
    const [expandedFaq, setExpandedFaq] = useState(null);

    useEffect(() => {
        if (activeTab !== 'faq') return;
        const unsub = onSnapshot(query(collection(db, 'faqs'), orderBy('createdAt', 'asc')), snap => {
            setFaqs(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        });
        return unsub;
    }, [activeTab]);

    const handleAddFaq = async (e) => {
        e.preventDefault();
        if (!faqForm.question || !faqForm.answer) return;
        try {
            await addDoc(collection(db, 'faqs'), { ...faqForm, createdAt: new Date().toISOString() });
            setFaqForm({ question: '', answer: '' });
            setShowFaqForm(false);
        } catch (err) { console.error(err); }
    };

    const handleDeleteFaq = async (id) => {
        if (!window.confirm("Delete this FAQ?")) return;
        await deleteDoc(doc(db, 'faqs', id));
    };

    // ── LEGAL ─────────────────────────────────────────────
    const [legal, setLegal] = useState({ terms: '', privacy: '' });
    const [legalSaving, setLegalSaving] = useState(false);

    useEffect(() => {
        if (activeTab !== 'legal') return;
        const fetchLegal = async () => {
            try {
                const snap = await getDoc(doc(db, 'settings', 'legal'));
                if (snap.exists()) setLegal(snap.data());
            } catch (err) { console.error(err); }
        };
        fetchLegal();
    }, [activeTab]);

    const handleSaveLegal = async () => {
        setLegalSaving(true);
        try {
            await setDoc(doc(db, 'settings', 'legal'), legal);
            alert("Legal documents saved!");
        } catch (err) { console.error(err); alert("Save failed."); }
        finally { setLegalSaving(false); }
    };

    // ── NOTIFICATIONS ─────────────────────────────────────
    const [notifSettings, setNotifSettings] = useState({
        bookingAlerts: true,
        propertyAlerts: true,
        paymentAlerts: true,
        feedbackAlerts: false,
    });
    const [notifSaving, setNotifSaving] = useState(false);

    useEffect(() => {
        if (activeTab !== 'notifications') return;
        const fetchNotif = async () => {
            try {
                const snap = await getDoc(doc(db, 'settings', 'notifications'));
                if (snap.exists()) setNotifSettings(snap.data());
            } catch (err) { console.error(err); }
        };
        fetchNotif();
    }, [activeTab]);

    const handleSaveNotif = async () => {
        setNotifSaving(true);
        try {
            await setDoc(doc(db, 'settings', 'notifications'), notifSettings);
            alert("Notification preferences saved!");
        } catch (err) { console.error(err); }
        finally { setNotifSaving(false); }
    };

    return (
        <div className="Settings-settings-page">
            <div className="Settings-page-header">
                <h1>Platform Settings</h1>
                <p>Manage commissions, banners, FAQs, legal content, and notification preferences.</p>
            </div>

            <div className="Settings-settings-container">
                <aside className="Settings-settings-sidebar">
                    <button className={activeTab === 'payouts' ? 'Settings-active' : ''} onClick={() => setActiveTab('payouts')}>Payouts & Commission</button>
                    <button className={activeTab === 'banners' ? 'Settings-active' : ''} onClick={() => setActiveTab('banners')}>Homepage Banners</button>
                    <button className={activeTab === 'faq' ? 'Settings-active' : ''} onClick={() => setActiveTab('faq')}>FAQs</button>
                    <button className={activeTab === 'legal' ? 'Settings-active' : ''} onClick={() => setActiveTab('legal')}>Terms & Privacy</button>
                    <button className={activeTab === 'notifications' ? 'Settings-active' : ''} onClick={() => setActiveTab('notifications')}>App Notifications</button>
                </aside>

                <div className="Settings-settings-content">

                    {/* ─── PAYOUTS ─── */}
                    {activeTab === 'payouts' && (
                        <div className="Settings-cms-section">
                            <div className="Settings-section-head">
                                <CreditCard color="#45A194" />
                                <h3>Payouts & Commissions</h3>
                            </div>
                            <p className="Settings-section-desc">Define the global default split ratio for every check-in settlement. Per-property commissions can be overridden in the Properties page.</p>

                            {isLoading ? <div className="Settings-loading-state">Loading...</div> : (
                                <>
                                    <div className="Settings-commission-grid">
                                        <div className="Settings-commission-box">
                                            <div className="Settings-box-label">ADMIN COMMISSION (%)</div>
                                            <div className="Settings-perc-input-wrap">
                                                <Percent size={18} />
                                                <input
                                                    type="number"
                                                    min={0} max={100}
                                                    value={commissions.adminCommission}
                                                    onChange={(e) => {
                                                        const val = Math.min(100, Math.max(0, parseInt(e.target.value) || 0));
                                                        setCommissions({ adminCommission: val, vendorShare: 100 - val });
                                                    }}
                                                />
                                            </div>
                                            <span className="Settings-helper">Percentage that goes to StayZen platform.</span>
                                        </div>
                                        <div className="Settings-commission-box Settings-vendor">
                                            <div className="Settings-box-label">VENDOR EARNINGS (%)</div>
                                            <div className="Settings-perc-input-wrap">
                                                <Percent size={18} />
                                                <input type="number" disabled value={commissions.vendorShare} />
                                            </div>
                                            <span className="Settings-helper">Calculated automatically (100 - Admin %).</span>
                                        </div>
                                    </div>

                                    <div className="Settings-split-visualizer">
                                        <div className="Settings-split-labels">
                                            <span>WE GET: {commissions.adminCommission}%</span>
                                            <span>VENDOR GETS: {commissions.vendorShare}%</span>
                                        </div>
                                        <div className="Settings-split-bar-preview">
                                            <div className="Settings-admin-bar" style={{ width: `${commissions.adminCommission}%` }}></div>
                                            <div className="Settings-vendor-bar" style={{ width: `${commissions.vendorShare}%` }}></div>
                                        </div>
                                    </div>

                                    <button className="Settings-save-settings-btn" onClick={handleSavePayouts} disabled={isSaving}>
                                        {isSaving ? <RefreshCw className="Settings-spin" size={20} /> : <Save size={20} />}
                                        {isSaving ? 'UPDATING...' : 'SAVE SETTINGS'}
                                    </button>
                                </>
                            )}
                        </div>
                    )}

                    {/* ─── BANNERS ─── */}
                    {activeTab === 'banners' && (
                        <div className="Settings-cms-section">
                            <div className="Settings-section-head">
                                <ImageIcon color="#45A194" />
                                <h3>Homepage Banners</h3>
                            </div>
                            <p className="Settings-section-desc">Upload images that appear as banners/carousels on the users app homepage.</p>

                            <div className="Settings-banner-upload-zone">
                                <label htmlFor="banner-upload" className={`Settings-banner-upload-label ${bannerUploading ? 'Settings-uploading' : ''}`}>
                                    {bannerUploading ? <><Loader2 className="Settings-spinning" size={24} /> Uploading...</> : <><ImageIcon size={24} /> + Upload New Banner</>}
                                </label>
                                <input
                                    id="banner-upload"
                                    type="file"
                                    accept="image/*"
                                    style={{ display: 'none' }}
                                    onChange={handleBannerUpload}
                                    disabled={bannerUploading}
                                />
                            </div>

                            <div className="Settings-banner-grid">
                                {banners.length === 0 ? (
                                    <div className="Settings-empty-state">No banners uploaded yet.</div>
                                ) : banners.map(b => (
                                    <div key={b.id} className="Settings-banner-item">
                                        <img src={b.url} alt={b.name} className="Settings-banner-preview-img" />
                                        <div className="Settings-banner-item-footer">
                                            <span className="Settings-banner-name">{b.name}</span>
                                            <button className="Settings-del-banner" onClick={() => handleDeleteBanner(b)}>
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* ─── FAQs ─── */}
                    {activeTab === 'faq' && (
                        <div className="Settings-cms-section">
                            <div className="Settings-section-head-row">
                                <div className="Settings-section-head">
                                    <FileText color="#45A194" />
                                    <h3>FAQs Management</h3>
                                </div>
                                <button className="Settings-add-btn" onClick={() => setShowFaqForm(!showFaqForm)}>
                                    {showFaqForm ? 'Cancel' : <><Plus size={16} /> Add FAQ</>}
                                </button>
                            </div>
                            <p className="Settings-section-desc">These FAQs appear in the Help Center of the user and vendor apps.</p>

                            {showFaqForm && (
                                <form className="Settings-faq-form" onSubmit={handleAddFaq}>
                                    <input
                                        placeholder="Question (e.g. How to register as a host?)"
                                        value={faqForm.question}
                                        onChange={e => setFaqForm({ ...faqForm, question: e.target.value })}
                                        required
                                    />
                                    <textarea
                                        placeholder="Answer..."
                                        value={faqForm.answer}
                                        onChange={e => setFaqForm({ ...faqForm, answer: e.target.value })}
                                        required
                                        rows={4}
                                    />
                                    <button type="submit" className="Settings-save-btn">Save FAQ</button>
                                </form>
                            )}

                            <div className="Settings-faq-list">
                                {faqs.length === 0 ? (
                                    <div className="Settings-empty-state">No FAQs added yet.</div>
                                ) : faqs.map(faq => (
                                    <div key={faq.id} className="Settings-faq-item">
                                        <div className="Settings-faq-header" onClick={() => setExpandedFaq(expandedFaq === faq.id ? null : faq.id)}>
                                            <h4>{faq.question}</h4>
                                            <div className="Settings-faq-actions">
                                                <button className="Settings-icon-btn Settings-delete" onClick={(e) => { e.stopPropagation(); handleDeleteFaq(faq.id); }}>
                                                    <Trash2 size={14} />
                                                </button>
                                                {expandedFaq === faq.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                            </div>
                                        </div>
                                        {expandedFaq === faq.id && (
                                            <p className="Settings-faq-answer">{faq.answer}</p>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* ─── LEGAL ─── */}
                    {activeTab === 'legal' && (
                        <div className="Settings-cms-section">
                            <div className="Settings-section-head">
                                <FileText color="#45A194" />
                                <h3>Legal Documents</h3>
                            </div>
                            <p className="Settings-section-desc">These documents are displayed in the user and vendor apps under Terms & Privacy.</p>

                            <div className="Settings-legal-editor">
                                <label>Terms and Conditions</label>
                                <textarea
                                    placeholder="Write Terms and Conditions here..."
                                    value={legal.terms}
                                    onChange={e => setLegal({ ...legal, terms: e.target.value })}
                                    rows={10}
                                />
                            </div>
                            <div className="Settings-legal-editor" style={{ marginTop: '20px' }}>
                                <label>Privacy Policy</label>
                                <textarea
                                    placeholder="Write Privacy Policy here..."
                                    value={legal.privacy}
                                    onChange={e => setLegal({ ...legal, privacy: e.target.value })}
                                    rows={10}
                                />
                            </div>
                            <button className="Settings-save-settings-btn" onClick={handleSaveLegal} disabled={legalSaving}>
                                {legalSaving ? <RefreshCw className="Settings-spin" size={20} /> : <Save size={20} />}
                                {legalSaving ? 'SAVING...' : 'SAVE LEGAL DOCS'}
                            </button>
                        </div>
                    )}

                    {/* ─── NOTIFICATIONS ─── */}
                    {activeTab === 'notifications' && (
                        <div className="Settings-cms-section">
                            <div className="Settings-section-head">
                                <Bell color="#45A194" />
                                <h3>Admin Notification Preferences</h3>
                            </div>
                            <p className="Settings-section-desc">Control which events trigger admin notifications in the dashboard.</p>

                            <div className="Settings-notif-list">
                                {[
                                    { key: 'bookingAlerts', label: 'New Booking Alerts', desc: 'Get notified when a new booking is made.' },
                                    { key: 'propertyAlerts', label: 'Property Submission Alerts', desc: 'Get notified when a vendor submits a new property.' },
                                    { key: 'paymentAlerts', label: 'Payment Settlement Alerts', desc: 'Get notified when a payment is processed or failed.' },
                                    { key: 'feedbackAlerts', label: 'User Feedback Alerts', desc: 'Get notified when a user submits a review or feedback.' },
                                ].map(item => (
                                    <div key={item.key} className="Settings-notif-row">
                                        <div className="Settings-notif-info">
                                            <span className="Settings-notif-label">{item.label}</span>
                                            <span className="Settings-notif-desc">{item.desc}</span>
                                        </div>
                                        <label className="Settings-toggle-switch">
                                            <input
                                                type="checkbox"
                                                checked={!!notifSettings[item.key]}
                                                onChange={e => setNotifSettings({ ...notifSettings, [item.key]: e.target.checked })}
                                            />
                                            <span className="Settings-toggle-slider"></span>
                                        </label>
                                    </div>
                                ))}
                            </div>

                            <button className="Settings-save-settings-btn" onClick={handleSaveNotif} disabled={notifSaving}>
                                {notifSaving ? <RefreshCw className="Settings-spin" size={20} /> : <Save size={20} />}
                                {notifSaving ? 'SAVING...' : 'SAVE PREFERENCES'}
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Settings;
