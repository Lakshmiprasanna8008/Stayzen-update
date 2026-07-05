import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GoogleMap, useJsApiLoader, Marker, Autocomplete } from '@react-google-maps/api';
import './properties.css';
import { 
    Building2, Home, Hotel, MapPin, Navigation, 
    ArrowRight, ArrowLeft, CheckCircle2, ChevronRight, 
    X, Info, Rocket, Loader2, Sparkles, AlertCircle, Search, MousePointer2,
    CreditCard, Building, Hash, ShieldCheck
} from 'lucide-react';

// Google Maps Configuration
const GOOGLE_MAPS_API_KEY = "AIzaSyBd4He3yQcnMKV3qgMmdApz16tB_f7Buhs";
const libraries = ['places'];
const mapContainerStyle = {
    width: '100%',
    height: '100%',
    borderRadius: '16px'
};
const defaultCenter = { lat: 17.3850, lng: 78.4867 }; // Hyderabad

const PropertyRegistrationModal = ({ isOpen, onClose, onComplete, userId }) => {
    const { isLoaded, loadError } = useJsApiLoader({
        googleMapsApiKey: GOOGLE_MAPS_API_KEY,
        libraries: libraries,
    });

    const [autocomplete, setAutocomplete] = useState(null);
    const [map, setMap] = useState(null);
    const [registrationStep, setRegistrationStep] = useState(1);
    const [propertyType, setPropertyType] = useState('Apartment');
    const [errorFields, setErrorFields] = useState([]);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [apartmentDetails, setApartmentDetails] = useState({
        managerName: '',
        apartmentName: '',
        contactNumber: '',
        email: '',
        totalFlats: '',
        state: '',
        city: '',
        colonyArea: '',
        pincode: '',
        googleMapsLink: '',
        fullAddress: ''
    });

    const [pgDetails, setPgDetails] = useState({
        managerName: '',
        pgName: '',
        contactNumber: '',
        email: '',
        totalRooms: '',
        pgType: '',
        isProvidingAC: '',
        state: '',
        city: '',
        colonyArea: '',
        pincode: '',
        googleMapsLink: '',
        fullAddress: ''
    });

    const [hotelDetails, setHotelDetails] = useState({
        managerName: '',
        hotelName: '',
        contactNumber: '',
        email: '',
        totalRooms: '',
        state: '',
        city: '',
        colonyArea: '',
        pincode: '',
        googleMapsLink: '',
        fullAddress: ''
    });

    const [bankDetails, setBankDetails] = useState({
        accountHolderName: '',
        bankName: '',
        accountNumber: '',
        ifscCode: ''
    });

    const [markerPosition, setMarkerPosition] = useState(defaultCenter);
    const [mapCenter, setMapCenter] = useState(defaultCenter);
    const [searchValue, setSearchValue] = useState('');
    const [isSearchingLocation, setIsSearchingLocation] = useState(false);
    const [isSearching, setIsSearching] = useState(false);
    const [searchResults, setSearchResults] = useState([]);
    const [hasNoResults, setHasNoResults] = useState(false);
    const searchResultRef = useRef(null);
    const debounceTimer = useRef(null);

    // Reset state when modal opens
    useEffect(() => {
        if (isOpen) {
            setRegistrationStep(1);
            setPropertyType('Apartment');
            setErrorFields([]);
            setIsSubmitting(false);
            setApartmentDetails({
                managerName: '',
                apartmentName: '',
                contactNumber: '',
                email: '',
                totalFlats: '',
                state: '',
                city: '',
                colonyArea: '',
                pincode: '',
                googleMapsLink: '',
                fullAddress: ''
            });
            setPgDetails({
                managerName: '',
                pgName: '',
                contactNumber: '',
                email: '',
                totalRooms: '',
                pgType: '',
                isProvidingAC: '',
                state: '',
                city: '',
                colonyArea: '',
                pincode: '',
                googleMapsLink: '',
                fullAddress: ''
            });
            setHotelDetails({
                managerName: '',
                hotelName: '',
                contactNumber: '',
                email: '',
                totalRooms: '',
                state: '',
                city: '',
                colonyArea: '',
                pincode: '',
                googleMapsLink: '',
                fullAddress: ''
            });
            setBankDetails({
                accountHolderName: '',
                bankName: '',
                accountNumber: '',
                ifscCode: ''
            });
            setMarkerPosition(defaultCenter);
            setMapCenter(defaultCenter);
            setIsSearchingLocation(false);
            setSearchResults([]);
            setHasNoResults(false);
            setIsSearching(false);
            setSearchValue('');
        }
    }, [isOpen]);

    // Click outside search suggestions
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (searchResultRef.current && !searchResultRef.current.contains(event.target)) {
                setSearchResults([]);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        if (propertyType === 'Apartment') {
            setApartmentDetails(prev => ({ ...prev, [name]: value }));
        } else if (propertyType === 'PGs') {
            setPgDetails(prev => ({ ...prev, [name]: value }));
        } else {
            setHotelDetails(prev => ({ ...prev, [name]: value }));
        }

        if (errorFields.includes(name)) {
            setErrorFields(prev => prev.filter(f => f !== name));
        }
    };

    const handleBankInputChange = (e) => {
        const { name, value } = e.target;
        setBankDetails(prev => ({ ...prev, [name]: value }));
        if (errorFields.includes(name)) {
            setErrorFields(prev => prev.filter(f => f !== name));
        }
    };

    const handlePincodeLookup = async (pincode) => {
        if (pincode.length !== 6) return;
        try {
            const response = await fetch(`https://api.postalpincode.in/pincode/${pincode}`);
            const data = await response.json();
            if (data[0].Status === "Success") {
                const postOffice = data[0].PostOffice[0];
                const updates = {
                    state: postOffice.State,
                    city: postOffice.District,
                    colonyArea: postOffice.Name,
                    pincode: pincode
                };
                if (propertyType === 'Apartment') {
                    setApartmentDetails(prev => ({ ...prev, ...updates }));
                } else if (propertyType === 'PGs') {
                    setPgDetails(prev => ({ ...prev, ...updates }));
                } else {
                    setHotelDetails(prev => ({ ...prev, ...updates }));
                }
            }
        } catch (error) {
            console.error("Pincode error:", error);
        }
    };

    const onAutocompleteLoad = (autocompleteInstance) => {
        setAutocomplete(autocompleteInstance);
    };

    const reverseGeocode = (lat, lng) => {
        const updateAddressFields = (state, city, colonyArea, pincode, fullAddress) => {
            const googleMapsLink = `https://www.google.com/maps?q=${lat},${lng}`;
            const updates = { 
                state: state || '', 
                city: city || '', 
                colonyArea: colonyArea || '', 
                pincode: pincode || '', 
                googleMapsLink,
                fullAddress: fullAddress || ''
            };

            if (propertyType === 'Apartment') {
                setApartmentDetails(prev => ({ ...prev, ...updates }));
            } else if (propertyType === 'PGs') {
                setPgDetails(prev => ({ ...prev, ...updates }));
            } else {
                setHotelDetails(prev => ({ ...prev, ...updates }));
            }
        };

        // Try Google Geocoder first
        if (window.google && window.google.maps) {
            const geocoder = new window.google.maps.Geocoder();
            geocoder.geocode({ location: { lat, lng } }, (results, status) => {
                if (status === 'OK' && results[0]) {
                    const place = results[0];
                    let state = '', city = '', colonyArea = '', pincode = '';
                    const fullAddress = place.formatted_address || '';
                    
                    place.address_components.forEach(component => {
                        const types = component.types;
                        if (types.includes('administrative_area_level_1')) state = component.long_name;
                        if (types.includes('locality')) {
                            city = component.long_name;
                        } else if (!city && types.includes('administrative_area_level_2')) {
                            city = component.long_name;
                        }
                        
                        if (types.includes('sublocality_level_1')) {
                            colonyArea = component.long_name;
                        } else if (!colonyArea && types.includes('sublocality_level_2')) {
                            colonyArea = component.long_name;
                        } else if (!colonyArea && types.includes('neighborhood')) {
                            colonyArea = component.long_name;
                        }
                        
                        if (types.includes('postal_code')) pincode = component.long_name;
                    });

                    updateAddressFields(state, city, colonyArea, pincode, fullAddress);
                } else {
                    console.warn("Google Geocoder failed or not allowed, falling back to OSM Nominatim:", status);
                    fetchOSMNominatim(lat, lng, updateAddressFields);
                }
            });
        } else {
            fetchOSMNominatim(lat, lng, updateAddressFields);
        }
    };

    const fetchOSMNominatim = async (lat, lng, callback) => {
        try {
            const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`, {
                headers: {
                    'Accept-Language': 'en'
                }
            });
            const data = await response.json();
            if (data && data.address) {
                const addr = data.address;
                const state = addr.state || '';
                const city = addr.city || addr.town || addr.municipality || addr.county || '';
                const colonyArea = addr.suburb || addr.neighbourhood || addr.village || addr.subdistrict || '';
                const pincode = addr.postcode || '';
                const fullAddress = data.display_name || '';
                
                callback(state, city, colonyArea, pincode, fullAddress);
            }
        } catch (error) {
            console.error("OSM Nominatim Geocoding error:", error);
        }
    };

    const onPlaceChanged = () => {
        if (autocomplete !== null) {
            const place = autocomplete.getPlace();
            if (!place.geometry || !place.geometry.location) {
                console.log("No details available for input: '" + place.name + "'");
                return;
            }

            const lat = place.geometry.location.lat();
            const lng = place.geometry.location.lng();
            const newPos = { lat, lng };

            setMarkerPosition(newPos);
            setMapCenter(newPos);
            if (map) {
                map.panTo(newPos);
                map.setZoom(16);
            }

            // Update search input to show the selected place name
            setSearchValue(place.formatted_address || place.name || '');

            // Extract address components
            let state = '', city = '', colonyArea = '', pincode = '';
            const fullAddress = place.formatted_address || '';
            
            place.address_components.forEach(component => {
                const types = component.types;
                if (types.includes('administrative_area_level_1')) state = component.long_name;
                if (types.includes('locality')) {
                    city = component.long_name;
                } else if (!city && types.includes('administrative_area_level_2')) {
                    city = component.long_name;
                }
                
                if (types.includes('sublocality_level_1')) {
                    colonyArea = component.long_name;
                } else if (!colonyArea && types.includes('sublocality_level_2')) {
                    colonyArea = component.long_name;
                } else if (!colonyArea && types.includes('neighborhood')) {
                    colonyArea = component.long_name;
                }
                
                if (types.includes('postal_code')) pincode = component.long_name;
            });

            const googleMapsLink = `https://www.google.com/maps?q=${lat},${lng}`;
            const updates = { state, city, colonyArea, pincode, googleMapsLink, fullAddress };

            if (propertyType === 'Apartment') {
                setApartmentDetails(prev => ({ ...prev, ...updates }));
            } else if (propertyType === 'PGs') {
                setPgDetails(prev => ({ ...prev, ...updates }));
            } else {
                setHotelDetails(prev => ({ ...prev, ...updates }));
            }
        }
    };

    const handleCurrentLocation = () => {
        if (!navigator.geolocation) return;
        setIsSearchingLocation(true);
        navigator.geolocation.getCurrentPosition(async (pos) => {
            const { latitude, longitude } = pos.coords;
            const newPos = { lat: latitude, lng: longitude };
            setMarkerPosition(newPos);
            setMapCenter(newPos);
            if (map) {
                map.panTo(newPos);
                map.setZoom(16);
            }
            
            // Clear the search bar when auto-fetching current location
            setSearchValue('');
            
            // Run reverse geocoding to automatically populate fields
            reverseGeocode(latitude, longitude);
            
            setIsSearchingLocation(false);
        }, (err) => {
            console.error("Geolocation error:", err);
            setIsSearchingLocation(false);
        });
    };

    const handleStepContinue = () => {
        const errors = [];
        if (registrationStep === 1) {
            const isApt = propertyType === 'Apartment';
            const isHotel = propertyType === 'Hotel';
            const details = isApt ? apartmentDetails : (isHotel ? hotelDetails : pgDetails);

            if (!details.managerName) errors.push("managerName");
            if (isApt && !details.apartmentName) errors.push("apartmentName");
            if (propertyType === 'PGs') {
                if (!details.pgName) errors.push("pgName");
                if (!details.pgType) errors.push("pgType");
                if (!details.isProvidingAC) errors.push("isProvidingAC");
            }
            if (isHotel) {
                if (!details.hotelName) errors.push("hotelName");
            }
            if (!details.contactNumber) errors.push("contactNumber");
            if (!details.email) errors.push("email");
            if (isApt && !details.totalFlats) errors.push("totalFlats");
            if ((propertyType === 'PGs' || isHotel) && !details.totalRooms) errors.push("totalRooms");
        } else if (registrationStep === 2) {
            const details = propertyType === 'Apartment' ? apartmentDetails : (propertyType === 'PGs' ? pgDetails : hotelDetails);
            if (!details.state) errors.push("state");
            if (!details.city) errors.push("city");
            if (!details.colonyArea) errors.push("colonyArea");
            if (!details.pincode) errors.push("pincode");
            if (!details.fullAddress) errors.push("fullAddress");
        }

        if (errors.length > 0) {
            setErrorFields(errors);
            return;
        }

        setErrorFields([]);
        setRegistrationStep(s => s + 1);
    };

    const handleSubmit = async () => {
        setIsSubmitting(true);
        const isApt = propertyType === 'Apartment';
        const isHotel = propertyType === 'Hotel';
        const details = isApt ? apartmentDetails : (isHotel ? hotelDetails : pgDetails);

        const finalData = {
            type: propertyType,
            name: isApt ? details.apartmentName : (isHotel ? details.hotelName : details.pgName),
            manager: details.managerName,
            contactNumber: details.contactNumber,
            email: details.email,
            units: isApt ? details.totalFlats : details.totalRooms,
            location: `${details.city}, ${details.state}`,
            address: {
                state: details.state,
                city: details.city,
                area: details.colonyArea,
                pincode: details.pincode,
                googleMapsLink: details.googleMapsLink,
                fullAddress: details.fullAddress
            },
            status: 'Processing',
            city: details.city,
            state: details.state,
            pincode: details.pincode,
            googleMapsLink: details.googleMapsLink,
            fullAddress: details.fullAddress,
            features: isApt ? {} : (isHotel ? {} : {
                pgType: details.pgType,
                ac: details.isProvidingAC
            }),
            bankStatus: 'Pending'
        };

        try {
            if (onComplete) {
                await onComplete(finalData);
            }
            setRegistrationStep(4);
        } catch (err) {
            console.error(err);
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!isOpen) return null;

    const steps = [
        { id: 1, label: 'Basic Info' },
        { id: 2, label: 'Location' },
        { id: 3, label: 'Review' },
        { id: 4, label: 'Success' }
    ];

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="pp-modal-overlay">
                    <motion.div 
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 20 }}
                        className="pp-modal-premium"
                    >
                        {/* Header Section */}
                        <div className="pp-modal-header-premium">
                            <div className="header-top">
                                <h3>Property Registration</h3>
                                <button className="pp-close-btn-premium" onClick={onClose}>
                                    <X size={20} />
                                </button>
                            </div>
                            
                            {/* Modern Step Indicator */}
                            <div className="pp-step-indicator-premium">
                                {steps.map((step, idx) => (
                                    <div key={step.id} className={`step-node ${registrationStep >= step.id ? 'active' : ''} ${registrationStep > step.id ? 'completed' : ''}`}>
                                        <div className="step-circle">
                                            {registrationStep > step.id ? <CheckCircle2 size={16} /> : step.id}
                                        </div>
                                        <span className="step-label">{step.label}</span>
                                        {idx < steps.length - 1 && <div className="step-line" />}
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Modal Body with Animations */}
                        <div className="pp-modal-body-premium">
                            <AnimatePresence mode="wait">
                                {registrationStep === 1 && (
                                    <motion.div 
                                        key="step1"
                                        initial={{ opacity: 0, x: 20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        exit={{ opacity: 0, x: -20 }}
                                        className="step-container"
                                    >
                                        <div className="section-header-premium">
                                            <Sparkles size={18} className="text-teal" />
                                            <span>Start your journey with StayZen</span>
                                        </div>

                                        <div className="property-type-grid-premium">
                                            {[
                                                { id: 'Apartment', label: 'Apartment', icon: Building2 },
                                                { id: 'PGs', label: 'PG / Hostel', icon: Home },
                                                { id: 'Hotel', label: 'Hotel', icon: Hotel }
                                            ].map(item => (
                                                <div 
                                                    key={item.id}
                                                    className={`property-type-card ${propertyType === item.id ? 'selected' : ''}`}
                                                    onClick={() => setPropertyType(item.id)}
                                                >
                                                    <item.icon size={24} />
                                                    <span>{item.label}</span>
                                                    {propertyType === item.id && <div className="card-check"><CheckCircle2 size={14} /></div>}
                                                </div>
                                            ))}
                                        </div>

                                        <div className="premium-form-grid">
                                            <div className="premium-input-group">
                                                <label>Manager Name</label>
                                                <input 
                                                    type="text" 
                                                    name="managerName" 
                                                    placeholder="Anand Rao"
                                                    value={propertyType === 'Apartment' ? apartmentDetails.managerName : (propertyType === 'PGs' ? pgDetails.managerName : hotelDetails.managerName)}
                                                    onChange={handleInputChange}
                                                    className={errorFields.includes('managerName') ? 'error' : ''}
                                                />
                                            </div>
                                            <div className="premium-input-group">
                                                <label>{propertyType === 'Apartment' ? 'Apartment Name' : (propertyType === 'PGs' ? 'PG / Hostel Name' : 'Hotel Name')}</label>
                                                <input 
                                                    type="text" 
                                                    name={propertyType === 'Apartment' ? "apartmentName" : (propertyType === 'PGs' ? "pgName" : "hotelName")}
                                                    placeholder={propertyType === 'Apartment' ? "e.g. Green Meadows" : (propertyType === 'PGs' ? "e.g. StayZen PG" : "e.g. Grand Plaza")}
                                                    value={propertyType === 'Apartment' ? apartmentDetails.apartmentName : (propertyType === 'PGs' ? pgDetails.pgName : hotelDetails.hotelName)}
                                                    onChange={handleInputChange}
                                                    className={errorFields.includes(propertyType === 'Apartment' ? 'apartmentName' : (propertyType === 'PGs' ? 'pgName' : 'hotelName')) ? 'error' : ''}
                                                />
                                            </div>
                                            <div className="premium-input-group">
                                                <label>Contact Number</label>
                                                <input 
                                                    type="tel" 
                                                    name="contactNumber" 
                                                    placeholder="+91 98765 43210"
                                                    value={propertyType === 'Apartment' ? apartmentDetails.contactNumber : (propertyType === 'PGs' ? pgDetails.contactNumber : hotelDetails.contactNumber)}
                                                    onChange={handleInputChange}
                                                    className={errorFields.includes('contactNumber') ? 'error' : ''}
                                                />
                                            </div>
                                            <div className="premium-input-group">
                                                <label>Email Address</label>
                                                <input 
                                                    type="email" 
                                                    name="email" 
                                                    placeholder="manager@stayzen.com"
                                                    value={propertyType === 'Apartment' ? apartmentDetails.email : (propertyType === 'PGs' ? pgDetails.email : hotelDetails.email)}
                                                    onChange={handleInputChange}
                                                    className={errorFields.includes('email') ? 'error' : ''}
                                                />
                                            </div>
                                            <div className="premium-input-group">
                                                <label>{propertyType === 'Apartment' ? 'Total Flats' : 'Total Rooms'}</label>
                                                <input 
                                                    type="number" 
                                                    name={propertyType === 'Apartment' ? "totalFlats" : "totalRooms"} 
                                                    placeholder="10"
                                                    value={propertyType === 'Apartment' ? apartmentDetails.totalFlats : (propertyType === 'PGs' ? pgDetails.totalRooms : hotelDetails.totalRooms)}
                                                    onChange={handleInputChange}
                                                    className={errorFields.includes(propertyType === 'Apartment' ? 'totalFlats' : 'totalRooms') ? 'error' : ''}
                                                />
                                            </div>
                                        </div>



                                        {propertyType === 'PGs' && (
                                            <div className="premium-form-grid" style={{ marginTop: '12px' }}>
                                                <div className="premium-input-group">
                                                    <label>PG / Hostel Type</label>
                                                    <select name="pgType" value={pgDetails.pgType} onChange={handleInputChange} className={errorFields.includes('pgType') ? 'error' : ''}>
                                                        <option value="">Select</option>
                                                        <option value="Boys PG">Boys PG</option>
                                                        <option value="Girls PG">Girls PG</option>
                                                        <option value="Co-Living">Co-Living</option>
                                                    </select>
                                                </div>
                                                <div className="premium-input-group">
                                                    <label>AC Rooms</label>
                                                    <select name="isProvidingAC" value={pgDetails.isProvidingAC} onChange={handleInputChange} className={errorFields.includes('isProvidingAC') ? 'error' : ''}>
                                                        <option value="">Select</option>
                                                        <option value="Yes">Yes</option>
                                                        <option value="No">No</option>
                                                        <option value="Both">Both</option>
                                                    </select>
                                                </div>
                                            </div>
                                        )}
                                    </motion.div>
                                )}

                                {registrationStep === 2 && (
                                    <motion.div 
                                        key="step2"
                                        initial={{ opacity: 0, x: 20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        exit={{ opacity: 0, x: -20 }}
                                        className="step-container"
                                    >
                                        <div className="section-header-premium">
                                            <MapPin size={18} className="text-teal" />
                                            <span>Tag the precise property location</span>
                                        </div>

                                        <div className="premium-form-grid">
                                            <div className="premium-input-group">
                                                <label>Pincode</label>
                                                <input 
                                                    type="text" 
                                                    name="pincode" 
                                                    placeholder="500081"
                                                    maxLength="6"
                                                    value={propertyType === 'Apartment' ? apartmentDetails.pincode : (propertyType === 'PGs' ? pgDetails.pincode : hotelDetails.pincode)}
                                                    onChange={(e) => {
                                                        handleInputChange(e);
                                                        if (e.target.value.length === 6) handlePincodeLookup(e.target.value);
                                                    }}
                                                    className={errorFields.includes('pincode') ? 'error' : ''}
                                                />
                                            </div>
                                            <div className="premium-input-group">
                                                <label>Locality / Area</label>
                                                <input 
                                                    type="text" 
                                                    name="colonyArea" 
                                                    placeholder="e.g. Madhapur"
                                                    value={propertyType === 'Apartment' ? apartmentDetails.colonyArea : (propertyType === 'PGs' ? pgDetails.colonyArea : hotelDetails.colonyArea)}
                                                    onChange={handleInputChange}
                                                    className={errorFields.includes('colonyArea') ? 'error' : ''}
                                                />
                                            </div>
                                        </div>

                                        <div className="premium-form-grid">
                                            <div className="premium-input-group">
                                                <label>City</label>
                                                <input 
                                                    type="text" name="city" placeholder="Hyderabad"
                                                    value={propertyType === 'Apartment' ? apartmentDetails.city : (propertyType === 'PGs' ? pgDetails.city : hotelDetails.city)}
                                                    onChange={handleInputChange}
                                                    className={errorFields.includes('city') ? 'error' : ''}
                                                />
                                            </div>
                                            <div className="premium-input-group">
                                                <label>State</label>
                                                <input 
                                                    type="text" name="state" placeholder="Telangana"
                                                    value={propertyType === 'Apartment' ? apartmentDetails.state : (propertyType === 'PGs' ? pgDetails.state : hotelDetails.state)}
                                                    onChange={handleInputChange}
                                                    className={errorFields.includes('state') ? 'error' : ''}
                                                />
                                            </div>
                                        </div>

                                            {/* NEW: Full Address Field */}
                                            <div className="premium-input-group" style={{ marginTop: '16px', marginBottom: '16px' }}>
                                                <label>Full Address (Door No, Street, Landmark etc.)</label>
                                                <textarea 
                                                    name="fullAddress"
                                                    placeholder="Enter your complete address details here..."
                                                    value={propertyType === 'Apartment' ? apartmentDetails.fullAddress : (propertyType === 'PGs' ? pgDetails.fullAddress : hotelDetails.fullAddress)}
                                                    onChange={handleInputChange}
                                                    className={`premium-textarea ${errorFields.includes('fullAddress') ? 'error' : ''}`}
                                                    style={{ minHeight: '80px', borderRadius: '14px', padding: '12px', border: '2px solid #e2e8f0', background: '#f8fafc', width: '100%', outline: 'none', fontSize: '14px' }}
                                                />
                                            </div>

                                            <div className="premium-input-group" style={{ marginBottom: '16px' }}>
                                                <label>Search for your location</label>
                                                <div className="map-search-container">
                                                    {isLoaded ? (
                                                        <Autocomplete
                                                                onLoad={onAutocompleteLoad}
                                                                onPlaceChanged={onPlaceChanged}
                                                                options={{
                                                                    componentRestrictions: { country: "in" },
                                                                    fields: ["address_components", "geometry", "icon", "name", "formatted_address"],
                                                                    types: ["establishment", "geocode"]
                                                                }}
                                                            >
                                                            <div className="search-pill-standalone">
                                                                <Search className="search-pill-icon" size={18} />
                                                                <input 
                                                                    type="text" 
                                                                    placeholder="Search building, street, or area..."
                                                                    className="map-floating-input"
                                                                    value={searchValue}
                                                                    onChange={(e) => setSearchValue(e.target.value)}
                                                                />
                                                            </div>
                                                        </Autocomplete>
                                                    ) : (
                                                        <div className="search-pill-standalone">
                                                            <Loader2 className="search-pill-icon pp-spin" size={18} />
                                                            <input type="text" placeholder="Loading Maps..." className="map-floating-input" disabled />
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Google Maps Link Field with Detection Arrow */}
                                            <div className="premium-input-group" style={{ marginBottom: '16px' }}>
                                                <label>Google Maps Link (Automated)</label>
                                                <div className="map-link-detect-wrapper">
                                                    <input 
                                                        type="text" 
                                                        name="googleMapsLink"
                                                        placeholder="Auto-populated Maps link"
                                                        value={propertyType === 'Apartment' ? apartmentDetails.googleMapsLink : (propertyType === 'PGs' ? pgDetails.googleMapsLink : hotelDetails.googleMapsLink)}
                                                        onChange={handleInputChange}
                                                        className="map-link-input"
                                                    />
                                                    <button 
                                                        className={`detect-location-btn ${isSearchingLocation ? 'loading' : ''}`}
                                                        onClick={handleCurrentLocation}
                                                        disabled={isSearchingLocation}
                                                        title="Detect current location"
                                                        type="button"
                                                    >
                                                        {isSearchingLocation ? <Loader2 className="pp-spin" size={20} /> : <Navigation size={20} />}
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="map-preview-premium">
                                                {isLoaded ? (
                                                    <GoogleMap
                                                        mapContainerStyle={mapContainerStyle}
                                                        center={mapCenter}
                                                        zoom={15}
                                                        onLoad={map => setMap(map)}
                                                        onClick={(e) => {
                                                            const newPos = { lat: e.latLng.lat(), lng: e.latLng.lng() };
                                                            setMarkerPosition(newPos);
                                                            setSearchValue(''); // Clear search when directly locating on map
                                                            reverseGeocode(newPos.lat, newPos.lng);
                                                        }}
                                                        options={{
                                                            disableDefaultUI: true,
                                                            zoomControl: true,
                                                        }}
                                                    >
                                                        <Marker 
                                                            position={markerPosition} 
                                                            draggable={true}
                                                            onDragEnd={(e) => {
                                                                const newPos = { lat: e.latLng.lat(), lng: e.latLng.lng() };
                                                                setMarkerPosition(newPos);
                                                                setSearchValue(''); // Clear search when dragging marker
                                                                reverseGeocode(newPos.lat, newPos.lng);
                                                            }}
                                                        />
                                                    </GoogleMap>
                                                ) : (
                                                    <div className="map-loading-placeholder">
                                                        {loadError ? "Error loading maps" : "Loading Map..."}
                                                    </div>
                                                )}

                                                {/* Bottom Hint Pill */}
                                                <div className="map-bottom-pill">
                                                    <MousePointer2 size={14} />
                                                    <span>Move marker to your exact location</span>
                                                </div>
                                            </div>

                                    </motion.div>
                                )}



                                {registrationStep === 3 && (
                                    <motion.div 
                                        key="step3"
                                        initial={{ opacity: 0, scale: 0.95 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        exit={{ opacity: 0, scale: 0.95 }}
                                        className="step-container review-container"
                                    >
                                        <div className="review-hero">
                                            <Info size={40} className="text-teal" />
                                            <h3>Verify Property Details</h3>
                                            <p>Please double-check the information before submission.</p>
                                        </div>

                                        <div className="review-summary-premium">
                                            <div className="review-item">
                                                <span>Property Name</span>
                                                <strong>{propertyType === 'Apartment' ? apartmentDetails.apartmentName : (propertyType === 'PGs' ? pgDetails.pgName : hotelDetails.hotelName)}</strong>
                                            </div>
                                            <div className="review-item">
                                                <span>Property Type</span>
                                                <strong className="text-teal">{propertyType === 'Apartment' ? 'Apartment' : (propertyType === 'PGs' ? 'PG / Hostel' : 'Hotel')}</strong>
                                            </div>
                                            <div className="review-item">
                                                <span>Manager</span>
                                                <strong>{propertyType === 'Apartment' ? apartmentDetails.managerName : (propertyType === 'PGs' ? pgDetails.managerName : hotelDetails.managerName)}</strong>
                                            </div>
                                            <div className="review-item">
                                                <span>Capacity</span>
                                                <strong>{propertyType === 'Apartment' ? `${apartmentDetails.totalFlats} Flats` : `${pgDetails.totalRooms || hotelDetails.totalRooms} Rooms`}</strong>
                                            </div>
                                            <div className="review-item">
                                                <span>Location</span>
                                                <strong>{propertyType === 'Apartment' ? `${apartmentDetails.colonyArea}, ${apartmentDetails.city}` : (propertyType === 'PGs' ? `${pgDetails.colonyArea}, ${pgDetails.city}` : `${hotelDetails.colonyArea}, ${hotelDetails.city}`)}</strong>
                                            </div>

                                        </div>
                                        
                                        <div className="disclaimer-premium">
                                            <AlertCircle size={14} />
                                            <span>By submitting, you agree to StayZen's terms for property owners.</span>
                                        </div>
                                    </motion.div>
                                )}

                                {registrationStep === 4 && (
                                    <motion.div 
                                        key="step4"
                                        initial={{ opacity: 0, y: 30 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="step-container success-container"
                                    >
                                        <div className="success-lottie-proxy">
                                            <div className="icon-wrap">
                                                <Rocket className="rocket-anim" size={48} />
                                                <Sparkles className="spark-1" size={16} />
                                                <Sparkles className="spark-2" size={16} />
                                            </div>
                                        </div>
                                        <h2>Submission Received!</h2>
                                        <p>Your property registration is now under review by our admin panel. Usually takes less than 24 hours.</p>
                                        <div className="next-steps-premium">
                                            <div className="step-point">1. Admin reviews documentation</div>
                                            <div className="step-point">2. Automated verification check</div>
                                            <div className="step-point">3. Live on StayZen platform</div>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>

                        {/* Footer Section */}
                        <div className="pp-modal-footer-premium">
                            {errorFields.length > 0 && registrationStep < 3 && (
                                <div className="error-hint-premium">
                                    <AlertCircle size={14} />
                                    <span>Fill all required fields</span>
                                </div>
                            )}
                            
                            <div className="footer-actions-premium">
                                {registrationStep < 4 && (
                                    <button 
                                        className="btn-cancel-premium" 
                                        onClick={() => registrationStep === 1 ? onClose() : setRegistrationStep(s => s - 1)}
                                    >
                                        {registrationStep === 1 ? 'Discard' : 'Go Back'}
                                    </button>
                                )}
                                {registrationStep < 3 ? (
                                    <button className="btn-continue-premium" onClick={handleStepContinue}>
                                        Continue <ChevronRight size={18} />
                                    </button>
                                ) : (
                                    registrationStep === 3 ? (
                                        <button className="btn-submit-premium" onClick={handleSubmit} disabled={isSubmitting}>
                                            {isSubmitting ? <Loader2 className="pp-spin" size={18} /> : 'Register Property'}
                                        </button>
                                    ) : (
                                        <button className="btn-submit-premium" onClick={onClose}>Done</button>
                                    )
                                )}
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
};

export default PropertyRegistrationModal;
