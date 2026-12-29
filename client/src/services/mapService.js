// Map Abstraction & Routing Service
export const MAP_CONFIG = {
  googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY || null,
  provider: import.meta.env.VITE_GOOGLE_MAPS_API_KEY ? 'google' : 'leaflet',
  defaultCenter: [17.3980, 78.3892], // Manikonda Babai Hotel area
  defaultZoom: 13
};

/**
 * Calculates distance in kilometers between two GPS coordinates using Haversine formula
 */
export function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return null;
  const R = 6371; // Earth radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return parseFloat((R * c).toFixed(2));
}

/**
 * Calculates ETA in minutes based on distance and average speed (km/h)
 */
export function calculateETA(distanceKm, avgSpeedKmH = 30) {
  if (!distanceKm || distanceKm <= 0) return 'Arrived';
  const hours = distanceKm / avgSpeedKmH;
  const minutes = Math.round(hours * 60);
  if (minutes < 1) return '1 min (Approaching)';
  if (minutes > 60) return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  return `${minutes} mins`;
}

/**
 * Estimates travel time from Home to Boarding Point based on travel mode
 */
export function calculateTravelTime(distanceKm, mode = 'walking') {
  if (!distanceKm || distanceKm <= 0) return 'At stop';
  const speed = mode === 'walking' ? 4.5 : mode === 'biking' ? 15 : 25; // km/h
  const minutes = Math.round((distanceKm / speed) * 60);
  if (minutes < 1) return 'Less than 1 min';
  if (minutes > 60) return `${Math.floor(minutes / 60)} hr ${minutes % 60} mins`;
  return `${minutes} mins ${mode}`;
}

/**
 * Fetches actual road navigation polyline from OSRM Routing Engine
 */
export async function fetchOSRMRoute(startLat, startLon, endLat, endLon, mode = 'foot') {
  try {
    const profile = mode === 'foot' ? 'foot' : 'car';
    const url = `https://router.project-osrm.org/route/v1/${profile}/${startLon},${startLat};${endLon},${endLat}?overview=full&geometries=geojson`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    if (data.routes && data.routes.length > 0) {
      const coordinates = data.routes[0].geometry.coordinates;
      // Convert OSRM GeoJSON [lon, lat] to Leaflet [lat, lon]
      const pathPoints = coordinates.map(([lon, lat]) => [lat, lon]);
      const distanceMeters = data.routes[0].distance;
      const durationSeconds = data.routes[0].duration;
      return {
        pathPoints,
        distanceKm: parseFloat((distanceMeters / 1000).toFixed(2)),
        durationMins: Math.round(durationSeconds / 60)
      };
    }
  } catch (err) {
    console.warn('OSRM routing fetch warning, falling back to direct line:', err);
  }
  return null;
}
