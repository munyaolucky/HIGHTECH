export type TravelMode = 'driving' | 'walking' | 'transit';

export interface CampusLocationConfig {
  institutionName: string;
  campusName: string;
  addressLabel: string;
  country: string;
  phone: string;
  whatsappNumber: string;
  email: string;
  latitude: number;
  longitude: number;
  coordinatesVerified: boolean;
  officeHours: string;
}

export const KITENGELA_CAMPUS: CampusLocationConfig = {
  institutionName: 'HIGHTECH INTERNATIONAL COLLEGE',
  campusName: 'Kitengela Campus',
  addressLabel: 'Kitengela Town, Kajiado County, Kenya',
  country: 'Kenya',
  phone: '+254769313422',
  whatsappNumber: '254769313422',
  email: 'registrar@hitech.ac.ke',
  latitude: -1.481,
  longitude: 36.9601,
  coordinatesVerified: false,
  officeHours: 'Mon – Fri: 7:30 AM – 6:00 PM · Sat: 8:00 AM – 2:00 PM EAT',
};

export function formatCampusCoordinates(campus: CampusLocationConfig = KITENGELA_CAMPUS): string {
  return `${campus.latitude.toFixed(4)}, ${campus.longitude.toFixed(4)}`;
}

export function buildGoogleMapsViewUrl(campus: CampusLocationConfig = KITENGELA_CAMPUS): string {
  const dest = encodeURIComponent(`${campus.latitude},${campus.longitude}`);
  return `https://www.google.com/maps/search/?api=1&query=${dest}`;
}

export function buildGoogleMapsDirectionsUrl(
  mode: TravelMode = 'driving',
  origin?: { lat: number; lng: number } | null,
  campus: CampusLocationConfig = KITENGELA_CAMPUS
): string {
  const params = new URLSearchParams({
    api: '1',
    destination: `${campus.latitude},${campus.longitude}`,
    travelmode: mode,
  });
  if (origin && Number.isFinite(origin.lat) && Number.isFinite(origin.lng)) {
    params.set('origin', `${origin.lat},${origin.lng}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function buildCampusMapEmbedUrl(campus: CampusLocationConfig = KITENGELA_CAMPUS): string {
  const query = encodeURIComponent(`${campus.latitude},${campus.longitude}`);
  return `https://maps.google.com/maps?q=${query}&z=15&output=embed`;
}

export function buildCampusWhatsAppShareUrl(
  venueNote?: string,
  campus: CampusLocationConfig = KITENGELA_CAMPUS
): string {
  const mapsUrl = buildGoogleMapsViewUrl(campus);
  const parts = [
    `${campus.institutionName} — ${campus.campusName}`,
    venueNote ? `Venue: ${venueNote}` : null,
    `Location: ${campus.addressLabel}`,
    `Coordinates: ${formatCampusCoordinates(campus)}`,
    `Map: ${mapsUrl}`,
  ].filter(Boolean);
  return `https://wa.me/?text=${encodeURIComponent(parts.join('\n'))}`;
}
