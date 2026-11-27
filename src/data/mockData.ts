import { EmergencyContact, MedicalProfile, MapNode, MapEdge, HazardReport, EvidenceRecord, SafetyInsight, SosEventRecord } from '../types';

export const INITIAL_CONTACTS: EmergencyContact[] = [
  {
    id: 'contact-1',
    name: 'Sarah Jenkins',
    relation: 'Spouse / Partner',
    phone: '+1 (555) 321-7654',
    isTrusted: true,
    avatarColor: 'bg-emerald-500',
    sharingPreference: 'Always-On'
  },
  {
    id: 'contact-2',
    name: 'David Carter',
    relation: 'Sibling',
    phone: '+1 (555) 987-6543',
    isTrusted: true,
    avatarColor: 'bg-blue-500',
    sharingPreference: 'Emergency-Only'
  },
  {
    id: 'contact-3',
    name: 'Officer Ramirez',
    relation: 'Local Community Officer',
    phone: '+1 (555) 111-2222',
    isTrusted: false,
    avatarColor: 'bg-indigo-500',
    sharingPreference: 'Emergency-Only'
  }
];

export const INITIAL_MEDICAL_PROFILE: MedicalProfile = {
  bloodType: 'O-Negative',
  allergies: 'Penicillin, Peanuts',
  medications: 'Albuterol Inhaler (As Needed)',
  conditions: 'Mild Asthma',
  organDonor: true
};

// Custom interactive map data (7 key nodes across a simulated neighborhood grid)
export const MAP_NODES: MapNode[] = [
  { id: 'node-home', name: 'My Home Residence', x: 15, y: 80, lighting: 'good', crowdDensity: 'low', openBusinesses: 0 },
  { id: 'node-metro', name: 'Metro Transit Center', x: 85, y: 25, lighting: 'good', crowdDensity: 'high', openBusinesses: 5 },
  { id: 'node-boulevard', name: 'Main Boulevard Mall', x: 50, y: 50, lighting: 'good', crowdDensity: 'high', openBusinesses: 12 },
  { id: 'node-park', name: 'Central Park South Path', x: 30, y: 20, lighting: 'poor', crowdDensity: 'low', openBusinesses: 0 },
  { id: 'node-alley', name: 'Industrial Canal Cut-thru', x: 70, y: 75, lighting: 'poor', crowdDensity: 'low', openBusinesses: 0 },
  { id: 'node-elm', name: 'Elm Ave Retail Strip', x: 25, y: 50, lighting: 'fair', crowdDensity: 'medium', openBusinesses: 4 },
  { id: 'node-office', name: 'Workspace HQ', x: 80, y: 80, lighting: 'fair', crowdDensity: 'medium', openBusinesses: 1 }
];

export const MAP_EDGES: MapEdge[] = [
  { from: 'node-home', to: 'node-elm', safetyScore: 85, distance: 400 },
  { from: 'node-home', to: 'node-park', safetyScore: 40, distance: 600 },
  { from: 'node-elm', to: 'node-boulevard', safetyScore: 90, distance: 350 },
  { from: 'node-park', to: 'node-metro', safetyScore: 35, distance: 700 },
  { from: 'node-boulevard', to: 'node-metro', safetyScore: 95, distance: 500 },
  { from: 'node-home', to: 'node-alley', safetyScore: 30, distance: 650 },
  { from: 'node-alley', to: 'node-office', safetyScore: 45, distance: 400 },
  { from: 'node-boulevard', to: 'node-office', safetyScore: 80, distance: 450 },
  { from: 'node-office', to: 'node-metro', safetyScore: 85, distance: 600 }
];

export const INITIAL_HAZARDS: HazardReport[] = [
  {
    id: 'hazard-1',
    type: 'flood',
    description: 'Minor sewer backup and deep standing water. Inpassable for small sedans.',
    x: 35,
    y: 35,
    reporter: 'Marcus Aurel',
    timestamp: '2 hours ago'
  },
  {
    id: 'hazard-2',
    type: 'roadblock',
    description: 'Construction work. Sidewalk blocked. Pedestrians forced to walk on active roadway.',
    x: 65,
    y: 65,
    reporter: 'Diana Prince',
    timestamp: '4 hours ago'
  }
];

export const INITIAL_EVIDENCE: EvidenceRecord[] = [
  {
    id: 'ev-1',
    timestamp: '2026-07-10 22:15',
    duration: '02:14',
    size: '1.2 MB',
    encrypted: true,
    transcript: "Background noise: Heavy wind. User: 'I am walking home, please monitor me. I think a dark car is driving slowly behind.'"
  },
  {
    id: 'ev-2',
    timestamp: '2026-07-08 08:32',
    duration: '00:45',
    size: '420 KB',
    encrypted: true,
    transcript: "User: 'Guardian AI status green, reaching Central Boulevard. Ambient sound is normal.'"
  }
];

export const HISTORICAL_SAFETY_LOGS = [
  { timestamp: 'Monday 22:45', activity: 'Walked alone through unlit zone', riskImpact: 'Safety Score reduced by 15%' },
  { timestamp: 'Tuesday 18:30', activity: 'Low battery alert (<10%) during commute', riskImpact: 'Safety Score reduced by 20%' },
  { timestamp: 'Wednesday 23:15', activity: 'Unusual rapid speed change in unknown area', riskImpact: 'Safety Score reduced by 25%' },
  { timestamp: 'Thursday 12:00', activity: 'Standard daytime commute (Normal baseline)', riskImpact: 'Safety Score stable at 98%' }
];

export const INITIAL_SOS_EVENTS: SosEventRecord[] = [
  {
    id: 'sos-2026-1102-01',
    timestamp: '2026-11-02 23:14:08',
    isoDate: '2026-11-02T23:14:08.000Z',
    location: {
      lat: 13.0827,
      lng: 80.2707,
      address: 'Anna Salai High St, Sector 4 Central Corridor',
      accuracy: 8,
      speed: 1.4
    },
    triggerSource: 'Automated AI Fusion (<30 Safety Score)',
    safetyScore: 25,
    riskLevel: 'CRITICAL',
    detectedSensors: [
      'Walking Alone Late at Night',
      'Unfamiliar Territory / Deviation',
      'Unusual Motion / Erratic Acceleration',
      'Low Device Battery (12%)'
    ],
    audioTriggers: [
      'Acoustic Distress Sound Pattern (84% conf)',
      'Spike in Ambient Loudness (88 dB)'
    ],
    motionTriggers: [
      'Sudden Running Acceleration Detected (14.2 km/h spike)'
    ],
    status: 'Dispatched & Encrypted',
    evidenceRecorded: true,
    notes: 'Triggered automatically when multimodal safety score breached safety threshold (<30). Local audio evidence buffer encrypted immediately.'
  },
  {
    id: 'sos-2026-1029-02',
    timestamp: '2026-10-29 20:45:32',
    isoDate: '2026-10-29T20:45:32.000Z',
    location: {
      lat: 13.0645,
      lng: 80.2458,
      address: 'Industrial Canal Cut-thru, Western Perimeter',
      accuracy: 12,
      speed: 0.0
    },
    triggerSource: 'Fall Detection & Motion Shock',
    safetyScore: 18,
    riskLevel: 'CRITICAL',
    detectedSensors: [
      'Walking Alone Late at Night',
      'Weak Cellular Network (-108 dBm)',
      'Unusual Post-Motion Inactivity (45s)'
    ],
    audioTriggers: [
      'High Impact Acoustic Transient'
    ],
    motionTriggers: [
      'Impact Fall Shock Detected (3.8G peak)',
      'Immobility / Zero Motion Alert'
    ],
    status: 'Emergency Contacts Alerted',
    evidenceRecorded: true,
    notes: 'Hard fall detected with no movement registered for 45 seconds. Automated SMS and GPS beacon dispatched to Sarah Jenkins and Officer Ramirez.'
  },
  {
    id: 'sos-2026-1021-03',
    timestamp: '2026-10-21 21:05:19',
    isoDate: '2026-10-21T21:05:19.000Z',
    location: {
      lat: 13.0782,
      lng: 80.2604,
      address: 'Elm Ave Retail Strip & Metro Plaza Crosswalk',
      accuracy: 5,
      speed: 4.8
    },
    triggerSource: 'Wake Word ("Guardian Help")',
    safetyScore: 30,
    riskLevel: 'HIGH',
    detectedSensors: [
      'Walking Alone Late at Night',
      'Unfamiliar Territory Zone'
    ],
    audioTriggers: [
      'Hands-Free Wake Word "Guardian Help" (96% Confidence)',
      'Urgent Voice Pitch Detected'
    ],
    motionTriggers: [
      'Brisk Walking Pace (4.8 km/h)'
    ],
    status: 'Resolved',
    evidenceRecorded: true,
    notes: 'User invoked hands-free audio wake word while navigating dimly lit crosswalk. Virtual safety companion call initiated and situation stabilized.'
  },
  {
    id: 'sos-2026-1014-04',
    timestamp: '2026-10-14 19:18:44',
    isoDate: '2026-10-14T19:18:44.000Z',
    location: {
      lat: 13.0878,
      lng: 80.2785,
      address: 'Main Boulevard Mall Pedestrian Arcade',
      accuracy: 6,
      speed: 0.8
    },
    triggerSource: 'Manual Panic Button (User Triggered)',
    safetyScore: 35,
    riskLevel: 'HIGH',
    detectedSensors: [
      'Crowded Commute Hub',
      'Unfamiliar Commercial Area'
    ],
    audioTriggers: [
      'Normal Urban Ambient Noise'
    ],
    motionTriggers: [
      'Stationary'
    ],
    status: 'Dispatched & Encrypted',
    evidenceRecorded: false,
    notes: 'User triggered manual emergency override from Quick Action widget. Live telemetry snapshot logged.'
  }
];
