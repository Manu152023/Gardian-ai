export type RiskLevel = 'SAFE' | 'MODERATE' | 'HIGH' | 'CRITICAL';

export interface SafetyMetrics {
  score: number; // 0 to 100 (100 is perfectly safe, 0 is extreme danger)
  level: RiskLevel;
}

export interface SensorStatus {
  walkingAloneLate: boolean;
  batteryLow: boolean;
  weakNetwork: boolean;
  unfamiliarArea: boolean;
  unusualMovement: boolean;
  rapidSpeedIncrease: boolean;
  longInactivityAfterMotion: boolean;
}

export interface AudioTrigger {
  speechConfidence: number; // 0 to 100
  lastDetectedSpeech: string;
  soundType: 'screaming' | 'glass_break' | 'smoke_alarm' | 'crash' | 'explosion' | null;
  soundConfidence: number; // 0 to 100
}

export interface MotionTrigger {
  fallDetected: boolean;
  crashDetected: boolean;
  suddenRunning: boolean;
  unusualInactivity: boolean;
}

export interface SmartConfidenceScore {
  aggregateScore: number; // 0 to 100
  indicators: {
    name: string;
    weight: number;
    active: boolean;
  }[];
}

export interface ContactPermissions {
  location: boolean;
  battery: boolean;
  autoSos: boolean;
  audioTriggers: boolean;
}

export interface EmergencyContact {
  id: string;
  name: string;
  relation: string;
  phone: string;
  email?: string;
  isTrusted: boolean;
  fullAccess?: boolean;
  avatarColor: string;
  sharingPreference?: 'Always-On' | 'Emergency-Only';
  permissions?: ContactPermissions;
}

export interface DeviceTelemetry {
  deviceId?: string;
  deviceName?: string;
  isRealGps?: boolean;
  lastUpdatedTimestamp?: number;
  batteryLevel: number; // 0 to 100
  isCharging: boolean;
  chargingTime: number | null;
  dischargingTime: number | null;
  batterySupported: boolean;
  
  lat: number;
  lng: number;
  accuracy: number | null;
  speed: number | null;
  altitude: number | null;
  heading?: number | null;
  neighborhood?: string;
  city?: string;
  address: string;
  locationSupported: boolean;
  gpsActive: boolean;

  online: boolean;
  connectionType: string;
  platform: string;
  screenSize: string;
  hardwareConcurrency: number;
}

export interface MedicalProfile {
  bloodType: string;
  allergies: string;
  medications: string;
  conditions: string;
  organDonor: boolean;
}

export interface MapNode {
  id: string;
  name: string;
  x: number; // percentage width 0-100
  y: number; // percentage height 0-100
  lighting: 'good' | 'fair' | 'poor';
  crowdDensity: 'high' | 'medium' | 'low';
  openBusinesses: number;
}

export interface MapEdge {
  from: string;
  to: string;
  safetyScore: number; // 0-100 based on lighting, crowd, etc.
  distance: number; // distance value
}

export interface HazardReport {
  id: string;
  type: 'fire' | 'flood' | 'roadblock' | 'accident' | 'general';
  description: string;
  x: number; // map coordinates
  y: number;
  reporter: string;
  timestamp: string;
}

export interface EvidenceRecord {
  id: string;
  timestamp: string;
  duration: string;
  size: string;
  audioPreviewUrl?: string;
  encrypted: boolean;
  transcript?: string;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'user' | 'guardian'; // Protected User vs. Family Guardian
  pin?: string;
  password?: string;
  passwordHash?: string;
  authMethod?: 'otp' | 'password';
  encryptedToken?: string;
  encryptionAlgorithm?: string;
  isLoggedIn: boolean;
}

export interface LiveShareSession {
  id: string;
  deviceId: string;
  userName: string;
  startedAt: number; // timestamp
  durationHours: number; // e.g. 0.25 (15 mins), 1, 4, 8, 24, or 0 (unlimited)
  durationLabel?: string; // e.g. '15 Mins', '1 Hour', '8 Hours', '24 Hours', 'Continuous'
  expiresAt: number | null; // null if 0 (unlimited)
  active: boolean;
  shareUrl: string;
}

export interface SafetyInsight {
  id: string;
  category: 'battery' | 'schedule' | 'contacts' | 'routes';
  title: string;
  description: string;
  suggestion: string;
}

export interface SosEventRecord {
  id: string;
  timestamp: string; // Formatted date string
  isoDate?: string;
  location: {
    lat: number;
    lng: number;
    address: string;
    accuracy?: number | null;
    speed?: number | null;
  };
  triggerSource: string;
  safetyScore: number;
  riskLevel: RiskLevel;
  detectedSensors: string[];
  audioTriggers?: string[];
  motionTriggers?: string[];
  status: 'Dispatched & Encrypted' | 'Resolved' | 'Averted (User Cancelled)' | 'Emergency Contacts Alerted';
  evidenceRecorded?: boolean;
  notes?: string;
}

export type GeofenceZoneType = 'SAFE' | 'CAUTION';

export interface GeofenceUnusualHours {
  enabled: boolean;
  startHour: number; // 0-23, e.g. 22 for 10 PM
  endHour: number;   // 0-23, e.g. 5 for 5 AM
  days?: string[];   // e.g. ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
}

export interface GeofenceZone {
  id: string;
  name: string;
  type: GeofenceZoneType;
  lat: number;
  lng: number;
  radiusMeters: number;
  address: string;
  category: 'home' | 'work' | 'campus' | 'gym' | 'transit' | 'danger_corridor' | 'poorly_lit' | 'high_crime' | 'other';
  icon: string;
  color: string;
  unusualHours: GeofenceUnusualHours;
  isActive: boolean;
  autoAlertContacts: boolean;
  suggestRouteModification: boolean;
  notes?: string;
  createdAt: number;
}

export interface GeofenceAlertEvent {
  id: string;
  zoneId: string;
  zoneName: string;
  zoneType: GeofenceZoneType;
  eventType: 'EXIT_SAFE_ZONE_UNUSUAL_HOURS' | 'ENTER_CAUTION_ZONE' | 'ENTER_SAFE_ZONE' | 'EXIT_SAFE_ZONE';
  timestamp: number;
  formattedTime: string;
  lat: number;
  lng: number;
  address: string;
  isUnusualHours: boolean;
  routeSuggested?: boolean;
  actionTaken?: string;
}

export interface RouteModificationProposal {
  id: string;
  triggerReason: string;
  triggerZoneName: string;
  timestamp: number;
  currentCoords: {
    lat: number;
    lng: number;
    address: string;
  };
  recommendedRoute: {
    name: string;
    description: string;
    safetyScore: number;
    estimatedMinutes: number;
    features: string[];
    color: string;
  };
  alternativeOptions: {
    title: string;
    description: string;
    actionType: 'escort' | 'contacts' | 'safehaven' | 'reroute';
  }[];
}
