import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    X, MapPin, Star, Home, Wifi, Coffee, Wind, Shield,
    ChevronLeft, ChevronRight, Users, Briefcase, Calendar,
    Phone, CheckCircle2, Sparkles, ArrowRight, Zap, Bell, MessageSquare
} from 'lucide-react';
import { createBooking, notifyAdmin, requestAvailabilityNotification } from '../services/dataService';
import { auth } from '../firebase';
import './PropertyModal.css';

const formatTime12h = (timeStr) => {
    if (!timeStr) return '';
    const parts = timeStr.split(':');
    if (parts.length >= 2) {
        let hours = parseInt(parts[0], 10);
        const minutes = parts[1].slice(0, 2);
        const ampm = hours >= 12 ? 'PM' : 'AM';
        hours = hours % 12;
        hours = hours ? hours : 12;
        return `${hours}:${minutes} ${ampm}`;
    }
    return timeStr;
};

const PropertyModal = ({ property, onClose, onStartChat }) => {
    const navigate = useNavigate();
    const [currentImg, setCurrentImg] = useState(0);
    const [step, setStep] = useState(1);
    const [bookingData, setBookingData] = useState({
        name: auth.currentUser?.displayName || '',
        phone: '',
        moveInDate: new Date().toISOString().split('T')[0]
    });
    const [isSubmitting, setIsSubmitting] = useState(false);

    if (!property) return null;

    const title = property.propertyName || property.name || 'Premium Property';
    const isRoom = (property.propertyType || property.type)?.toLowerCase().includes('room');
    const displayRent = property.rent || 'Price on Request';
    const location = property.location || (property.city ? `${property.city}, ${property.state}` : 'Premium Location');
    const images = property.imageUrls || property.images || [];
    const isAvailable = property.emptyUnits > 0;

    let period = '';
    if (displayRent !== 'Price on Request') {
        const rt = property.rentType?.toLowerCase();
        if (rt === 'daywise' || rt === 'daily' || property.dailyRent) period = '/day';
        else if (rt === 'weekly' || property.weeklyRent) period = '/wk';
        else period = '/mo';
    }

    const handleInitializeBooking = () => {
        if (!auth.currentUser) {
            navigate('/auth');
            return;
        }
        setStep(2);
    };

    const handleBooking = async () => {
        if (!bookingData.phone || !bookingData.name) {
            alert("Please provide valid contact details.");
            return;
        }

        setIsSubmitting(true);
        try {
            await createBooking({
                ...bookingData,
                userId: auth.currentUser.uid,
                userEmail: auth.currentUser.email,
                propertyId: property.id,
                propertyName: title,
                rent: displayRent,
                status: 'Initial'
            });
            setStep(3);
            notifyAdmin('New Booking Interest', `${bookingData.name} is interested in ${title}.`);
        } catch (error) {
            alert("Connection error. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <motion.div className="hq-modal-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={onClose}>
            <motion.div
                className="hq-modal-content"
                initial={{ y: 50, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                onClick={(e) => e.stopPropagation()}
            >
                <button className="hq-close-btn" onClick={onClose}><X size={24} /></button>

                <div className="hq-modal-grid">
                    <div className="hq-visual-panel">
                        <div className="hq-stage">
                            <AnimatePresence mode="wait">
                                <motion.img
                                    key={currentImg}
                                    src={images[currentImg] || 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&q=80&w=1000'}
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    transition={{ duration: 0.5 }}
                                />
                            </AnimatePresence>
                            <div className="hq-stage-nav">
                                <button onClick={() => setCurrentImg((prev) => (prev - 1 + images.length) % images.length)}><ChevronLeft /></button>
                                <button onClick={() => setCurrentImg((prev) => (prev + 1) % images.length)}><ChevronRight /></button>
                            </div>
                        </div>
                        <div className="hq-thumb-grid">
                            {images.map((img, i) => (
                                <div key={i} className={`hq-thumb ${i === currentImg ? 'active' : ''}`} onClick={() => setCurrentImg(i)}>
                                    <img src={img} alt="Thumbnail" />
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="hq-info-panel">
                        {step === 1 && (
                            <>
                                <div className="hq-info-header">
                                    <span className="hq-cat-tag">{property.type}</span>
                                    <h1>{title}</h1>
                                    <div className="hq-loc-vial">
                                        <MapPin size={16} />
                                        <span>{location}</span>
                                    </div>
                                </div>

                                <div className="hq-price-card">
                                    <div className="price-info">
                                        <label>Rent Amount</label>
                                        <span className="val">{displayRent} <small style={{ fontSize: '14px', fontWeight: 'normal' }}>{period}</small></span>
                                    </div>
                                    <div className="status-pill">
                                        <div className="dot" />
                                        <span>Live Listing</span>
                                    </div>
                                </div>

                                <div className="hq-specs-box">
                                    <div className="spec-node">
                                        <label>Availability</label>
                                        <span className={isAvailable ? 'text-pos' : 'text-neg'}>
                                            {isAvailable ? `${property.emptyUnits} Units Left` : 'Fully Booked'}
                                        </span>
                                    </div>
                                    <div className="spec-node">
                                        <label>Advance</label>
                                        <span>{property.advancePayment ? `₹${property.advancePayment}` : '1 Month'}</span>
                                    </div>
                                    <div className="spec-node">
                                        <label>Notice Period</label>
                                        <span>{property.noticePeriod || ((property.propertyType === 'Hotel' || property.propertyType === 'Room' || property.type === 'Hotel' || property.type === 'Room') ? 'No Notice' : '1 Month')}</span>
                                    </div>
                                    {(property.propertyType === 'Hotel' || property.propertyType === 'Room' || property.type === 'Hotel' || property.type === 'Room') && (
                                        <div className="spec-node" style={{ gridColumn: '1 / -1' }}>
                                            <label>Timing Policy</label>
                                            <span style={{ fontSize: '13px', color: '#475569', fontWeight: '600' }}>
                                                Today at {formatTime12h(property.checkInTime || property.features?.checkInTime || '12:00')} to Tomorrow at {formatTime12h(property.checkOutTime || property.features?.checkOutTime || '11:00')} (Flexible check-in/out based on availability)
                                            </span>
                                        </div>
                                    )}
                                </div>

                                <div className="hq-amenities">
                                    <h3>Infrastructure & Amenities</h3>
                                    <div className="hq-badge-grid">
                                        {property.wifiAvailable === 'Yes' && <div className="hq-badge"><Wifi size={14} /> WiFi</div>}
                                        {property.powerBackup === 'Yes' && <div className="hq-badge"><Zap size={14} /> Power</div>}
                                        {property.parkingSpace === 'Yes' && <div className="hq-badge"><Briefcase size={14} /> Parking</div>}
                                        {property.waterAvailability === 'Yes' && <div className="hq-badge"><Wind size={14} /> Water</div>}
                                        {property.liftAvailable === 'Yes' && <div className="hq-badge"><Layers size={14} /> Lift Access</div>}
                                        {property.cctvSecurity === 'Yes' && <div className="hq-badge"><Shield size={14} /> Security</div>}
                                        {property.individualCooking === 'Yes' && <div className="hq-badge"><Coffee size={14} /> Cooking</div>}
                                        {(property.isProvidingAC === 'Yes' || property.isProvidingAC === 'Both') && (
                                            <div className="hq-badge">
                                                <Wind size={14} /> {property.isProvidingAC === 'Both' ? 'Both AC and Non AC' : 'AC'}
                                            </div>
                                        )}
                                        <div className="hq-badge"><Home size={14} /> {property.furnitureProvided || 'Semi-Furnished'}</div>
                                    </div>
                                </div>

                                <div className="hq-footer-actions">
                                    <button
                                        className={`hq-prime-btn ${!isAvailable && (property.postType !== 'roommate') ? 'disabled' : ''}`}
                                        onClick={isAvailable ? handleInitializeBooking : () => alert('Waitlist active.')}
                                    >
                                        {property.postType === 'roommate' ? 'Request Roommate' : (isAvailable ? 'Secure this Space' : 'Join Waitlist')}
                                    </button>
                                    
                                    {(property.userId || property.ownerId) && property.userId !== auth.currentUser?.uid && (
                                        <button 
                                            className="hq-alt-btn"
                                            onClick={() => {
                                                const targetId = property.userId || property.ownerId;
                                                const targetName = property.userName || property.ownerName || 'Manager';
                                                onStartChat(targetId, targetName);
                                                onClose();
                                            }}
                                        >
                                            <MessageSquare size={18} />
                                            <span>Connect & Chat</span>
                                        </button>
                                    )}
                                </div>
                            </>
                        )}

                        {step === 2 && (
                            <div className="hq-booking-flow">
                                <h2>Secure Your Residency</h2>
                                <p>Confirm your details to finalize the reservation.</p>
                                <div className="hq-input-group">
                                    <label>Full Name</label>
                                    <input
                                        type="text"
                                        value={bookingData.name}
                                        onChange={(e) => setBookingData({ ...bookingData, name: e.target.value })}
                                    />
                                </div>
                                <div className="hq-input-group">
                                    <label>Phone Number</label>
                                    <input
                                        type="tel"
                                        value={bookingData.phone}
                                        onChange={(e) => setBookingData({ ...bookingData, phone: e.target.value })}
                                    />
                                </div>
                                <div className="hq-footer-actions">
                                    <button className="hq-prime-btn" onClick={handleBooking} disabled={isSubmitting}>
                                        {isSubmitting ? 'Processing...' : 'Complete Booking'}
                                    </button>
                                    <button className="hq-alt-btn" onClick={() => setStep(1)}>Back to Details</button>
                                </div>
                            </div>
                        )}

                        {step === 3 && (
                            <div className="hq-success-view">
                                <CheckCircle2 size={64} className="text-pos" />
                                <h2>Request Received</h2>
                                <p>Our residency team will coordinate with you shortly regarding <b>{title}</b>.</p>
                                <button className="hq-prime-btn" onClick={onClose}>Finish</button>
                            </div>
                        )}
                    </div>
                </div>
            </motion.div>
        </motion.div>
    );
};

export default PropertyModal;
