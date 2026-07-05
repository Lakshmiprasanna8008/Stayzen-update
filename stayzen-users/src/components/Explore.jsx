import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
    Search,
    Compass,
    Building2,
    Hotel,
    ArrowRight,
    Sparkles,
    Filter,
    Navigation,
    ShieldCheck,
    ChevronRight,
    SearchX,
    Home,
    Users,
    MessageSquare,
    Send,
    Bell,
    X,
    SlidersHorizontal,
    Map as MapIcon,
    LayoutGrid
} from 'lucide-react';
import PropertyMap from './PropertyMap';
import { auth, db } from '../firebase';
import { collection, query, where, onSnapshot, addDoc } from 'firebase/firestore';
import {
    subscribeToPosts,
    getPostsPaginated,
    toggleFavorite,
    subscribeToUserFavorites,
    findOrCreateChat,
    subscribeToMessages,
    sendMessage,
    subscribeToRoommateRequests
} from '../services/dataService';
import { motion, AnimatePresence } from 'framer-motion';
import PropertyModal from './PropertyModal';
import PropertyCard from './shared/PropertyCard';
import './Explore.css';
import { useNavigate, useLocation } from 'react-router-dom';

const Explore = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [properties, setProperties] = useState([]);
    const [userFavorites, setUserFavorites] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeCategory, setActiveCategory] = useState('All');
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedProperty, setSelectedProperty] = useState(null);
    const [userLocation, setUserLocation] = useState(null);
    const [isLocating, setIsLocating] = useState(false);
    const [isDistanceFilterActive, setIsDistanceFilterActive] = useState(false);
    const [bridgeProperty, setBridgeProperty] = useState(null);
    const [isChatOpen, setIsChatOpen] = useState(false);
    const [activeChat, setActiveChat] = useState(null);
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');
    const [lastVisible, setLastVisible] = useState(null);
    const [isMoreLoading, setIsMoreLoading] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const [displayLimit, setDisplayLimit] = useState(8);
    const [bgIndex, setBgIndex] = useState(0);
    const [sentRequests, setSentRequests] = useState([]);
    const [viewMode, setViewMode] = useState('grid'); // 'grid' or 'map'
    const searchInputRef = useRef(null);
    const mobileSearchInputRef = useRef(null);

    // Advanced Filter States
    const [isFilterOpen, setIsFilterOpen] = useState(false);
    const filterRef = useRef(null);
    const [filterConfig, setFilterConfig] = useState({
        bhk: 'All',
        sharing: 'All',
        priceRange: 200000,
        location: '',
        gender: 'All',
        furnishing: 'All',
        amenities: []
    });

    const heroImages = [
        'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1600&q=80',
        'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1600&q=80',
        'https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=1600&q=80',
        'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1600&q=80',
        'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1600&q=80'
    ];

    const getDistance = (lat1, lon1, lat2, lon2) => {
        const R = 6371;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    };

    const extractCoords = (url) => {
        if (!url || typeof url !== 'string') return null;
        const match = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
        return match ? { lat: parseFloat(match[1]), lng: parseFloat(match[2]) } : null;
    };

    const filteredProperties = useMemo(() => {
        return properties.filter(item => {
            const isRoommatePost = item.postType === 'roommate' || 
                                  (item.type && item.type.toLowerCase().includes('roommate')) ||
                                  !!item.posterGender || !!item.preferredGender;

            const isOwnPost = auth.currentUser && item.userId === auth.currentUser.uid;

            const matchesCategory =
                (activeCategory === 'All' && !isRoommatePost) ||
                (activeCategory === 'Roommate Matching' && isRoommatePost) ||
                (activeCategory !== 'All' && activeCategory !== 'Roommate Matching' && !isRoommatePost &&
                    ((item.type || item.propertyType || '').toLowerCase().includes(activeCategory.toLowerCase()))) ||
                (activeCategory === 'Rooms' && !isRoommatePost && item.propertyType === 'Room');
            
            const name = (item.name || item.propertyName || '').toLowerCase();
            const loc = (item.location || '').toLowerCase();
            const city = (item.city || '').toLowerCase();
            const area = (item.address?.area || '').toLowerCase();
            const search = searchTerm.toLowerCase();
            
            const matchesSearch = name.includes(search) || 
                                loc.includes(search) || 
                                city.includes(search) || 
                                area.includes(search);

            // Price Matching (Robust)
            let matchesPrice = true;
            if (filterConfig.priceRange < 190000) { // Max is effectively "Any"
                const rawPrice = item.dailyRent || item.monthlyRent || item.rent || item.price || item.rentAmount || 0;
                const numericPrice = typeof rawPrice === 'string' ? parseInt(rawPrice.replace(/[^0-9]/g, '')) : Number(rawPrice);
                matchesPrice = !numericPrice || numericPrice <= filterConfig.priceRange;
            }

            // BHK Matching (Robust)
            const bhkVal = (item.bhkType || item.unitType || item.bhk || '').toString().toLowerCase();
            const filterBHK = filterConfig.bhk.toLowerCase();
            const matchesBHK = filterConfig.bhk === 'All' || 
                bhkVal.includes(filterBHK) || 
                (filterBHK.includes('bhk') && bhkVal.includes(filterBHK.replace(' bhk', '')));

            // Sharing Matching (Robust)
            const sharingVal = (item.roomType || item.sharingType || item.sharing || '').toString().toLowerCase();
            const filterSharing = filterConfig.sharing.toLowerCase();
            
            let sharingKeywords = [filterSharing];
            if (filterSharing === 'private') sharingKeywords = ['private', 'single', '1 sharing', '1member'];
            if (filterSharing === '2 sharing') sharingKeywords = ['2 sharing', 'double', '2member', 'two'];
            if (filterSharing === '3 sharing') sharingKeywords = ['3 sharing', 'triple', '3member', 'three'];
            if (filterSharing === '4 sharing') sharingKeywords = ['4 sharing', 'quad', '4member', 'four'];

            const matchesSharing = filterConfig.sharing === 'All' || 
                sharingKeywords.some(kw => sharingVal.includes(kw));

            // Gender Matching (Robust)
            const genderVal = (item.gender || item.preference || item.posterGender || item.preferredGender || '').toString().toLowerCase();
            const filterGender = filterConfig.gender.toLowerCase();
            let genderKeywords = [filterGender];
            if (filterGender === 'boys') genderKeywords = ['boy', 'male', 'men', 'gents'];
            if (filterGender === 'girls') genderKeywords = ['girl', 'female', 'women', 'ladies'];
            if (filterGender === 'co-living') genderKeywords = ['any', 'both', 'co-living', 'mixed'];
            
            const matchesGender = filterConfig.gender === 'All' || 
                genderKeywords.some(kw => genderVal.includes(kw));

            // Furnishing & Distance
            const matchesFurnishing = filterConfig.furnishing === 'All' ||
                (item.furnishing || item.furnishingType || '').toString().toLowerCase().includes(filterConfig.furnishing.toLowerCase());

            let matchesDistance = true;
            if (isDistanceFilterActive && userLocation) {
                const propertyCoords = item.latitude && item.longitude ? { lat: Number(item.latitude), lng: Number(item.longitude) } : extractCoords(item.locationLink);
                if (propertyCoords) matchesDistance = getDistance(userLocation.lat, userLocation.lng, propertyCoords.lat, propertyCoords.lng) <= 15;
                else matchesDistance = false;
            }

            const matchesAmenities = filterConfig.amenities.length === 0 ||
                filterConfig.amenities.every(filterAmenity => {
                    const amRef = (item.amenities || []).toString().toLowerCase();
                    const am = filterAmenity.toLowerCase();
                    
                    // Smart Matching for variations
                    if (am === 'ac') return amRef.includes('ac') || amRef.includes('air conditioning');
                    if (am === 'wifi') return amRef.includes('wifi') || amRef.includes('internet');
                    if (am === 'food') return amRef.includes('food') || amRef.includes('meals') || amRef.includes('breakfast');
                    if (am === 'parking') return amRef.includes('parking') || amRef.includes('bike') || amRef.includes('car');
                    if (am === 'geyser') return amRef.includes('geyser') || amRef.includes('hot water');
                    
                    return amRef.includes(am);
                });

            return !isOwnPost && matchesCategory && matchesSearch && matchesDistance && matchesPrice &&
                matchesBHK && matchesSharing && matchesGender && matchesFurnishing && matchesAmenities;
        });
    }, [properties, activeCategory, searchTerm, isDistanceFilterActive, userLocation, filterConfig]);

    // Reset active category when navigating to the root Explore page via NavLink
    useEffect(() => {
        if (location.pathname === '/' && !location.search) {
            setActiveCategory('All'); 
        }
    }, [location.pathname]);

    useEffect(() => {
        const handleOpenProperty = (e) => {
            if (auth.currentUser) setSelectedProperty(e.detail);
            else setBridgeProperty(e.detail);
        };
        window.addEventListener('openProperty', handleOpenProperty);

        // Initialize Google Autocomplete
        const initAutocomplete = () => {
            if (!window.google || !window.google.maps || !window.google.maps.places) return;

            const inputs = [searchInputRef.current, mobileSearchInputRef.current];
            inputs.forEach(input => {
                if (!input) return;
                const autocomplete = new window.google.maps.places.Autocomplete(input, {
                    types: ['(cities)'], // Or 'address' if you want specific addresses
                    componentRestrictions: { country: 'in' }
                });

                autocomplete.addListener('place_changed', () => {
                    const place = autocomplete.getPlace();
                    if (place.formatted_address || place.name) {
                        setSearchTerm(place.formatted_address || place.name);
                        if (place.geometry && place.geometry.location) {
                            setUserLocation({
                                lat: place.geometry.location.lat(),
                                lng: place.geometry.location.lng()
                            });
                            setIsDistanceFilterActive(true);
                            setViewMode('map'); // Switch to map view on location search
                        }
                    }
                });
            });
        };

        const timer = setTimeout(initAutocomplete, 1000); // Wait for script to load

        return () => {
            window.removeEventListener('openProperty', handleOpenProperty);
            clearTimeout(timer);
        };
    }, []);

    useEffect(() => {
        setLoading(true);
        // Unified data bridge
        let propertyData = [];
        let roommateData = [];

        const updateUnifiedState = () => {
            const combined = [...propertyData, ...roommateData];
            
            // Deduplicate by ID to prevent posts showing twice if they exist in both collections
            const seenIds = new Set();
            const uniqueItems = combined.filter(item => {
                const id = item.id || item.originalId;
                if (!id || seenIds.has(id)) return false;
                seenIds.add(id);
                return true;
            });

            const sorted = uniqueItems.sort((a, b) => {
                const dateA = a.createdAt ? new Date(a.createdAt) : new Date(0);
                const dateB = b.createdAt ? new Date(b.createdAt) : new Date(0);
                return dateB - dateA;
            });
            setProperties(sorted);
        };

        const unsubscribePosts = subscribeToPosts((data, lastDoc) => {
            propertyData = data;
            setLastVisible(lastDoc);
            updateUnifiedState();
            setLoading(false);
            if (data.length < 50 && roommateData.length === 0) setHasMore(false);
        }, 50);

        const unsubscribeRoommates = subscribeToRoommateRequests((data) => {
            roommateData = data.map(r => ({ ...r, postType: 'roommate' }));
            updateUnifiedState();
        }, 30);

        let unsubscribeFavs = () => { };
        let unsubscribeChatRequests = () => { };

        if (auth.currentUser) {
            unsubscribeFavs = subscribeToUserFavorites(auth.currentUser.uid, (data) => {
                const favIds = data.map(f => f.propertyId);
                setUserFavorites(favIds);
            });

            // Subscribe to sent chat requests to track status
            const sentQ = query(
                collection(db, "chat_requests"),
                where("senderId", "==", auth.currentUser.uid)
            );
            unsubscribeChatRequests = onSnapshot(sentQ, (snapshot) => {
                setSentRequests(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
            });
        }
        return () => {
            unsubscribePosts();
            unsubscribeRoommates();
            unsubscribeFavs();
            unsubscribeChatRequests();
        };
    }, []);

    const handleLoadMore = useCallback(async () => {
        if (isMoreLoading) return;
        if (displayLimit < filteredProperties.length) {
            setDisplayLimit(prev => prev + 8);
            return;
        }
        if (hasMore) {
            setIsMoreLoading(true);
            try {
                const { posts, lastVisible: last } = await getPostsPaginated(lastVisible, 24);
                if (!posts || posts.length === 0) {
                    setHasMore(false);
                } else {
                    setProperties(prev => [...prev, ...posts]);
                    setLastVisible(last);
                    setDisplayLimit(prev => prev + 8);
                    if (posts.length < 24) setHasMore(false);
                }
            } catch (error) { console.error("Load More Error:", error); }
            finally { setIsMoreLoading(false); }
        }
    }, [isMoreLoading, hasMore, lastVisible, displayLimit, filteredProperties.length]);

    const handleToggleFavorite = useCallback(async (e, prop) => {
        e.stopPropagation();
        if (!auth.currentUser) return navigate('/auth', { state: { from: window.location.pathname } });
        try { await toggleFavorite(auth.currentUser.uid, prop); }
        catch (error) { console.error("Error toggling favorite:", error); }
    }, [navigate]);

    const handleStartChat = useCallback(async (targetUserId, targetUserName) => {
        if (!auth.currentUser) return navigate('/auth', { state: { from: window.location.pathname } });
        
        // Find if it's a roommate post and check status
        const item = properties.find(p => p.userId === targetUserId);
        const isRoommate = item && (item.postType === 'roommate' || (item.type || '').toLowerCase().includes('roommate'));
        
        if (isRoommate) {
            const requestId = item.id || item.originalId || targetUserId;
            const sr = sentRequests.find(s => s.requestId === requestId);
            
            if (sr) {
                if (sr.status === 'accepted') {
                    // Already accepted, open chat
                    const chatId = await findOrCreateChat(auth.currentUser.uid, targetUserId, auth.currentUser.displayName, targetUserName);
                    setActiveChat(chatId);
                    setIsChatOpen(true);
                } else {
                    // Pending, do nothing (button disabled in PropertyCard)
                    return;
                }
            } else {
                // No request yet, send one
                try {
                    await addDoc(collection(db, "chat_requests"), {
                        requestId: requestId,
                        senderId: auth.currentUser.uid,
                        senderName: auth.currentUser.displayName || auth.currentUser.email.split('@')[0],
                        targetUserId: targetUserId,
                        targetUserName: targetUserName,
                        propertyName: item.propertyName || item.name || 'Property',
                        status: 'pending',
                        createdAt: new Date().toISOString()
                    });
                    alert("Connection request sent!");
                } catch (error) { console.error("Error sending request:", error); }
            }
        } else {
            // Regular property, direct chat allowed
            try {
                const chatId = await findOrCreateChat(auth.currentUser.uid, targetUserId, auth.currentUser.displayName, targetUserName);
                setActiveChat(chatId);
                setIsChatOpen(true);
            } catch (error) { console.error("Error starting chat:", error); }
        }
    }, [navigate, sentRequests, properties]);

    useEffect(() => {
        if (isChatOpen && activeChat) {
            const unsub = subscribeToMessages(activeChat, (data) => {
                setMessages(data);
            });
            return () => unsub();
        }
    }, [isChatOpen, activeChat]);

    const handleSendMessage = async (e) => {
        e.preventDefault();
        if (!newMessage.trim() || !activeChat || !auth.currentUser) return;
        try {
            await sendMessage(activeChat, {
                text: newMessage,
                senderId: auth.currentUser.uid,
                participants: activeChat.split('_')
            });
            setNewMessage('');
        } catch (error) {
            console.error("Error sending message:", error);
        }
    };

    const categories = useMemo(() => [
        { name: 'All', icon: <Compass size={18} /> },
        { name: 'PG', icon: <Hotel size={18} /> },
        { name: 'Apartment', icon: <Building2 size={18} /> },
        { name: 'Rooms', icon: <Home size={18} /> },
        { name: 'Roommate Matching', icon: <Users size={18} /> },
    ], []);

    const getFilterSummary = () => {
        if (activeCategory === 'All' && filterConfig.bhk === 'All' && filterConfig.sharing === 'All' && filterConfig.priceRange >= 200000 && !filterConfig.location) {
            return 'Filter Protocol';
        }
        const parts = [];
        if (activeCategory !== 'All') parts.push(activeCategory);
        if (filterConfig.bhk !== 'All') parts.push(filterConfig.bhk);
        if (filterConfig.priceRange < 200000) parts.push(`₹${(filterConfig.priceRange / 1000).toFixed(0)}k`);
        return parts.join(' • ');
    };

    const handleLocate = () => {
        if (!navigator.geolocation) return alert("Geolocation not supported.");
        setIsLocating(true);
        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                const { latitude, longitude } = pos.coords;
                setUserLocation({ lat: latitude, lng: longitude });
                setIsDistanceFilterActive(true);
                setIsLocating(false);
            },
            () => { setIsLocating(false); alert("Unable to get location."); },
            { enableHighAccuracy: true, timeout: 5000 }
        );
    };

    return (
        <div className="ex-main-container fade-up">
            {/* Dynamic Hero Section */}
            <section className="ex-search-hero">
                <AnimatePresence>
                    <motion.div
                        key={bgIndex}
                        className="hero-bg-layer"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 1 }}
                        style={{ backgroundImage: `url(${heroImages[0]})` }}
                    />
                </AnimatePresence>
                <div className="hero-overlay"></div>

                <div className="hero-text-content">
                    <motion.h1
                        className="heading-l"
                        initial={{ y: 20, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ delay: 0.2 }}
                    >
                        Find your <span className="gradient-glow">perfect home</span>
                    </motion.h1>
                    <motion.p
                        className="hero-sub"
                        initial={{ y: 20, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ delay: 0.4 }}
                    >
                        Discover verified rooms, PGs and apartments at best prices.
                    </motion.p>
                </div>

                <div className="hq-mobile-search-wrapper">
                    <div className="hq-search-row">
                        <div className="search-input-group">
                            <Search size={18} className="search-icon" />
                            <input
                                ref={mobileSearchInputRef}
                                type="text"
                                placeholder="Where would you like to live?"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                        <button className="mobile-filter-btn" onClick={() => setIsFilterOpen(true)} style={{ position: 'relative' }}>
                            <SlidersHorizontal size={20} />
                            {Object.values(filterConfig).filter(v => v !== 'All' && v !== 200000 && (Array.isArray(v) ? v.length > 0 : v !== '')).length > 0 && (
                                <span className="filter-active-dot"></span>
                            )}
                        </button>
                    </div>
                </div>


            {/* Desktop Search Bar (Hidden on Mobile) */}
            <div className="hq-search-bar glass-card desktop-only">
                <div className="search-sec">
                    <Search size={18} className="icon" />
                    <input
                        ref={searchInputRef}
                        type="text"
                        placeholder="Where would you like to live?"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <div className="divider"></div>
                <div className="filter-sec" onClick={() => setIsFilterOpen(true)}>
                    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <SlidersHorizontal size={18} className="icon" />
                        <span>Filter</span>
                        {Object.values(filterConfig).filter(v => v !== 'All' && v !== 200000 && (Array.isArray(v) ? v.length > 0 : v !== '')).length > 0 && (
                            <span className="filter-count-badge">
                                {Object.values(filterConfig).filter(v => v !== 'All' && v !== 200000 && (Array.isArray(v) ? v.length > 0 : v !== '')).length}
                            </span>
                        )}
                    </div>
                </div>
                <button
                    className={`locate-btn ${isDistanceFilterActive ? 'active' : ''}`}
                    onClick={handleLocate}
                    disabled={isLocating}
                >
                    <Navigation size={18} className={isLocating ? 'spin' : ''} />
                </button>
            </div>

                {/* Categories inside Hero */}
                <div className="hero-categories">
                    <div className="category-scroll">
                        {categories.map((cat, i) => (
                            <button
                                key={i}
                                className={`cat-item ${activeCategory === cat.name ? 'active' : ''}`}
                                onClick={() => setActiveCategory(cat.name)}
                            >
                                <span className="icon">{cat.icon}</span>
                                <span className="label">{cat.name}</span>
                            </button>
                        ))}
                    </div>
                </div>
            </section>

            {/* Property Display Grid */}
            <section className="ex-property-manifest">
                <div className="ex-section-header">
                    <div className="header-text">
                        <h2>Recommended for you</h2>
                        {filteredProperties.length > 0 && (
                            <p>{filteredProperties.length} Properties found</p>
                        )}
                    </div>
                    <div className="view-toggle-vial">
                        <button 
                            className={`toggle-btn ${viewMode === 'grid' ? 'active' : ''}`}
                            onClick={() => setViewMode('grid')}
                            title="Grid View"
                        >
                            <LayoutGrid size={20} />
                        </button>
                        <button 
                            className={`toggle-btn ${viewMode === 'map' ? 'active' : ''}`}
                            onClick={() => setViewMode('map')}
                            title="Map View"
                        >
                            <MapIcon size={20} />
                        </button>
                    </div>
                </div>

                <div className="manifest-content">
                    <AnimatePresence mode='wait'>
                        {viewMode === 'map' ? (
                            <motion.div
                                key="map-view"
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                transition={{ duration: 0.3 }}
                            >
                                <PropertyMap 
                                    properties={filteredProperties} 
                                    onPropertyClick={(prop) => {
                                        if (auth.currentUser) setSelectedProperty(prop);
                                        else setBridgeProperty(prop);
                                    }}
                                    center={userLocation}
                                />
                            </motion.div>
                        ) : (
                            <motion.div 
                                key="grid-view"
                                className="manifest-grid"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                            >
                                {loading ? (
                                    Array(8).fill(0).map((_, i) => (
                                        <div key={i} className="skeleton-card glass-card"></div>
                                    ))
                                ) : filteredProperties.length > 0 ? (
                                    filteredProperties.slice(0, displayLimit).map((prop) => (
                                        <PropertyCard
                                            key={prop.id}
                                            item={{
                                                ...prop,
                                                isPending: sentRequests.find(s => s.requestId === (prop.id || prop.originalId))?.status === 'pending',
                                                isAccepted: sentRequests.find(s => s.requestId === (prop.id || prop.originalId))?.status === 'accepted'
                                            }}
                                            isFavorite={userFavorites.includes(prop.id)}
                                            onToggleFavorite={handleToggleFavorite}
                                            onStartChat={handleStartChat}
                                        />
                                    ))
                                ) : (
                                    <div className="empty-state">
                                        <SearchX size={64} />
                                        <h3>No properties found</h3>
                                        <p>Try adjusting your filters or search area.</p>
                                        <button className="premium-btn" onClick={() => { 
                                            setSearchTerm(''); 
                                            setActiveCategory('All'); 
                                            setIsDistanceFilterActive(false);
                                            setFilterConfig({
                                                bhk: 'All',
                                                sharing: 'All',
                                                priceRange: 200000,
                                                location: '',
                                                gender: 'All',
                                                furnishing: 'All',
                                                amenities: []
                                            });
                                        }}>
                                            Reset Scan
                                        </button>
                                    </div>
                                )}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                {(hasMore || displayLimit < filteredProperties.length) && filteredProperties.length > 0 && (
                    <div className="load-more-vial">
                        <button className="premium-btn" onClick={handleLoadMore} disabled={isMoreLoading}>
                            {isMoreLoading ? 'Syncing...' : 'Load More Experiences'}
                        </button>
                    </div>
                )}
            </section>

            {/* Filter Overlay Portal */}
            {createPortal(
                <AnimatePresence>
                    {isFilterOpen && (
                        <motion.div
                            className="hq-overlay"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setIsFilterOpen(false)}
                        >
                            <motion.div
                                className="hq-popover glass-card"
                                initial={{ scale: 0.95, y: 20 }}
                                animate={{ scale: 1, y: 0 }}
                                exit={{ scale: 0.95, y: 20 }}
                                onClick={(e) => e.stopPropagation()}
                            >
                                <div className="pop-header">
                                    <h3>Filters</h3>
                                    <button onClick={() => setIsFilterOpen(false)}><X size={20} /></button>
                                </div>
                                <div className="pop-body">
                                    <div className="filter-group">
                                        <label>Budget</label>
                                        <div className="range-vial">
                                            <span>₹{(filterConfig.priceRange).toLocaleString()}</span>
                                            <input
                                                type="range"
                                                min="5000" max="200000" step="1000"
                                                value={filterConfig.priceRange}
                                                onChange={(e) => setFilterConfig({ ...filterConfig, priceRange: parseInt(e.target.value) })}
                                            />
                                        </div>
                                    </div>
                                    <div className="filter-group">
                                        <label>Configuration</label>
                                        <div className="grid-options three-cols">
                                            {['All', '1 BHK', '2 BHK', '3 BHK', '4 BHK'].map(b => (
                                                <button
                                                    key={b}
                                                    className={filterConfig.bhk === b ? 'active' : ''}
                                                    onClick={() => setFilterConfig({ ...filterConfig, bhk: b })}
                                                >{b}</button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="filter-group">
                                        <label>Sharing Format</label>
                                        <div className="grid-options three-cols">
                                            {['All', 'Private', '2 Sharing', '3 Sharing', '4 Sharing'].map(s => (
                                                <button
                                                    key={s}
                                                    className={filterConfig.sharing === s ? 'active' : ''}
                                                    onClick={() => setFilterConfig({ ...filterConfig, sharing: s })}
                                                >{s}</button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="filter-group">
                                        <label>Gender Preference</label>
                                        <div className="grid-options three-cols">
                                            {['All', 'Boys', 'Girls', 'Co-living'].map(g => (
                                                <button
                                                    key={g}
                                                    className={filterConfig.gender === g ? 'active' : ''}
                                                    onClick={() => setFilterConfig({ ...filterConfig, gender: g })}
                                                >{g}</button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="filter-group">
                                        <label>Furnishing</label>
                                        <div className="grid-options three-cols">
                                            {['All', 'Fully', 'Semi', 'Unfurnished'].map(f => (
                                                <button
                                                    key={f}
                                                    className={filterConfig.furnishing === f ? 'active' : ''}
                                                    onClick={() => setFilterConfig({ ...filterConfig, furnishing: f })}
                                                >{f}</button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="filter-group">
                                        <label>Amenities</label>
                                        <div className="grid-options three-cols">
                                            {['WiFi', 'AC', 'Parking', 'Gym', 'Geyser', 'Power Backup', 'Food', 'Security', 'CCTV', 'Lift', 'Laundry', 'Housekeeping', 'Attach Bath'].map(a => (
                                                <button
                                                    key={a}
                                                    className={filterConfig.amenities.includes(a) ? 'active' : ''}
                                                    onClick={() => {
                                                        const newAmenities = filterConfig.amenities.includes(a)
                                                            ? filterConfig.amenities.filter(item => item !== a)
                                                            : [...filterConfig.amenities, a];
                                                        setFilterConfig({ ...filterConfig, amenities: newAmenities });
                                                    }}
                                                >{a}</button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                                <div className="pop-footer">
                                    <div className="protocol-actions">
                                        <button className="reset-link" onClick={() => setFilterConfig({
                                            bhk: 'All',
                                            sharing: 'All',
                                            priceRange: 200000,
                                            location: '',
                                            gender: 'All',
                                            furnishing: 'All',
                                            amenities: []
                                        })}>Reset Filters</button>
                                        <button className="premium-btn modal-action-btn" onClick={() => setIsFilterOpen(false)}>Apply Filters</button>
                                    </div>
                                </div>
                            </motion.div>
                        </motion.div>
                    )}
                </AnimatePresence>,
                document.body
            )}

            <AnimatePresence>
                {selectedProperty && (
                    <PropertyModal
                        property={selectedProperty}
                        onClose={() => setSelectedProperty(null)}
                        onStartChat={handleStartChat}
                    />
                )}
            </AnimatePresence>

            {/* Floating Chat Modal */}
            <AnimatePresence>
                {isChatOpen && activeChat && (
                    <motion.div 
                        className="floating-chat-container glass-card"
                        initial={{ opacity: 0, y: 100, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 100, scale: 0.9 }}
                    >
                        <div className="chat-header-mini">
                            <div className="user-info-mini">
                                <div className="status-dot-active"></div>
                                <span>Quick Connect</span>
                            </div>
                            <button onClick={() => setIsChatOpen(false)}><X size={18} /></button>
                        </div>
                        
                        <div className="chat-messages-mini">
                            {messages.length === 0 ? (
                                <div className="empty-chat-mini">
                                    <MessageSquare size={32} />
                                    <p>Start your conversation...</p>
                                </div>
                            ) : (
                                messages.map((m, i) => (
                                    <div key={i} className={`msg-bubble-mini ${m.senderId === auth.currentUser?.uid ? 'sent' : 'received'}`}>
                                        <p>{m.text}</p>
                                    </div>
                                ))
                            )}
                        </div>

                        <form className="chat-input-mini" onSubmit={handleSendMessage}>
                            <input 
                                type="text" 
                                placeholder="Type a message..." 
                                value={newMessage}
                                onChange={(e) => setNewMessage(e.target.value)}
                            />
                            <button type="submit"><Send size={18} /></button>
                        </form>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default Explore;
