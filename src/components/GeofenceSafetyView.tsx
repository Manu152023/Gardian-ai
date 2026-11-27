import React, { useState, useEffect, useRef } from 'react';
import { 
  Shield, AlertTriangle, MapPin, Navigation, Clock, Plus, 
  Trash2, Edit3, Check, X, ShieldCheck, ShieldAlert, Sparkles, 
  RotateCcw, Sliders, Layers, Eye, CheckCircle2, Bell, Radio, 
  Compass, ArrowRight, Activity, Smartphone
} from 'lucide-react';
import { GeofenceZone, GeofenceZoneType, DeviceTelemetry, EmergencyContact, RouteModificationProposal } from '../types';
import { formatHour, calculateDistanceMeters } from '../utils/geofenceUtils';

interface GeofenceSafetyViewProps {
  telemetry: DeviceTelemetry;
  zones: GeofenceZone[];
  zoneStatusList: {
    zone: GeofenceZone;
    isInside: boolean;
    distanceMeters: number;
    isUnusualHoursNow: boolean;
  }[];
  onAddZone: (zone: Omit<GeofenceZone, 'id' | 'createdAt'>) => void;
  onUpdateZone: (id: string, updates: Partial<GeofenceZone>) => void;
  onDeleteZone: (id: string) => void;
  onToggleZoneActive: (id: string) => void;
  onTestUnusualHoursDeparture: () => void;
  onTestCautionZoneEntry: () => void;
  onResetSimulation: () => void;
  isSimulating: boolean;
  effectiveLat: number;
  effectiveLng: number;
  currentHour: number;
  contacts?: EmergencyContact[];
  onNavigateToPlanner?: (destinationName: string, lat: number, lng: number) => void;
  onActivateEscortMode?: () => void;
}

export const GeofenceSafetyView: React.FC<GeofenceSafetyViewProps> = ({
  telemetry,
  zones,
  zoneStatusList,
  onAddZone,
  onUpdateZone,
  onDeleteZone,
  onToggleZoneActive,
  onTestUnusualHoursDeparture,
  onTestCautionZoneEntry,
  onResetSimulation,
  isSimulating,
  effectiveLat,
  effectiveLng,
  currentHour,
  contacts = [],
  onNavigateToPlanner,
  onActivateEscortMode
}) => {
  // Leaflet map refs
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const userMarkerRef = useRef<any>(null);
  const zoneCirclesRef = useRef<{ [zoneId: string]: any }>({});
  const zoneMarkersRef = useRef<{ [zoneId: string]: any }>({});
  const clickMarkerRef = useRef<any>(null);

  // Modal / Drawer state for adding/editing a zone
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [editingZoneId, setEditingZoneId] = useState<string | null>(null);

  // Form state
  const [formName, setFormName] = useState<string>('');
  const [formType, setFormType] = useState<GeofenceZoneType>('SAFE');
  const [formLat, setFormLat] = useState<number>(effectiveLat);
  const [formLng, setFormLng] = useState<number>(effectiveLng);
  const [formRadius, setFormRadius] = useState<number>(180);
  const [formAddress, setFormAddress] = useState<string>('');
  const [formCategory, setFormCategory] = useState<GeofenceZone['category']>('home');
  const [formUnusualEnabled, setFormUnusualEnabled] = useState<boolean>(true);
  const [formStartHour, setFormStartHour] = useState<number>(22); // 10 PM
  const [formEndHour, setFormEndHour] = useState<number>(5);   // 5 AM
  const [formAlertContacts, setFormAlertContacts] = useState<boolean>(true);
  const [formSuggestReroute, setFormSuggestReroute] = useState<boolean>(true);
  const [formNotes, setFormNotes] = useState<string>('');

  // Map click mode
  const [isPickingFromMap, setIsPickingFromMap] = useState<boolean>(false);

  // Category options
  const CATEGORIES = [
    { id: 'home', label: 'Home Sanctuary', icon: '🏠', type: 'SAFE' },
    { id: 'work', label: 'Work / Campus', icon: '💼', type: 'SAFE' },
    { id: 'campus', label: 'University / Dorm', icon: '🎓', type: 'SAFE' },
    { id: 'gym', label: 'Fitness / Rec Center', icon: '🏋️', type: 'SAFE' },
    { id: 'poorly_lit', label: 'Poorly Lit Corridor', icon: '⚠️', type: 'CAUTION' },
    { id: 'danger_corridor', label: 'Isolated Alleyway', icon: '🛑', type: 'CAUTION' },
    { id: 'high_crime', label: 'High-Incident Crossing', icon: '🚨', type: 'CAUTION' },
    { id: 'transit', label: 'Transit Hub / Depot', icon: '🚆', type: 'SAFE' },
  ];

  // Initialize or re-render Leaflet Map
  useEffect(() => {
    const L = (window as any).L;
    if (!L || !mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [effectiveLat, effectiveLng],
        zoom: 15,
        zoomControl: false,
        attributionControl: true
      });

      L.control.zoom({ position: 'bottomright' }).addTo(map);

      // Dark tactical carto tiles
      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; CARTO &copy; OpenStreetMap',
        maxZoom: 20
      }).addTo(map);

      // Map Click Handler for placing or modifying zones
      map.on('click', (e: any) => {
        const { lat, lng } = e.latlng;
        setFormLat(Number(lat.toFixed(6)));
        setFormLng(Number(lng.toFixed(6)));
        setFormAddress(`Map Pin: ${lat.toFixed(5)}, ${lng.toFixed(5)}`);

        // Show marker on clicked location
        if (clickMarkerRef.current) {
          clickMarkerRef.current.setLatLng([lat, lng]);
        } else {
          clickMarkerRef.current = L.circleMarker([lat, lng], {
            radius: 8,
            color: '#6366f1',
            fillColor: '#818cf8',
            fillOpacity: 0.9,
            weight: 3
          }).addTo(map);
        }

        setIsPickingFromMap(false);
      });

      mapInstanceRef.current = map;

      setTimeout(() => {
        try { map.invalidateSize(); } catch (e) {}
      }, 200);
    }

    return () => {};
  }, []);

  // Update user marker position
  useEffect(() => {
    const L = (window as any).L;
    const map = mapInstanceRef.current;
    if (!map || !L) return;

    const userPinHtml = `
      <div class="relative flex items-center justify-center">
        <span class="absolute inline-flex h-9 w-9 rounded-full bg-indigo-500/50 opacity-75 animate-ping"></span>
        <div class="relative w-6 h-6 rounded-full bg-indigo-600 border-2 border-white shadow-xl flex items-center justify-center text-white text-[11px] font-bold">
          📍
        </div>
        <div class="absolute -top-6 whitespace-nowrap bg-slate-900/90 text-[10px] font-mono font-bold text-indigo-300 px-2 py-0.5 rounded-full border border-indigo-500/40 shadow-md">
          DEVICE (${isSimulating ? 'SIM' : 'GPS'})
        </div>
      </div>
    `;

    const userIcon = L.divIcon({
      html: userPinHtml,
      className: '',
      iconSize: [36, 36],
      iconAnchor: [18, 18]
    });

    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng([effectiveLat, effectiveLng]);
    } else {
      userMarkerRef.current = L.marker([effectiveLat, effectiveLng], { icon: userIcon })
        .bindPopup(`<div class="p-1 font-sans text-slate-900">
          <strong class="text-indigo-600 text-xs block">📍 YOUR CURRENT POSITION</strong>
          <span class="text-[11px] text-slate-700 block mt-0.5">${telemetry.address || 'Active Device'}</span>
        </div>`)
        .addTo(map);
    }

    if (!isPickingFromMap) {
      map.panTo([effectiveLat, effectiveLng], { animate: true, duration: 0.8 });
    }
  }, [effectiveLat, effectiveLng, telemetry.address, isSimulating, isPickingFromMap]);

  // Render Geofence circles & markers on the map
  useEffect(() => {
    const L = (window as any).L;
    const map = mapInstanceRef.current;
    if (!map || !L) return;

    // Clear removed zones
    Object.keys(zoneCirclesRef.current).forEach(id => {
      if (!zones.find(z => z.id === id)) {
        if (zoneCirclesRef.current[id]) map.removeLayer(zoneCirclesRef.current[id]);
        if (zoneMarkersRef.current[id]) map.removeLayer(zoneMarkersRef.current[id]);
        delete zoneCirclesRef.current[id];
        delete zoneMarkersRef.current[id];
      }
    });

    // Add or update active circles
    zones.forEach(zone => {
      const isSafe = zone.type === 'SAFE';
      const color = isSafe ? '#10b981' : '#f43f5e';
      const fillColor = isSafe ? '#10b981' : '#f43f5e';

      // Circle boundary
      if (zoneCirclesRef.current[zone.id]) {
        zoneCirclesRef.current[zone.id].setLatLng([zone.lat, zone.lng]);
        zoneCirclesRef.current[zone.id].setRadius(zone.radiusMeters);
        zoneCirclesRef.current[zone.id].setStyle({
          color: zone.isActive ? color : '#64748b',
          fillColor: zone.isActive ? fillColor : '#475569',
          fillOpacity: zone.isActive ? (isSafe ? 0.18 : 0.22) : 0.05,
          dashArray: isSafe ? undefined : '6, 6'
        });
      } else {
        const circle = L.circle([zone.lat, zone.lng], {
          radius: zone.radiusMeters,
          color: zone.isActive ? color : '#64748b',
          fillColor: zone.isActive ? fillColor : '#475569',
          fillOpacity: zone.isActive ? (isSafe ? 0.18 : 0.22) : 0.05,
          weight: 2,
          dashArray: isSafe ? undefined : '6, 6'
        }).addTo(map);

        circle.bindPopup(`
          <div class="p-2 font-sans text-slate-900 max-w-xs">
            <div class="flex items-center gap-1.5 font-bold text-xs ${isSafe ? 'text-emerald-700' : 'text-rose-700'}">
              <span>${zone.icon}</span>
              <span>${zone.name}</span>
              <span class="text-[9px] uppercase px-1.5 py-0.2 rounded font-mono ${isSafe ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}">
                ${zone.type} ZONE
              </span>
            </div>
            <p class="text-[11px] text-slate-600 mt-1">${zone.address}</p>
            <div class="text-[10px] text-slate-500 font-mono mt-1 pt-1 border-t border-slate-200">
              Radius: ${zone.radiusMeters}m • Unusual Hours: ${formatHour(zone.unusualHours.startHour)} - ${formatHour(zone.unusualHours.endHour)}
            </div>
          </div>
        `);

        zoneCirclesRef.current[zone.id] = circle;
      }

      // Center Icon Marker
      const iconHtml = `
        <div class="relative flex items-center justify-center cursor-pointer transition-transform hover:scale-110">
          <div class="w-7 h-7 rounded-full ${isSafe ? 'bg-emerald-600' : 'bg-rose-600'} border-2 border-white shadow-lg flex items-center justify-center text-white text-xs">
            ${zone.icon}
          </div>
        </div>
      `;

      const centerIcon = L.divIcon({
        html: iconHtml,
        className: '',
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      });

      if (zoneMarkersRef.current[zone.id]) {
        zoneMarkersRef.current[zone.id].setLatLng([zone.lat, zone.lng]);
      } else {
        const marker = L.marker([zone.lat, zone.lng], { icon: centerIcon })
          .bindPopup(`<strong>${zone.icon} ${zone.name}</strong><br/><span style="font-size:11px">${zone.address}</span>`)
          .addTo(map);
        zoneMarkersRef.current[zone.id] = marker;
      }
    });
  }, [zones]);

  // Open modal for new zone
  const handleOpenAddModal = (defaultType: GeofenceZoneType = 'SAFE') => {
    setEditingZoneId(null);
    setFormType(defaultType);
    setFormName(defaultType === 'SAFE' ? 'My Safe Sanctuary' : 'Caution Crossing Area');
    setFormLat(Number(effectiveLat.toFixed(6)));
    setFormLng(Number(effectiveLng.toFixed(6)));
    setFormRadius(defaultType === 'SAFE' ? 180 : 220);
    setFormAddress(telemetry.address || 'Designated Coordinates');
    setFormCategory(defaultType === 'SAFE' ? 'home' : 'poorly_lit');
    setFormUnusualEnabled(true);
    setFormStartHour(22);
    setFormEndHour(5);
    setFormAlertContacts(true);
    setFormSuggestReroute(true);
    setFormNotes('');
    setShowAddModal(true);
  };

  // Open modal for editing zone
  const handleOpenEditModal = (zone: GeofenceZone) => {
    setEditingZoneId(zone.id);
    setFormType(zone.type);
    setFormName(zone.name);
    setFormLat(zone.lat);
    setFormLng(zone.lng);
    setFormRadius(zone.radiusMeters);
    setFormAddress(zone.address);
    setFormCategory(zone.category);
    setFormUnusualEnabled(zone.unusualHours.enabled);
    setFormStartHour(zone.unusualHours.startHour);
    setFormEndHour(zone.unusualHours.endHour);
    setFormAlertContacts(zone.autoAlertContacts);
    setFormSuggestReroute(zone.suggestRouteModification);
    setFormNotes(zone.notes || '');
    setShowAddModal(true);
  };

  // Handle Save
  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    const selectedCat = CATEGORIES.find(c => c.id === formCategory);
    const icon = selectedCat ? selectedCat.icon : (formType === 'SAFE' ? '🏠' : '⚠️');
    const color = formType === 'SAFE' ? '#10b981' : '#f43f5e';

    if (editingZoneId) {
      onUpdateZone(editingZoneId, {
        name: formName.trim() || 'Custom Zone',
        type: formType,
        lat: formLat,
        lng: formLng,
        radiusMeters: Number(formRadius),
        address: formAddress.trim() || `${formLat.toFixed(4)}, ${formLng.toFixed(4)}`,
        category: formCategory,
        icon,
        color,
        unusualHours: {
          enabled: formUnusualEnabled,
          startHour: Number(formStartHour),
          endHour: Number(formEndHour),
          days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
        },
        autoAlertContacts: formAlertContacts,
        suggestRouteModification: formSuggestReroute,
        notes: formNotes
      });
    } else {
      onAddZone({
        name: formName.trim() || 'Custom Zone',
        type: formType,
        lat: formLat,
        lng: formLng,
        radiusMeters: Number(formRadius),
        address: formAddress.trim() || `${formLat.toFixed(4)}, ${formLng.toFixed(4)}`,
        category: formCategory,
        icon,
        color,
        unusualHours: {
          enabled: formUnusualEnabled,
          startHour: Number(formStartHour),
          endHour: Number(formEndHour),
          days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
        },
        isActive: true,
        autoAlertContacts: formAlertContacts,
        suggestRouteModification: formSuggestReroute,
        notes: formNotes
      });
    }

    setShowAddModal(false);
    if (clickMarkerRef.current && mapInstanceRef.current) {
      mapInstanceRef.current.removeLayer(clickMarkerRef.current);
      clickMarkerRef.current = null;
    }
  };

  // Focus map on zone
  const handleFocusZone = (zone: GeofenceZone) => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([zone.lat, zone.lng], 16, { duration: 1.2 });
      if (zoneCirclesRef.current[zone.id]) {
        zoneCirclesRef.current[zone.id].openPopup();
      }
    }
  };

  // Focus map on user
  const handleFocusUser = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([effectiveLat, effectiveLng], 16, { duration: 1.2 });
    }
  };

  return (
    <div className="space-y-6">
      
      {/* HEADER SECTION */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-900/90 to-indigo-950/60 border border-slate-800 rounded-2xl p-5 shadow-xl">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center">
                <Radio className="w-5 h-5 text-indigo-400 animate-pulse" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-slate-50 tracking-tight flex items-center gap-2">
                  Geofence Safety Defense
                  <span className="text-[10px] font-mono uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                    LIVE RADAR
                  </span>
                </h2>
                <p className="text-xs text-slate-400">
                  Autonomous spatial perimeter protection: Mark Safe Havens & Caution Zones with proactive nighttime route modification.
                </p>
              </div>
            </div>
          </div>

          {/* Action Buttons: Add Zone */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleOpenAddModal('SAFE')}
              className="bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-md shadow-emerald-950/40 cursor-pointer transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Mark Safe Zone</span>
            </button>

            <button
              onClick={() => handleOpenAddModal('CAUTION')}
              className="bg-rose-600 hover:bg-rose-500 text-white font-black text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-md shadow-rose-950/40 cursor-pointer transition-all"
            >
              <AlertTriangle className="w-4 h-4" />
              <span>Mark Caution Zone</span>
            </button>
          </div>
        </div>

        {/* SIMULATION & DEMO TESTING BAR */}
        <div className="mt-4 pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 font-mono text-slate-400">
            <Clock className="w-4 h-4 text-indigo-400" />
            <span>Effective Time: </span>
            <span className="font-bold text-amber-300">
              {formatHour(currentHour)} {isSimulating && '(Simulated)'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-slate-400 font-mono hidden sm:inline">Test Scenarios:</span>
            
            <button
              onClick={onTestUnusualHoursDeparture}
              className="bg-indigo-950 hover:bg-indigo-900 border border-indigo-500/50 text-indigo-200 text-[11px] font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-all"
              title="Simulates leaving Safe Zone at 11:30 PM outside usual hours"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              <span>🧪 Test Safe Zone Exit (11:30 PM)</span>
            </button>

            <button
              onClick={onTestCautionZoneEntry}
              className="bg-rose-950/80 hover:bg-rose-900/90 border border-rose-500/50 text-rose-200 text-[11px] font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-all"
              title="Simulates device entering Caution Zone"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
              <span>🧪 Test Caution Zone Entry</span>
            </button>

            {isSimulating && (
              <button
                onClick={onResetSimulation}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold px-3 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer transition-all"
                title="Reset simulation to real device GPS and clock"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                <span>Reset Simulation</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* MAP & RADAR MONITOR GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* LEAFLET INTERACTIVE MAP (8 COLS) */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl min-h-[460px]">
          {/* Map Toolbar */}
          <div className="bg-slate-950/90 border-b border-slate-800 px-4 py-2.5 flex items-center justify-between text-xs font-mono">
            <div className="flex items-center gap-2 text-slate-300">
              <Compass className="w-4 h-4 text-indigo-400" />
              <span className="font-bold text-slate-200">INTERACTIVE GEOFENCE MAP</span>
              <span className="text-[10px] text-slate-500 hidden sm:inline">• Click map to drop pin</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleFocusUser}
                className="bg-slate-900 hover:bg-slate-800 border border-slate-700 text-indigo-300 text-[11px] px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer"
                title="Center on my location"
              >
                <Navigation className="w-3.5 h-3.5 text-indigo-400" />
                <span>Find Me</span>
              </button>
            </div>
          </div>

          {/* Map Container */}
          <div className="relative flex-grow min-h-[400px]">
            <div ref={mapContainerRef} className="absolute inset-0 w-full h-full z-10" />

            {/* Map Legend Overlay */}
            <div className="absolute bottom-4 left-4 z-20 bg-slate-950/90 border border-slate-800/90 backdrop-blur-md rounded-xl p-2.5 text-[10px] font-mono space-y-1 shadow-lg pointer-events-auto">
              <div className="font-bold text-slate-300 mb-1 border-b border-slate-800 pb-0.5">GEOPROTECTION LEGEND</div>
              <div className="flex items-center gap-1.5 text-emerald-400">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span>
                <span>Safe Zone Boundary (Pulsing)</span>
              </div>
              <div className="flex items-center gap-1.5 text-rose-400">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block border border-dashed border-rose-300"></span>
                <span>Caution Zone (High Risk Area)</span>
              </div>
              <div className="flex items-center gap-1.5 text-indigo-400">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block"></span>
                <span>Your Real-Time Coordinates</span>
              </div>
            </div>
          </div>
        </div>

        {/* ZONE STATUS & PROXIMITY CARDS (5 COLS) */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-4 flex flex-col">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl flex-grow flex flex-col">
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
                <h3 className="text-sm font-extrabold text-slate-100">Live Proximity Radar</h3>
              </div>
              <span className="text-[10px] font-mono text-slate-400 bg-slate-950 border border-slate-800 px-2 py-0.5 rounded-md">
                {zones.length} Configured Zones
              </span>
            </div>

            {/* Zones List */}
            <div className="space-y-3 mt-3 overflow-y-auto max-h-[450px] pr-1">
              {zoneStatusList.map(({ zone, isInside, distanceMeters, isUnusualHoursNow }) => {
                const isSafe = zone.type === 'SAFE';

                return (
                  <div
                    key={zone.id}
                    className={`p-3 rounded-xl border transition-all ${
                      isInside 
                        ? (isSafe 
                            ? 'bg-emerald-950/40 border-emerald-500/50 shadow-md shadow-emerald-950/30' 
                            : 'bg-rose-950/40 border-rose-500/50 shadow-md shadow-rose-950/30')
                        : 'bg-slate-950/70 border-slate-800/80 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{zone.icon}</span>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h4 className="font-extrabold text-xs text-slate-100">
                              {zone.name}
                            </h4>
                            <span className={`text-[9px] font-mono font-bold px-1.5 py-0.2 rounded uppercase ${
                              isSafe ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                            }`}>
                              {zone.type}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 block truncate max-w-[180px]">
                            {zone.address}
                          </span>
                        </div>
                      </div>

                      {/* Inside / Distance Badge */}
                      <div className="text-right shrink-0">
                        {isInside ? (
                          <span className={`inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${
                            isSafe ? 'bg-emerald-500 text-slate-950' : 'bg-rose-500 text-white animate-pulse'
                          }`}>
                            <CheckCircle2 className="w-3 h-3" />
                            {isSafe ? 'INSIDE (SECURE)' : 'IN CAUTION ZONE'}
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono text-slate-400 block bg-slate-900 border border-slate-800 px-2 py-0.5 rounded">
                            {distanceMeters}m away
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Unusual Hours Badge */}
                    <div className="mt-2.5 pt-2 border-t border-slate-800/60 flex items-center justify-between text-[10px] font-mono">
                      <div className="flex items-center gap-1.5 text-slate-400">
                        <Clock className="w-3 h-3 text-indigo-400" />
                        <span>Unusual Hours: {formatHour(zone.unusualHours.startHour)} - {formatHour(zone.unusualHours.endHour)}</span>
                        {isUnusualHoursNow && (
                          <span className="text-amber-400 font-bold bg-amber-400/10 px-1 rounded">ACTIVE NOW</span>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleFocusZone(zone)}
                          className="text-indigo-400 hover:text-indigo-300 p-1 hover:bg-slate-900 rounded cursor-pointer"
                          title="Locate on map"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleOpenEditModal(zone)}
                          className="text-slate-400 hover:text-slate-200 p-1 hover:bg-slate-900 rounded cursor-pointer"
                          title="Edit Zone"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onDeleteZone(zone.id)}
                          className="text-rose-400/70 hover:text-rose-300 p-1 hover:bg-rose-950/40 rounded cursor-pointer"
                          title="Delete Zone"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quick Actions at bottom */}
            <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
              <span className="text-[11px] text-slate-400">
                Safe departure alerts: <strong className="text-emerald-400">Auto-Armed</strong>
              </span>
              <button
                onClick={() => handleOpenAddModal('SAFE')}
                className="text-indigo-400 hover:text-indigo-300 font-semibold text-xs flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Zone</span>
              </button>
            </div>

          </div>
        </div>

      </div>

      {/* ADD / EDIT ZONE MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            
            <div className="bg-slate-950 px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                  formType === 'SAFE' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                }`}>
                  {formType === 'SAFE' ? <ShieldCheck className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                </div>
                <h3 className="font-extrabold text-slate-100 text-sm">
                  {editingZoneId ? 'Configure Geofence Zone' : 'Create New Geofence Zone'}
                </h3>
              </div>
              <button 
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="p-5 overflow-y-auto space-y-4 text-xs">
              
              {/* Type Switcher: Safe vs Caution */}
              <div>
                <label className="block text-slate-400 font-medium mb-1.5">Zone Classification</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormType('SAFE')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                      formType === 'SAFE' 
                        ? 'bg-emerald-950/80 border-emerald-500 text-emerald-300' 
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>Safe Haven Zone</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormType('CAUTION')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                      formType === 'CAUTION' 
                        ? 'bg-rose-950/80 border-rose-500 text-rose-300' 
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <AlertTriangle className="w-4 h-4 text-rose-400" />
                    <span>Caution Corridor</span>
                  </button>
                </div>
              </div>

              {/* Name & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 font-medium mb-1">Zone Name</label>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g., Home, Campus Library, West Underpass"
                    required
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 font-medium mb-1">Category & Icon</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:border-indigo-500"
                  >
                    {CATEGORIES.map(cat => (
                      <option key={cat.id} value={cat.id}>
                        {cat.icon} {cat.label} ({cat.type})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Coordinates & Current Location Shortcut */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-slate-400 font-medium">GPS Location</label>
                  <button
                    type="button"
                    onClick={() => {
                      setFormLat(Number(effectiveLat.toFixed(6)));
                      setFormLng(Number(effectiveLng.toFixed(6)));
                      setFormAddress(telemetry.address || 'My Live Location');
                    }}
                    className="text-indigo-400 hover:text-indigo-300 text-[11px] font-mono flex items-center gap-1 cursor-pointer"
                  >
                    <Navigation className="w-3 h-3" />
                    <span>Use Live Device GPS</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    step="0.000001"
                    value={formLat}
                    onChange={(e) => setFormLat(parseFloat(e.target.value))}
                    placeholder="Latitude"
                    required
                    className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 font-mono text-xs focus:outline-none focus:border-indigo-500"
                  />
                  <input
                    type="number"
                    step="0.000001"
                    value={formLng}
                    onChange={(e) => setFormLng(parseFloat(e.target.value))}
                    placeholder="Longitude"
                    required
                    className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 font-mono text-xs focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <input
                  type="text"
                  value={formAddress}
                  onChange={(e) => setFormAddress(e.target.value)}
                  placeholder="Street Address or landmark..."
                  className="w-full mt-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-300 text-xs focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Radius Slider */}
              <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between font-mono">
                  <span className="text-slate-400 font-medium">Geofence Radius</span>
                  <span className="text-emerald-400 font-bold">{formRadius} meters</span>
                </div>
                <input
                  type="range"
                  min="50"
                  max="1200"
                  step="25"
                  value={formRadius}
                  onChange={(e) => setFormRadius(Number(e.target.value))}
                  className="w-full accent-emerald-500 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                  <span>50m (Immediate)</span>
                  <span>300m (Neighborhood)</span>
                  <span>1200m (District)</span>
                </div>
              </div>

              {/* Scheduled Unusual Hours */}
              <div className="bg-indigo-950/30 border border-indigo-500/30 rounded-xl p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-400" />
                    <div>
                      <span className="font-bold text-slate-200 block text-xs">Unusual Hours Detection</span>
                      <span className="text-[10px] text-slate-400 block">Trigger alert & suggest route modification during this window</span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={formUnusualEnabled}
                    onChange={(e) => setFormUnusualEnabled(e.target.checked)}
                    className="w-4 h-4 accent-indigo-500 cursor-pointer"
                  />
                </div>

                {formUnusualEnabled && (
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800">
                    <div>
                      <label className="block text-[10px] font-mono text-slate-400 mb-1">Start Hour (Dusk/Night)</label>
                      <select
                        value={formStartHour}
                        onChange={(e) => setFormStartHour(Number(e.target.value))}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
                      >
                        {Array.from({ length: 24 }).map((_, i) => (
                          <option key={i} value={i}>
                            {formatHour(i)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-mono text-slate-400 mb-1">End Hour (Dawn/Morning)</label>
                      <select
                        value={formEndHour}
                        onChange={(e) => setFormEndHour(Number(e.target.value))}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
                      >
                        {Array.from({ length: 24 }).map((_, i) => (
                          <option key={i} value={i}>
                            {formatHour(i)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* Auto Actions Toggles */}
              <div className="space-y-2">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formSuggestReroute}
                    onChange={(e) => setFormSuggestReroute(e.target.checked)}
                    className="w-4 h-4 accent-emerald-500 rounded"
                  />
                  <span className="text-slate-300">
                    Auto-propose safer illuminated route modification on unusual departure
                  </span>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formAlertContacts}
                    onChange={(e) => setFormAlertContacts(e.target.checked)}
                    className="w-4 h-4 accent-indigo-500 rounded"
                  />
                  <span className="text-slate-300">
                    Notify trusted emergency contacts with live tracking link on departure
                  </span>
                </label>
              </div>

              {/* Submit Buttons */}
              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-5 py-2 rounded-xl shadow-lg shadow-indigo-950/50 cursor-pointer"
                >
                  {editingZoneId ? 'Save Changes' : 'Create Geofence Zone'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

    </div>
  );
};
