import React, { useEffect, useRef } from 'react';
import './PropertyMap.css';

const PropertyMap = ({ properties, onPropertyClick, center }) => {
    const mapRef = useRef(null);
    const googleMapRef = useRef(null);
    const markersRef = useRef([]);

    useEffect(() => {
        if (!window.google || !mapRef.current) return;

        // Initialize Map
        googleMapRef.current = new window.google.maps.Map(mapRef.current, {
            center: center || { lat: 17.3850, lng: 78.4867 }, // Hyderabad default
            zoom: 12,
            styles: [
                {
                    "featureType": "poi",
                    "elementType": "labels",
                    "stylers": [{ "visibility": "off" }]
                }
            ],
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: false
        });

        return () => {
            // Cleanup markers
            markersRef.current.forEach(marker => marker.setMap(null));
        };
    }, []);

    useEffect(() => {
        if (!googleMapRef.current || !properties) return;

        // Clear existing markers
        markersRef.current.forEach(marker => marker.setMap(null));
        markersRef.current = [];

        const bounds = new window.google.maps.LatLngBounds();
        let hasValidCoords = false;

        properties.forEach(prop => {
            const coords = prop.latitude && prop.longitude 
                ? { lat: Number(prop.latitude), lng: Number(prop.longitude) } 
                : extractCoords(prop.locationLink);

            if (coords) {
                const marker = new window.google.maps.Marker({
                    position: coords,
                    map: googleMapRef.current,
                    title: prop.propertyName || prop.name,
                    animation: window.google.maps.Animation.DROP,
                    label: {
                        text: `₹${((prop.dailyRent || prop.monthlyRent || prop.rent || prop.rentAmount || 0) / 1000).toFixed(1)}k`,
                        color: "#ffffff",
                        fontSize: "12px",
                        fontWeight: "800",
                        fontFamily: "Inter, sans-serif"
                    },
                    icon: {
                        path: "M 0,0 C -15,0 -20,-10 -20,-20 C -20,-30 -10,-40 0,-40 C 10,-40 20,-30 20,-20 C 20,-10 15,0 0,0 Z",
                        fillColor: "#1aa79c",
                        fillOpacity: 1,
                        strokeWeight: 2,
                        strokeColor: "#ffffff",
                        scale: 1.2,
                        labelOrigin: new window.google.maps.Point(0, -20)
                    }
                });

                marker.addListener('click', () => {
                    onPropertyClick(prop);
                });

                markersRef.current.push(marker);
                bounds.extend(coords);
                hasValidCoords = true;
            }
        });

        if (hasValidCoords && properties.length > 0) {
            googleMapRef.current.fitBounds(bounds);
            // Don't zoom in too much if there's only one marker
            if (properties.length === 1) {
                googleMapRef.current.setZoom(15);
            }
        }
    }, [properties, onPropertyClick]);

    const extractCoords = (url) => {
        if (!url || typeof url !== 'string') return null;
        const match = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
        return match ? { lat: parseFloat(match[1]), lng: parseFloat(match[2]) } : null;
    };

    return (
        <div className="map-container-wrapper">
            <div ref={mapRef} className="google-map-canvas" />
        </div>
    );
};

export default PropertyMap;
