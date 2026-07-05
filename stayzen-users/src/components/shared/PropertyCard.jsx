import React, { useState, useEffect, memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Heart, Star, MapPin, ArrowRight, X, Layers, Armchair } from 'lucide-react';
import './PropertyCard.css';

const PropertyCard = memo(({ item, isFavorite, onToggleFavorite, compact, onStartChat }) => {
    const navigate = useNavigate();
    const [activeImage, setActiveImage] = useState(0);
    const [showPricingModal, setShowPricingModal] = useState(false);

    const allImages = [
        ...(item.imageUrls || []),
        ...(item.images || []),
        ...(item.propertyImages || []),
        ...(item.propertyImage ? [item.propertyImage] : [])
    ];
    const images = [...new Set(allImages)].filter(img => typeof img === 'string' && img.trim() !== '');
    const title = item.name || item.propertyName || 'Premium Property';


    let minRent = Infinity;
    if (item.bhkAllocations && item.bhkAllocations.length > 0) {
        item.bhkAllocations.forEach(a => {
            const price = Number(String(a.pricePerUnit || '0').replace(/[^0-9.]/g, ''));
            if (price > 0 && price < minRent) minRent = price;
        });
    } else if (item.roomConfigurations && item.roomConfigurations.length > 0) {
        item.roomConfigurations.forEach(c => {
            const price = Number(String(c.rentAmount || '0').replace(/[^0-9.]/g, ''));
            if (price > 0 && price < minRent) minRent = price;
        });
    }

    const currentTitle = (item.name || item.propertyName || '').toLowerCase();
    let matchingUnit = null;
    
    if (item.configIndex !== undefined && item.configIndex !== null) {
        if (item.configType === 'bhk' && item.bhkAllocations && item.bhkAllocations[item.configIndex]) {
            matchingUnit = item.bhkAllocations[item.configIndex];
        } else if (item.configType === 'pg' && item.roomConfigurations && item.roomConfigurations[item.configIndex]) {
            matchingUnit = item.roomConfigurations[item.configIndex];
        }
    }

    if (!matchingUnit) {
        if (item.bhkAllocations && item.bhkAllocations.length > 0) {
            matchingUnit = item.bhkAllocations.find(a => currentTitle.includes(a.bhkType.toLowerCase())) || item.bhkAllocations[0];
        } else if (item.roomConfigurations && item.roomConfigurations.length > 0) {
            matchingUnit = item.roomConfigurations.find(c => currentTitle.includes(c.type.toLowerCase())) || item.roomConfigurations[0];
        }
    }

    const specificVacancy = matchingUnit ? (Number(matchingUnit.vacancy) || 0) : (Number(item.emptyUnits) || 0);

    let displayRent = (matchingUnit?.pricePerUnit || matchingUnit?.rentAmount) || item.price || item.rent || item.monthlyRent || item.dailyRent || '';
    if (!displayRent && minRent !== Infinity) {
        displayRent = `₹${minRent}`;
    }

    if (displayRent && typeof displayRent === 'string' && !displayRent.startsWith('₹')) {
        displayRent = `₹${displayRent}`;
    }
    if (!displayRent || displayRent === '₹' || (typeof displayRent === 'string' && displayRent.toLowerCase().includes('request'))) {
        displayRent = 'Price on Request';
    }
    const isPriceOnRequest = typeof displayRent === 'string' && displayRent.toLowerCase().includes('request');

    let period = '';
    if (!isPriceOnRequest) {
        const rt = (matchingUnit?.rentType || item.rentType)?.toLowerCase();
        
        if (rt === 'daywise' || rt === 'daily' || item.dailyRent) period = '/day';
        else if (rt === 'weekly') period = '/wk';
        else period = '/mo';
    }

    const location = item.location || (item.city ? `${item.city}${item.state ? `, ${item.state}` : ''}${item.pincode ? ` - ${item.pincode}` : ''}` : 'Premium Location');

    const advanceVal = Number(String(matchingUnit?.advancePayment || item.advancePayment || '0').replace(/[^0-9.]/g, ''));
    const amenitiesStr = String(item.amenities || '').toLowerCase();
    const hasAC = matchingUnit 
        ? (matchingUnit.ac === 'Yes' || matchingUnit.ac === 'yes')
        : ((item.roomConfigurations?.some(c => c.ac === 'Yes' || c.ac === 'yes')
            || item.bhkAllocations?.some(a => a.ac === 'Yes' || a.ac === 'yes')
            || amenitiesStr.includes('ac') || amenitiesStr.includes('air conditioning')
            || item.ac === 'Yes' || item.ac === 'yes' || item.ac === true));

    return (
        <motion.div
            className="property-card-premium"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ y: -12 }}
        onClick={() => {
            if (item.postType === 'roommate') return; // Don't navigate to property page for roommates
            const cleanName = (item.name || item.propertyName || 'Property').toLowerCase().trim().replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '-');
            navigate(`/property/${cleanName}--${item.id}`);
        }}
        >
            <div 
                className="card-media"
                style={{ 
                    backgroundImage: `url(${images[activeImage]})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center'
                }}
            >
                <AnimatePresence initial={false}>
                    <motion.img
                        key={activeImage}
                        src={images[activeImage] || 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&q=80&w=600'}
                        alt={title}
                        className="media-item"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.4 }}
                        loading="lazy"
                        decoding="async"
                    />
                </AnimatePresence>

                <div className="media-overlay">
                    <div className="overlay-top">
                        {item.isFeatured && (
                            <div className="premium-badge">
                                <Sparkles size={12} />
                                <span>Featured</span>
                            </div>
                        )}
                        <button
                            className={`fav-action ${isFavorite ? 'active' : ''}`}
                            onClick={(e) => { e.stopPropagation(); onToggleFavorite(e, item); }}
                        >
                            <Heart size={20} fill={isFavorite ? "currentColor" : "none"} />
                        </button>
                    </div>

                    <div className="overlay-bottom">
                        <div className="media-ticker">
                            {images.slice(0, 10).map((_, i) => (
                                <div key={i} className={`ticker-dot ${i === activeImage ? 'active' : ''}`} />
                            ))}
                        </div>
                        <div className="rating-pill">
                            <Star size={12} fill="currentColor" />
                            <span>{item.rating || '4.8'}</span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="card-content">
                <div className="content-upper">
                    <h3 className="prop-title-new">
                        {item.postType === 'roommate' 
                            ? (item.userName || 'Resident').toUpperCase() 
                            : title.toUpperCase()}
                    </h3>
                    <div className="rating-mini">
                        <Star size={14} fill="#f59e0b" color="#f59e0b" />
                        <span>{item.rating || '4.8'}</span>
                    </div>
                </div>

                <div className="vacancy-strip">
                    <div className="loc-left">
                        <MapPin size={14} />
                        <span className="addr-txt">
                            {item.address?.area ? `${item.address.area}, ${item.city}` : (item.location || item.city)}
                        </span>
                    </div>
                    <span className={`vacancy-tag ${specificVacancy > 0 ? (specificVacancy < 3 ? 'low' : 'available') : 'full'}`}>
                        {specificVacancy > 0 ? `${specificVacancy} ${matchingUnit ? (matchingUnit.bhkType || matchingUnit.type) : (item.propertyType === 'Apartment' ? 'Flats' : 'Rooms')} Left` : 'Sold Out'}
                    </span>
                </div>

                <div className="prop-info-stack">
                    <p className="info-line-1">
                        {item.postType === 'roommate'
                            ? `${item.sharingType} • ${item.posterGender} @ ${item.propertyName || 'Property'}`
                            : `${item.roomType || item.unitType || (item.propertyType === 'Apartment' ? 'Flat' : 'Room')} | ${item.furnitureProvided || 'Semi-Furnished'}${hasAC ? ' • AC' : ''}`
                        }
                    </p>
                </div>

                <div className="card-footer-new">
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <div className="price-tag-new">
                            <span className="val">{displayRent}</span>
                            <span className="per">{period}</span>
                        </div>
                        {advanceVal > 0 && (
                            <span style={{ fontSize: '11px', color: '#64748b', fontWeight: '750', display: 'block', marginTop: '2px' }}>
                                Adv: ₹{advanceVal}
                            </span>
                        )}
                    </div>
                    {item.postType === 'roommate' ? (
                        <button
                            className={`book-btn-new roommate-btn ${item.isPending ? 'pending' : ''} ${item.isAccepted ? 'accepted' : ''}`}
                            disabled={item.isPending}
                            onClick={(e) => {
                                e.stopPropagation();
                                if (onStartChat && item.userId) {
                                  onStartChat(item.userId, item.userName || 'Roommate');
                                } else {
                                  navigate('/roommates');
                                }
                            }}
                        >
                            {item.isPending ? 'Pending' : item.isAccepted ? 'Chat' : 'Connect'}
                        </button>
                    ) : (
                        <button
                            className="book-btn-new"
                            onClick={(e) => {
                                e.stopPropagation();
                                const cleanName = (item.name || item.propertyName || 'Property').toLowerCase().trim().replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '-');
                                navigate(`/property/${cleanName}--${item.id}`);
                            }}
                        >
                            Book Now
                        </button>
                    )}
                </div>
            </div>

            {showPricingModal && createPortal(
                <div className="hq-overlay" onClick={() => setShowPricingModal(false)}>
                    <motion.div
                        className="hq-popover"
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="pop-header">
                            <h3>Pricing Protocol</h3>
                            <button onClick={() => setShowPricingModal(false)}><X size={20} /></button>
                        </div>
                        <div className="pop-body">
                            {(item.roomType || item.unitType || '').split(',').map((cfg, i) => (
                                <div className="pricing-node" key={i}>
                                    <span className="node-label">{cfg.trim()}</span>
                                    <span className="node-val">Active</span>
                                </div>
                            ))}
                        </div>
                    </motion.div>
                </div>,
                document.body
            )}
        </motion.div>
    );
});

export default PropertyCard;
