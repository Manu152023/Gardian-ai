import { GeofenceZone, RouteModificationProposal } from '../types';

/**
 * Calculate distance between two GPS coordinates in meters using the Haversine formula
 */
export function calculateDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3; // Earth radius in meters
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
}

/**
 * Checks if a coordinate is inside a given Geofence Zone
 */
export function isInsideGeofence(userLat: number, userLng: number, zone: GeofenceZone): { isInside: boolean; distanceMeters: number } {
  const distance = calculateDistanceMeters(userLat, userLng, zone.lat, zone.lng);
  return {
    isInside: distance <= zone.radiusMeters,
    distanceMeters: distance
  };
}

/**
 * Checks if a given hour (0-23) falls within an unusual hours window (e.g. 22:00 to 05:00)
 */
export function isHourInUnusualWindow(currentHour: number, startHour: number, endHour: number): boolean {
  if (startHour === endHour) {
    return true; // 24-hour unusual
  }
  if (startHour < endHour) {
    // Normal window within same calendar day (e.g. 01:00 to 05:00)
    return currentHour >= startHour && currentHour < endHour;
  }
  // Overnight wraparound window (e.g. 22:00 to 05:00)
  return currentHour >= startHour || currentHour < endHour;
}

/**
 * Formats 24-hour integer to 12-hour AM/PM label
 */
export function formatHour(hour: number): string {
  const h = hour % 24;
  if (h === 0) return '12:00 AM';
  if (h === 12) return '12:00 PM';
  if (h > 12) return `${h - 12}:00 PM`;
  return `${h}:00 AM`;
}

/**
 * Generates initial realistic Geofence Zones anchored relative to the user's actual GPS coordinates
 */
export function getDefaultGeofenceZones(anchorLat: number, anchorLng: number, anchorAddress: string): GeofenceZone[] {
  return [
    {
      id: 'zone-home',
      name: 'Home Sanctuary',
      type: 'SAFE',
      lat: anchorLat,
      lng: anchorLng,
      radiusMeters: 180,
      address: anchorAddress || 'Primary Residence Sanctuary',
      category: 'home',
      icon: '🏠',
      color: '#10b981', // emerald-500
      unusualHours: {
        enabled: true,
        startHour: 22, // 10:00 PM
        endHour: 5,   // 5:00 AM
        days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      },
      isActive: true,
      autoAlertContacts: true,
      suggestRouteModification: true,
      notes: 'Monitors late-night departures. Triggers route illumination and companion check-in if leaving after 10:00 PM.',
      createdAt: Date.now() - 86400000 * 7
    },
    {
      id: 'zone-work',
      name: 'Work / Campus Tech Hub',
      type: 'SAFE',
      lat: anchorLat + 0.0035,
      lng: anchorLng + 0.0042,
      radiusMeters: 220,
      address: 'Central Campus Quad & Innovation Hub',
      category: 'work',
      icon: '💼',
      color: '#3b82f6', // blue-500
      unusualHours: {
        enabled: true,
        startHour: 21, // 9:00 PM
        endHour: 6,   // 6:00 AM
        days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
      },
      isActive: true,
      autoAlertContacts: true,
      suggestRouteModification: true,
      notes: 'Office & university library zone. Monitors unescorted departures during nighttime overtime.',
      createdAt: Date.now() - 86400000 * 4
    },
    {
      id: 'zone-caution-canal',
      name: 'Dimly-Lit Transit Underpass Corridor',
      type: 'CAUTION',
      lat: anchorLat + 0.0022,
      lng: anchorLng - 0.0035,
      radiusMeters: 250,
      address: 'Industrial Rail Underpass & Unpaved Canal Path',
      category: 'poorly_lit',
      icon: '⚠️',
      color: '#f59e0b', // amber-500
      unusualHours: {
        enabled: true,
        startHour: 20, // 8:00 PM
        endHour: 6,   // 6:00 AM
        days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      },
      isActive: true,
      autoAlertContacts: true,
      suggestRouteModification: true,
      notes: 'Poor municipal street lighting, low foot traffic after dusk. Suggests arterial rerouting via 4th Ave.',
      createdAt: Date.now() - 86400000 * 3
    },
    {
      id: 'zone-caution-secluded',
      name: 'Secluded Cut-Through Alley',
      type: 'CAUTION',
      lat: anchorLat - 0.0038,
      lng: anchorLng + 0.0028,
      radiusMeters: 200,
      address: 'Rear Warehouse Loading Bay & Enclosed Alleyway',
      category: 'danger_corridor',
      icon: '🛑',
      color: '#f43f5e', // rose-500
      unusualHours: {
        enabled: true,
        startHour: 19, // 7:00 PM
        endHour: 6,   // 6:00 AM
        days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      },
      isActive: true,
      autoAlertContacts: true,
      suggestRouteModification: true,
      notes: 'Frequent reports of blind corners and low mobile signal. AI proactively recommends well-lit perimeter.',
      createdAt: Date.now() - 86400000 * 2
    }
  ];
}

/**
 * Builds a route modification proposal when a safe zone is left at unusual hours or a caution zone is entered
 */
export function createRouteModificationProposal(
  zone: GeofenceZone,
  currentCoords: { lat: number; lng: number; address: string },
  triggerReason: string
): RouteModificationProposal {
  return {
    id: `route_mod_${Date.now()}`,
    triggerReason,
    triggerZoneName: zone.name,
    timestamp: Date.now(),
    currentCoords,
    recommendedRoute: {
      name: 'High-Visibility Lit Arterial Avenue (Recommended)',
      description: 'Diverts around dim corridors via Broadway & 5th Ave. 100% illuminated, 4 active 24/7 commercial stores, dedicated municipal emergency call boxes.',
      safetyScore: 98,
      estimatedMinutes: 8,
      features: [
        '💡 100% Continuous High-Lumen Street Lighting',
        '🏪 4 Active 24/7 Verified Safe Havens',
        '📹 Municipal CCTV Coverage Corridor',
        '⏱️ +3 mins compared to direct dark alleyway'
      ],
      color: '#10b981'
    },
    alternativeOptions: [
      {
        title: 'Accept Illuminated Reroute',
        description: 'Auto-load safer transit route in Safe Route Planner with live turn-by-turn guidance.',
        actionType: 'reroute'
      },
      {
        title: 'Activate Guardian Companion Escort',
        description: 'Initiate continuous virtual companion call & auto-alert trusted contacts with real-time GPS stream.',
        actionType: 'escort'
      },
      {
        title: 'Head to Nearest Safe Haven (380m)',
        description: 'Direct step-by-step navigation to District Police Safety Station (Open 24/7).',
        actionType: 'safehaven'
      }
    ]
  };
}
