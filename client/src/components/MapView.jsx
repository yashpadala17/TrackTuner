import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Navigation, MapPin, Bus, AlertCircle, ExternalLink, Footprints, Car, ArrowRight, ArrowLeft } from 'lucide-react';
import { fetchOSRMRoute, calculateDistanceKm, calculateTravelTime } from '../services/mapService';

// Custom Marker Icons using Leaflet divIcon
const createCustomIcon = (type) => {
  let bgColor = '#2563EB';
  let innerIcon = '🚌';
  
  if (type === 'user') {
    bgColor = '#10B981';
    innerIcon = '🏡';
  } else if (type === 'bp') {
    bgColor = '#F59E0B';
    innerIcon = '🏣';
  } else if (type === 'dest') {
    bgColor = '#EF4444';
    innerIcon = '🎓';
  }

  return L.divIcon({
    className: 'custom-leaflet-marker',
    html: `
      <div style="
        background: ${bgColor};
        color: white;
        width: 40px;
        height: 40px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 20px;
        border: 3px solid white;
        box-shadow: 0 4px 12px rgba(0,0,0,0.35);
      ">
        ${innerIcon}
      </div>
    `,
    iconSize: [40, 40],
    iconAnchor: [20, 20]
  });
};

function MapRecenter({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.setView(center, 13);
    }
  }, [center, map]);
  return null;
}

export default function MapView({
  busLocation = { latitude: 17.3970, longitude: 78.3880, busNumber: 'Bus 08' },
  boardingPoint = { name: 'Babai Hotel, Manikonda', latitude: 17.3980, longitude: 78.3892 },
  destination = { name: 'KG Reddy College of Engineering & Technology', latitude: 17.3208, longitude: 78.2429 },
  tripType = 'pickup', // 'pickup' (Stops -> College) or 'return' (College -> Stops)
  height = '440px'
}) {
  const [userLocation, setUserLocation] = useState(null);
  const [geoPermissionState, setGeoPermissionState] = useState('prompt');
  const [homeToBpPath, setHomeToBpPath] = useState(null);
  const [travelMode, setTravelMode] = useState('foot'); // 'foot' or 'car'

  useEffect(() => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const userPos = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          };
          setUserLocation(userPos);
          setGeoPermissionState('granted');

          // Fetch turn-by-turn road route from Home to Boarding Point
          if (boardingPoint) {
            fetchOSRMRoute(userPos.latitude, userPos.longitude, boardingPoint.latitude, boardingPoint.longitude, travelMode)
              .then(route => {
                if (route) setHomeToBpPath(route.pathPoints);
              });
          }
        },
        (error) => {
          console.warn('Geolocation error:', error.message);
          setGeoPermissionState('denied');
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    } else {
      setGeoPermissionState('unsupported');
    }
  }, [boardingPoint, travelMode]);

  const bpCoords = boardingPoint ? [boardingPoint.latitude, boardingPoint.longitude] : [17.3980, 78.3892];
  const busCoords = busLocation ? [busLocation.latitude, busLocation.longitude] : [17.3970, 78.3880];
  const destCoords = destination ? [destination.latitude, destination.longitude] : [17.3208, 78.2429];
  const userCoords = userLocation ? [userLocation.latitude, userLocation.longitude] : null;

  // Polyline coordinates according to trip direction & driver location
  const homeToBpPolyline = homeToBpPath || (userCoords ? [userCoords, bpCoords] : []);

  // Directional polyline from Driver Location to Destination
  const busRoutePolyline = tripType === 'return'
    ? [destCoords, busCoords, bpCoords]  // College -> Bus -> Boarding Points
    : [bpCoords, busCoords, destCoords]; // Boarding Points -> Bus -> College

  const busLineColor = tripType === 'return' ? '#8B5CF6' : '#2563EB';

  // Distances
  const homeToBpDist = userLocation
    ? calculateDistanceKm(userLocation.latitude, userLocation.longitude, bpCoords[0], bpCoords[1])
    : null;
  const walkTime = homeToBpDist ? calculateTravelTime(homeToBpDist, 'walking') : null;

  const googleMapsDirectionsUrl = userLocation
    ? `https://www.google.com/maps/dir/?api=1&origin=${userLocation.latitude},${userLocation.longitude}&destination=${bpCoords[0]},${bpCoords[1]}&travelmode=${travelMode === 'foot' ? 'walking' : 'driving'}`
    : `https://www.google.com/maps/dir/?api=1&destination=${bpCoords[0]},${bpCoords[1]}`;

  return (
    <div style={{ position: 'relative', width: '100%', height, borderRadius: '16px', overflow: 'hidden', border: '1px solid #E2E8F0', boxShadow: '0 4px 12px rgba(0,0,0,0.08)' }}>
      {geoPermissionState === 'denied' && (
        <div style={{
          position: 'absolute',
          top: '12px',
          left: '12px',
          right: '12px',
          zIndex: 1000,
          background: 'rgba(254, 242, 242, 0.95)',
          border: '1px solid #FECACA',
          borderRadius: '8px',
          padding: '0.5rem 0.75rem',
          fontSize: '0.8rem',
          color: '#991B1B',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem'
        }}>
          <AlertCircle size={16} />
          <span>Location permission denied. Enable browser location for precise route from Home to Boarding Point.</span>
        </div>
      )}

      {/* Top Map Control Bar */}
      <div style={{
        position: 'absolute',
        top: '12px',
        right: '12px',
        zIndex: 1000,
        background: 'rgba(255, 255, 255, 0.95)',
        backdropFilter: 'blur(8px)',
        padding: '0.4rem 0.6rem',
        borderRadius: '10px',
        boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
        display: 'flex',
        alignItems: 'center',
        gap: '0.4rem'
      }}>
        <button
          type="button"
          onClick={() => setTravelMode('foot')}
          style={{
            padding: '0.3rem 0.6rem',
            borderRadius: '6px',
            fontSize: '0.75rem',
            fontWeight: 700,
            background: travelMode === 'foot' ? '#10B981' : '#F1F5F9',
            color: travelMode === 'foot' ? 'white' : '#64748B',
            display: 'flex',
            alignItems: 'center',
            gap: '0.3rem'
          }}
        >
          <Footprints size={14} /> Walk
        </button>
        <button
          type="button"
          onClick={() => setTravelMode('car')}
          style={{
            padding: '0.3rem 0.6rem',
            borderRadius: '6px',
            fontSize: '0.75rem',
            fontWeight: 700,
            background: travelMode === 'car' ? '#2563EB' : '#F1F5F9',
            color: travelMode === 'car' ? 'white' : '#64748B',
            display: 'flex',
            alignItems: 'center',
            gap: '0.3rem'
          }}
        >
          <Car size={14} /> Drive
        </button>
      </div>

      <MapContainer
        center={busCoords || bpCoords}
        zoom={13}
        scrollWheelZoom={false}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapRecenter center={busCoords || bpCoords} />

        {/* Home / Current User Location Marker */}
        {userCoords && (
          <Marker position={userCoords} icon={createCustomIcon('user')}>
            <Popup>
              <div style={{ textAlign: 'center' }}>
                <strong style={{ color: '#047857' }}>🏡 Home / Current Location</strong>
                <br />
                <span style={{ fontSize: '0.8rem', color: '#475569' }}>
                  {homeToBpDist ? `${homeToBpDist} km to Boarding Point` : 'Dynamic GPS'}
                </span>
                <br />
                <a href={googleMapsDirectionsUrl} target="_blank" rel="noreferrer" style={{ fontSize: '0.75rem', color: '#2563EB', fontWeight: 700 }}>
                  Open Turn-by-Turn Navigation ↗
                </a>
              </div>
            </Popup>
          </Marker>
        )}

        {/* Boarding Point Marker (Babai Hotel, Manikonda) */}
        {bpCoords && (
          <Marker position={bpCoords} icon={createCustomIcon('bp')}>
            <Popup>
              <strong>🏣 Boarding Point</strong>
              <br />
              {boardingPoint.name}
              {walkTime && (
                <div style={{ fontSize: '0.75rem', color: '#B45309', fontWeight: 700, marginTop: '0.2rem' }}>
                  ⏱️ ~{walkTime} from Home
                </div>
              )}
            </Popup>
          </Marker>
        )}

        {/* Bus Location Marker */}
        {busCoords && (
          <Marker position={busCoords} icon={createCustomIcon('bus')}>
            <Popup>
              <div style={{ textAlign: 'center' }}>
                <strong style={{ color: '#1E40AF' }}>🚌 {busLocation.busNumber || 'College Bus'}</strong>
                <br />
                <span style={{ fontSize: '0.8rem', color: '#334155', fontWeight: 600 }}>
                  {tripType === 'return' ? '🌙 Return Trip: To Boarding Points' : '☀️ Pickup Trip: To KG Reddy College'}
                </span>
                <br />
                <span style={{ fontSize: '0.75rem', color: '#64748B' }}>Driver Active Location</span>
              </div>
            </Popup>
          </Marker>
        )}

        {/* Destination Marker (KG Reddy College) */}
        {destCoords && (
          <Marker position={destCoords} icon={createCustomIcon('dest')}>
            <Popup>
              <strong>🎓 Destination</strong>
              <br />
              {destination.name}
            </Popup>
          </Marker>
        )}

        {/* 1. GREEN Polyline: Home -> Boarding Point Route */}
        {userCoords && homeToBpPolyline.length > 0 && (
          <Polyline
            positions={homeToBpPolyline}
            color="#10B981"
            weight={5}
            opacity={0.85}
            dashArray={travelMode === 'foot' ? '6, 8' : 'none'}
          />
        )}

        {/* 2. DYNAMIC BUS ROUTE Polyline (Pickup vs Return direction) */}
        <Polyline
          positions={busRoutePolyline}
          color={busLineColor}
          weight={6}
          opacity={0.85}
        />
      </MapContainer>

      {/* Map Legend Overlay at Bottom */}
      <div style={{
        position: 'absolute',
        bottom: '12px',
        left: '12px',
        right: '12px',
        zIndex: 1000,
        background: 'rgba(255, 255, 255, 0.95)',
        backdropFilter: 'blur(8px)',
        padding: '0.6rem 0.85rem',
        borderRadius: '12px',
        boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.5rem',
        fontSize: '0.75rem',
        fontWeight: 700
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#047857' }}>
            <span style={{ width: '16px', height: '4px', background: '#10B981', borderRadius: '2px', display: 'inline-block' }}></span>
            Home → Boarding Point
          </span>

          <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: busLineColor }}>
            <span style={{ width: '16px', height: '4px', background: busLineColor, borderRadius: '2px', display: 'inline-block' }}></span>
            {tripType === 'return' ? '🌙 KG Reddy College → Boarding Points (Return)' : '☀️ Boarding Points → KG Reddy College (Pickup)'}
          </span>
        </div>

        <a
          href={googleMapsDirectionsUrl}
          target="_blank"
          rel="noreferrer"
          style={{
            background: '#2563EB',
            color: 'white',
            padding: '0.35rem 0.75rem',
            borderRadius: '8px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.3rem',
            fontSize: '0.75rem',
            textDecoration: 'none'
          }}
        >
          <ExternalLink size={12} /> Directions to Stop
        </a>
      </div>
    </div>
  );
}
