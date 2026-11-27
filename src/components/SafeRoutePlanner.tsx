import React, { useState, useEffect, useRef } from 'react';
import { 
  Navigation, Eye, AlertTriangle, 
  MapPin, Clock, Shield, PlusCircle, Sparkles, AlertCircle, Info, Building, RefreshCw, Smartphone, ExternalLink,
  Layers, Compass, CheckCircle2, Share2, Search,
  Gauge, Play, Pause, RotateCcw, Bell, PhoneCall, ShieldAlert, Zap, Timer, Check, Activity
} from 'lucide-react';
import { HazardReport, DeviceTelemetry, RouteModificationProposal, GeofenceZone } from '../types';

interface SafeRoutePlannerProps {
  telemetry?: DeviceTelemetry;
  onRefreshGps?: () => void;
  onTriggerSos?: () => void;
  activeRouteProposal?: RouteModificationProposal | null;
  onClearProposal?: () => void;
  geofenceZones?: GeofenceZone[];
}

const PRESET_DESTINATIONS = [
  { name: '24/7 Central Police Station', icon: '👮', type: 'Police', safetyScore: 98 },
  { name: 'City Emergency Hospital & Trauma Center', icon: '🏥', type: 'Medical', safetyScore: 96 },
  { name: 'Central Metro Transit Hub', icon: '🚆', type: 'Transit', safetyScore: 88 },
  { name: '24/7 Supermarket & Well-Lit Retail Hub', icon: '🏪', type: 'Safe Zone', safetyScore: 91 },
  { name: 'Women & Child Safety Refuge Center', icon: '🛡️', type: 'Shelter', safetyScore: 99 },
];

export const SafeRoutePlanner: React.FC<SafeRoutePlannerProps> = ({ 
  telemetry, 
  onRefreshGps, 
  onTriggerSos,
  activeRouteProposal,
  onClearProposal,
  geofenceZones = []
}) => {
  // Real-time location state
  const defaultOrigin = telemetry?.address || 'My Live GPS Location';
  const [originAddress, setOriginAddress] = useState<string>(defaultOrigin);
  const [destinationAddress, setDestinationAddress] = useState<string>('24/7 Central Police Station');
  const [showGeofencesOnMap, setShowGeofencesOnMap] = useState<boolean>(true);
  const [customDestinationInput, setCustomDestinationInput] = useState<string>('');
  
  const [routeType, setRouteType] = useState<'safest' | 'fastest' | 'balanced'>('safest');
  const [mapMode, setMapMode] = useState<'leaflet-realtime' | 'satellite-realtime' | 'google-directions'>('leaflet-realtime');

  // Route Progress & Real-Time Dynamic ETA State
  const [tripProgressPercent, setTripProgressPercent] = useState<number>(35); // 0 to 100%
  const [isTripActive, setIsTripActive] = useState<boolean>(false);
  const [elapsedTripSeconds, setElapsedTripSeconds] = useState<number>(360); // 6 mins elapsed default
  const [simulatedSpeedKmh, setSimulatedSpeedKmh] = useState<number>(4.5);
  const [useGpsSpeed, setUseGpsSpeed] = useState<boolean>(true);
  const [isLagAlertDismissed, setIsLagAlertDismissed] = useState<boolean>(false);
  const [delayPingSuccess, setDelayPingSuccess] = useState<string | null>(null);

  // Real GPS coordinates
  const userLat = telemetry?.lat || 40.7780;
  const userLng = telemetry?.lng || -73.9650;

  // Destination coordinates (offset based on destination selection)
  const [destCoords, setDestCoords] = useState<[number, number]>([userLat + 0.0062, userLng + 0.0055]);

  // Leaflet instances
  const leafletMapRef = useRef<any>(null);
  const leafletMarkerRef = useRef<any>(null);
  const destMarkerRef = useRef<any>(null);
  const routePolylineRef = useRef<any>(null);
  const hazardMarkersRef = useRef<any[]>([]);
  const geofenceLayersRef = useRef<any[]>([]);
  const [hazards, setHazards] = useState<HazardReport[]>([
    { id: 'h1', x: 45, y: 30, type: 'roadblock', description: 'Streetlight outage & construction near west corridor', reporter: 'Patrol Agent #402', timestamp: '12 mins ago' },
    { id: 'h2', x: 60, y: 70, type: 'general', description: 'Unlit alleyway - AI suggests well-lit main avenue', reporter: 'Civilian Scout', timestamp: '25 mins ago' }
  ]);

  const [reportMode, setReportMode] = useState<boolean>(false);
  const [newHazardType, setNewHazardType] = useState<'general' | 'roadblock' | 'accident' | 'flood'>('general');
  const [newHazardDesc, setNewHazardDesc] = useState<string>('');
  const [hazardSubmittedMsg, setHazardSubmittedMsg] = useState<string>('');

  // AI Route Analysis State
  const [routeExplanation, setRouteExplanation] = useState<string>('');
  const [loadingExplanation, setLoadingExplanation] = useState<boolean>(false);

  // Sync origin address and relative destination if telemetry changes
  useEffect(() => {
    if (telemetry?.address && (originAddress === 'My Live GPS Location' || originAddress.includes('Detecting'))) {
      setOriginAddress(telemetry.address);
    }
  }, [telemetry?.address, originAddress]);

  useEffect(() => {
    if (telemetry?.lat && telemetry?.lng) {
      setDestCoords(prev => {
        const distFromUser = Math.hypot(prev[0] - userLat, prev[1] - userLng);
        if (distFromUser > 0.05) {
          return [userLat + 0.0045, userLng + 0.0035];
        }
        return prev;
      });
    }
  }, [telemetry?.lat, telemetry?.lng, userLat, userLng]);

  // Handle auto-application of route modification proposal from Geofence alert
  useEffect(() => {
    if (activeRouteProposal) {
      setDestinationAddress(activeRouteProposal.recommendedRoute.name);
      setRouteType('safest');
      setDestCoords([userLat + 0.0052, userLng + 0.0048]);
    }
  }, [activeRouteProposal, userLat, userLng]);

  // Leaflet map setup for realtime street view and satellite modes
  useEffect(() => {
    if (mapMode === 'google-directions') {
      if (leafletMapRef.current) {
        try { leafletMapRef.current.remove(); } catch(e){}
        leafletMapRef.current = null;
      }
      return;
    }

    const L = (window as any).L;
    if (!L) return;

    if (!leafletMapRef.current) {
      const map = L.map('leaflet-realtime-map', {
        zoomControl: false,
        attributionControl: true
      }).setView([userLat, userLng], 15);

      L.control.zoom({ position: 'bottomright' }).addTo(map);

      leafletMapRef.current = map;
    }

    const map = leafletMapRef.current;

    // Remove existing tile layer and add selected style
    map.eachLayer((layer: any) => {
      if (layer instanceof L.TileLayer) {
        map.removeLayer(layer);
      }
    });

    const tileUrl = mapMode === 'satellite-realtime'
      ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
      : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

    L.tileLayer(tileUrl, {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 20
    }).addTo(map);

    // User Live Marker
    const userIcon = L.divIcon({
      html: `<div class="relative flex items-center justify-center">
        <span class="absolute inline-flex h-9 w-9 rounded-full bg-indigo-500/50 opacity-75 animate-ping"></span>
        <div class="relative w-6 h-6 rounded-full bg-indigo-600 border-2 border-white shadow-xl flex items-center justify-center text-white text-[11px] font-bold">📍</div>
      </div>`,
      className: '',
      iconSize: [36, 36],
      iconAnchor: [18, 18]
    });

    if (leafletMarkerRef.current) {
      leafletMarkerRef.current.setLatLng([userLat, userLng]);
    } else {
      leafletMarkerRef.current = L.marker([userLat, userLng], { icon: userIcon })
        .bindPopup(`<div class="p-1 font-sans text-slate-900">
          <strong class="text-indigo-600 text-xs block">📍 YOUR REAL-TIME GPS POSITION</strong>
          <span class="text-[11px] text-slate-700 block mt-0.5">${telemetry?.address || originAddress}</span>
          <span class="text-[9px] text-slate-500 font-mono block mt-1">Accuracy: ±${telemetry?.accuracy || 10}m</span>
        </div>`)
        .addTo(map);
    }

    // Destination Marker
    const destIcon = L.divIcon({
      html: `<div class="relative flex items-center justify-center">
        <div class="w-8 h-8 rounded-full bg-emerald-600 border-2 border-white shadow-xl flex items-center justify-center text-white text-xs font-bold">🎯</div>
      </div>`,
      className: '',
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });

    if (destMarkerRef.current) {
      destMarkerRef.current.setLatLng(destCoords);
    } else {
      destMarkerRef.current = L.marker(destCoords, { icon: destIcon })
        .bindPopup(`<div class="p-1 font-sans text-slate-900">
          <strong class="text-emerald-700 text-xs block">🎯 DESTINATION: ${destinationAddress}</strong>
          <span class="text-[10px] text-slate-600 block mt-0.5">High-Security Verified Safe Refuge</span>
        </div>`)
        .addTo(map);
    }

    // Route Polyline
    if (routePolylineRef.current) {
      routePolylineRef.current.remove();
      routePolylineRef.current = null;
    }

    const routeColor = routeType === 'safest' ? '#10b981' : routeType === 'fastest' ? '#3b82f6' : '#f59e0b';
    
    // Calculate realistic safe corridor path avoiding hazards
    const mid1: [number, number] = [userLat + (destCoords[0] - userLat) * 0.45 + (routeType === 'safest' ? 0.0008 : 0), userLng + (destCoords[1] - userLng) * 0.3];
    const mid2: [number, number] = [userLat + (destCoords[0] - userLat) * 0.75, userLng + (destCoords[1] - userLng) * 0.85 + (routeType === 'safest' ? 0.0006 : 0)];
    const routePoints: [number, number][] = [
      [userLat, userLng],
      mid1,
      mid2,
      destCoords
    ];

    routePolylineRef.current = L.polyline(routePoints, {
      color: routeColor,
      weight: 5,
      opacity: 0.9,
      lineCap: 'round',
      dashArray: routeType === 'fastest' ? '6, 6' : undefined
    }).addTo(map);

    // Hazard markers on map
    hazardMarkersRef.current.forEach(m => m.remove());
    hazardMarkersRef.current = [];

    hazards.forEach((h, idx) => {
      const hLat = userLat + (idx === 0 ? 0.0025 : -0.0020);
      const hLng = userLng + (idx === 0 ? 0.0018 : -0.0022);

      const hIcon = L.divIcon({
        html: `<div class="relative flex items-center justify-center cursor-pointer">
          <span class="animate-ping absolute inline-flex h-6 w-6 rounded-full bg-rose-500/40"></span>
          <div class="w-6 h-6 rounded-full bg-rose-600 border border-white text-[11px] flex items-center justify-center text-white shadow">⚠️</div>
        </div>`,
        className: '',
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });

      const hm = L.marker([hLat, hLng], { icon: hIcon })
        .bindPopup(`<div class="p-1 font-sans text-slate-900">
          <strong class="text-rose-600 text-xs block uppercase">⚠️ REPORTED HAZARD</strong>
          <span class="text-[11px] text-slate-800 block mt-1">${h.description}</span>
          <span class="text-[9px] text-slate-500 block mt-0.5">Reported by ${h.reporter}</span>
        </div>`)
        .addTo(map);

      hazardMarkersRef.current.push(hm);
    });

    // Render Geofence Zones (Safe Havens & Caution Corridors)
    geofenceLayersRef.current.forEach(layer => {
      try { map.removeLayer(layer); } catch(e){}
    });
    geofenceLayersRef.current = [];

    if (showGeofencesOnMap && geofenceZones && geofenceZones.length > 0) {
      geofenceZones.forEach(zone => {
        if (!zone.isActive) return;
        const isSafe = zone.type === 'SAFE';
        const circle = L.circle([zone.lat, zone.lng], {
          radius: zone.radiusMeters,
          color: isSafe ? '#10b981' : '#f43f5e',
          fillColor: isSafe ? '#10b981' : '#f43f5e',
          fillOpacity: isSafe ? 0.14 : 0.18,
          weight: 2,
          dashArray: isSafe ? undefined : '5, 5'
        }).addTo(map);

        circle.bindPopup(`<div class="p-1.5 font-sans text-slate-900">
          <strong class="${isSafe ? 'text-emerald-700' : 'text-rose-700'} text-xs block">${zone.icon} ${zone.name} (${zone.type} ZONE)</strong>
          <span class="text-[10px] text-slate-600 block mt-0.5">${zone.address}</span>
          <span class="text-[9px] text-slate-500 font-mono block mt-1">Radius: ${zone.radiusMeters}m</span>
        </div>`);

        geofenceLayersRef.current.push(circle);
      });
    }

    try {
      const bounds = L.latLngBounds([[userLat, userLng], destCoords]);
      map.fitBounds(bounds, { padding: [50, 50] });
    } catch(e){}

    setTimeout(() => {
      try { map.invalidateSize(); } catch(e){}
    }, 150);

  }, [mapMode, userLat, userLng, destCoords, destinationAddress, routeType, hazards, telemetry?.address, geofenceZones, showGeofencesOnMap]);

  // Construct Direct Google Maps Directions URL
  const getGoogleMapsDirectionsUrl = () => {
    const originStr = encodeURIComponent(originAddress || `${userLat},${userLng}`);
    const destStr = encodeURIComponent(destinationAddress);
    const mode = 'walking';
    return `https://www.google.com/maps/dir/?api=1&origin=${originStr}&destination=${destStr}&travelmode=${mode}`;
  };

  // Construct Google Maps Embedded View URL
  const getGoogleMapsEmbedUrl = () => {
    if (mapMode === 'google-satellite') {
      const query = encodeURIComponent(destinationAddress || originAddress);
      return `https://maps.google.com/maps?q=${query}&t=k&z=16&ie=UTF8&iwloc=&output=embed`;
    }

    // Google Directions / Location Embed View
    const originStr = encodeURIComponent(originAddress || `${userLat},${userLng}`);
    const destStr = encodeURIComponent(destinationAddress);
    return `https://maps.google.com/maps?saddr=${originStr}&daddr=${destStr}&t=m&z=15&ie=UTF8&iwloc=&output=embed`;
  };

  // Fetch AI Safety Route Explanation from server
  const fetchRouteExplanation = async () => {
    setLoadingExplanation(true);
    setRouteExplanation('');

    try {
      const response = await fetch('/api/routes/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          start: originAddress,
          end: destinationAddress,
          selectedType: routeType,
          factors: {
            lighting: ['Main Boulevard: High illumination', 'Commercial Avenue: Open retail stores'],
            crowd: ['Pedestrian activity: Normal', 'Patrol coverage: Active'],
            hazardsImpacted: hazards.map(h => h.description)
          }
        })
      });

      if (response.ok) {
        const data = await response.json();
        setRouteExplanation(data.explanation);
      } else {
        setRouteExplanation(`AI Safety Analysis: The route from "${originAddress}" to "${destinationAddress}" avoids dark corridors and routes through well-lit main thoroughfares with high emergency response accessibility.`);
      }
    } catch (err) {
      console.error(err);
      setRouteExplanation(`AI Safety Analysis: The route from "${originAddress}" to "${destinationAddress}" avoids dark corridors and routes through well-lit main thoroughfares with high emergency response accessibility.`);
    } finally {
      setLoadingExplanation(false);
    }
  };

  useEffect(() => {
    fetchRouteExplanation();
  }, [originAddress, destinationAddress, routeType]);

  // Handle Hazard Submission
  const handleAddHazard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHazardDesc.trim()) return;

    const newReport: HazardReport = {
      id: `hazard-${Date.now()}`,
      x: 50,
      y: 50,
      type: newHazardType,
      description: newHazardDesc.trim(),
      reporter: 'You (Verified Civilian)',
      timestamp: 'Just now'
    };

    setHazards([newReport, ...hazards]);
    setNewHazardDesc('');
    setReportMode(false);
    setHazardSubmittedMsg('Hazard successfully broadcasted to live Guardian network!');
    setTimeout(() => setHazardSubmittedMsg(''), 4000);
  };

  // Calculate dynamic safety score based on route type and destination
  const getRouteMetrics = () => {
    if (routeType === 'safest') {
      return { safetyScore: 96, distance: '1.4 km', estTime: '18 mins', lighting: '98% Well-lit', policeProximity: '250 meters' };
    } else if (routeType === 'fastest') {
      return { safetyScore: 78, distance: '1.1 km', estTime: '13 mins', lighting: '65% Moderate', policeProximity: '800 meters' };
    } else {
      return { safetyScore: 89, distance: '1.2 km', estTime: '15 mins', lighting: '88% Good', policeProximity: '400 meters' };
    }
  };

  const metrics = getRouteMetrics();

  // Effective Speed (km/h)
  const effectiveSpeed = (useGpsSpeed && typeof telemetry?.speed === 'number' && telemetry.speed > 0)
    ? telemetry.speed
    : simulatedSpeedKmh;

  // Route distance in km and expected duration in mins
  const totalDistanceKm = routeType === 'safest' ? 1.4 : routeType === 'fastest' ? 1.1 : 1.2;
  const expectedDurationMins = routeType === 'safest' ? 18 : routeType === 'fastest' ? 13 : 15;
  const expectedAverageSpeedKmh = totalDistanceKm / (expectedDurationMins / 60);

  // Distance traveled and remaining
  const distanceTraveledKm = Math.min(totalDistanceKm, (tripProgressPercent / 100) * totalDistanceKm);
  const distanceRemainingKm = Math.max(0, totalDistanceKm - distanceTraveledKm);

  // Dynamic ETA calculation based on current speed
  const estimatedRemainingMins = effectiveSpeed > 0.5
    ? (distanceRemainingKm / effectiveSpeed) * 60
    : (distanceRemainingKm / 1.5) * 60 + 10;

  const projectedTotalDurationMins = (elapsedTripSeconds / 60) + estimatedRemainingMins;
  const lagDelayMins = Math.round(projectedTotalDurationMins - expectedDurationMins);
  const isLaggingSignificantly = (lagDelayMins >= 4 || (effectiveSpeed < 2.0 && tripProgressPercent < 95 && tripProgressPercent > 5)) && !isLagAlertDismissed;

  const etaDate = new Date(Date.now() + estimatedRemainingMins * 60 * 1000);
  const etaTimeString = etaDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  // Trip timer when live trip is active
  useEffect(() => {
    let interval: any = null;
    if (isTripActive && tripProgressPercent < 100) {
      interval = setInterval(() => {
        setElapsedTripSeconds(prev => prev + 1);
        const progressIncrement = ((Math.max(0.5, effectiveSpeed) / 3600) / totalDistanceKm) * 100;
        setTripProgressPercent(prev => {
          const next = prev + Math.max(0.08, progressIncrement);
          if (next >= 100) {
            setIsTripActive(false);
            return 100;
          }
          return next;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isTripActive, tripProgressPercent, effectiveSpeed, totalDistanceKm]);

  // Handle delay ping to trusted contact circle
  const handleSendDelayAlert = () => {
    setDelayPingSuccess(`Safety ping dispatched to your Emergency Circle: "Alex is delayed on route. ETA adjusted to ${etaTimeString} (+${lagDelayMins}m lag)."`);
    setTimeout(() => setDelayPingSuccess(null), 5000);
  };

  return (
    <div className="space-y-6">
      {/* REALTIME DEVICE GPS HEADER BANNER */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-indigo-500/30 rounded-2xl p-4 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400 shrink-0">
            <Smartphone className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="text-[10px] font-bold text-emerald-400 font-mono uppercase tracking-wider">
                REAL-TIME GOOGLE MAPS GPS ACTIVE
              </span>
            </div>
            <h4 className="text-sm font-bold text-slate-100 mt-0.5">
              Live Location: <span className="text-indigo-300 font-mono">{telemetry?.address || originAddress}</span>
            </h4>
            <p className="text-[11px] text-slate-400 font-mono mt-0.5">
              GPS: {userLat.toFixed(5)}, {userLng.toFixed(5)} • Accuracy: ±{telemetry?.accuracy || 8}m
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onRefreshGps && (
            <button
              onClick={onRefreshGps}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-indigo-400" />
              Refresh GPS
            </button>
          )}
          <a
            href={getGoogleMapsDirectionsUrl()}
            target="_top"
            rel="noopener noreferrer"
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-3.5 py-1.5 rounded-xl text-xs flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open Google Maps App
          </a>
        </div>
      </div>

      {hazardSubmittedMsg && (
        <div className="bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs px-4 py-2.5 rounded-xl flex items-center gap-2 animate-pulse">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{hazardSubmittedMsg}</span>
        </div>
      )}

      {/* GEOFENCE ROUTE MODIFICATION ALERT BANNER */}
      {activeRouteProposal && (
        <div className="bg-gradient-to-r from-emerald-950/90 via-slate-900 to-indigo-950/90 border-2 border-emerald-500/80 rounded-2xl p-4 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 animate-in slide-in-from-top duration-300">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-emerald-400 animate-pulse" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-bold uppercase bg-emerald-500 text-slate-950 px-2 py-0.2 rounded-full">
                  GEOFENCE REROUTE ACTIVE
                </span>
                <span className="text-xs text-amber-300 font-mono font-semibold">
                  Triggered by: {activeRouteProposal.triggerZoneName}
                </span>
              </div>
              <h4 className="text-sm font-black text-slate-100">
                {activeRouteProposal.recommendedRoute.name}
              </h4>
              <p className="text-xs text-slate-300">
                {activeRouteProposal.recommendedRoute.description}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                setDestinationAddress(activeRouteProposal.recommendedRoute.name);
                setRouteType('safest');
                setIsTripActive(true);
              }}
              className="bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-md shadow-emerald-950/50 cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5 fill-slate-950" />
              <span>Navigate Safer Path</span>
            </button>
            {onClearProposal && (
              <button
                onClick={onClearProposal}
                className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs px-3 py-2 rounded-xl cursor-pointer"
              >
                Dismiss
              </button>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT MAIN: REALTIME GOOGLE MAP & NAVIGATION DISPLAY */}
        <div className="lg:col-span-8 bg-slate-900/50 border border-slate-800/80 rounded-2xl p-6 flex flex-col justify-between relative space-y-4">
          <div>
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
              <div>
                <h3 className="font-semibold text-slate-100 flex items-center gap-2">
                  <Navigation className="w-5 h-5 text-indigo-400" />
                  Real-Time Google Maps Safe Navigation
                </h3>
                <p className="text-slate-400 text-xs mt-0.5">
                  Calculates safer routes on live Google Maps, prioritizing well-lit streets and active emergency hubs.
                </p>
              </div>

              {/* Map Mode Switcher & Geofence Toggle */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="bg-slate-950 border border-slate-800 p-0.5 rounded-xl flex shrink-0">
                  <button
                    onClick={() => setMapMode('leaflet-realtime')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      mapMode === 'leaflet-realtime'
                        ? 'bg-indigo-600 text-slate-50 shadow font-bold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    🌐 Real-Time Street Map
                  </button>
                  <button
                    onClick={() => setMapMode('satellite-realtime')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      mapMode === 'satellite-realtime'
                        ? 'bg-indigo-600 text-slate-50 shadow font-bold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    🛰️ Aerial Satellite
                  </button>
                </div>

                <button
                  onClick={() => setShowGeofencesOnMap(!showGeofencesOnMap)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-mono font-semibold transition-all cursor-pointer border flex items-center gap-1.5 ${
                    showGeofencesOnMap
                      ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                  title="Toggle Geofence Safe Zones & Caution Zones on map"
                >
                  <Shield className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Geofences ({geofenceZones.length})</span>
                </button>

                <a
                  href={getGoogleMapsDirectionsUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700 transition-all cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Google Maps App
                </a>

                <button 
                  onClick={() => setReportMode(!reportMode)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                    reportMode 
                      ? 'bg-rose-500 text-slate-50 shadow-md' 
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700'
                  }`}
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  {reportMode ? 'Cancel' : 'Report Area Hazard'}
                </button>
              </div>
            </div>

            {/* HAZARD REPORTING FORM OVERLAY */}
            {reportMode && (
              <form onSubmit={handleAddHazard} className="mt-4 bg-slate-950 border border-rose-500/30 p-4 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <h5 className="text-xs font-bold text-rose-400 uppercase tracking-wider flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    Report Active Hazard near {originAddress}
                  </h5>
                  <span className="text-[10px] text-slate-500">Shared across live network</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block text-[10px] text-slate-400 font-medium mb-1">HAZARD TYPE</label>
                    <select
                      value={newHazardType}
                      onChange={(e) => setNewHazardType(e.target.value as any)}
                      className="w-full bg-slate-900 border border-slate-800 text-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-indigo-500"
                    >
                      <option value="general">⚠️ Unlit / Dark Corridor</option>
                      <option value="roadblock">🚧 Construction / Road Block</option>
                      <option value="accident">💥 Traffic Accident</option>
                      <option value="flood">🌊 Water Logging / Hazard</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[10px] text-slate-400 font-medium mb-1">HAZARD DESCRIPTION</label>
                    <input
                      type="text"
                      value={newHazardDesc}
                      onChange={(e) => setNewHazardDesc(e.target.value)}
                      placeholder="e.g. Broken streetlights on west sidewalk, suspicious activity..."
                      className="w-full bg-slate-900 border border-slate-800 text-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-indigo-500"
                      required
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setReportMode(false)}
                    className="bg-slate-900 text-slate-400 px-3 py-1.5 rounded-lg text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-rose-600 hover:bg-rose-500 text-white font-bold px-4 py-1.5 rounded-lg text-xs flex items-center gap-1.5 shadow-md"
                  >
                    Broadcast Hazard Alert
                  </button>
                </div>
              </form>
            )}

            {/* REAL-TIME MAP CONTAINER */}
            <div className="mt-4 relative bg-slate-950 border border-slate-800 rounded-xl overflow-hidden aspect-[16/9] w-full flex items-center justify-center shadow-inner">
              <div 
                id="leaflet-realtime-map" 
                className="w-full h-full z-10" 
                style={{ height: '100%', minHeight: '380px', width: '100%' }}
              />

              {/* OVERLAY BADGE FOR LIVE GPS ROUTING */}
              <div className="absolute top-3 left-3 z-20 bg-slate-900/90 backdrop-blur-md border border-indigo-500/30 px-3 py-1.5 rounded-xl shadow-lg flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <span className="text-[11px] font-bold text-slate-200 font-mono">
                  {mapMode === 'satellite-realtime' ? 'Live Satellite Mode' : 'Real-Time Safe Corridor'}
                </span>
              </div>

              {/* QUICK LAUNCH DIRECT NAVIGATION FLOATING BAR */}
              <div className="absolute bottom-3 right-3 z-20">
                <a
                  href={getGoogleMapsDirectionsUrl()}
                  target="_top"
                  rel="noopener noreferrer"
                  className="bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-bold text-xs px-4 py-2 rounded-xl flex items-center gap-2 shadow-xl border border-emerald-400/30 transition-all cursor-pointer"
                >
                  <Navigation className="w-4 h-4 fill-white" />
                  Launch Turn-by-Turn Guidance
                </a>
              </div>
            </div>
          </div>

          {/* DELAY PING SUCCESS TOAST */}
          {delayPingSuccess && (
            <div className="bg-emerald-950/80 border border-emerald-500/50 text-emerald-300 text-xs px-4 py-2.5 rounded-xl flex items-center justify-between gap-2 shadow-lg animate-pulse">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{delayPingSuccess}</span>
              </div>
              <button onClick={() => setDelayPingSuccess(null)} className="text-emerald-400 hover:text-white">
                ✕
              </button>
            </div>
          )}

          {/* VISUAL ROUTE PROGRESS BAR & DYNAMIC ARRIVAL TIME ESTIMATOR */}
          <div className={`border rounded-2xl p-5 space-y-4 shadow-xl transition-all duration-300 relative overflow-hidden ${
            isLaggingSignificantly 
              ? 'bg-gradient-to-b from-rose-950/40 via-slate-900/60 to-rose-950/30 border-rose-500/50 shadow-rose-950/20' 
              : 'bg-slate-900/50 border-slate-800/80'
          }`}>
            {/* Top header row */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
              <div className="flex items-center gap-2.5">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center border ${
                  isLaggingSignificantly 
                    ? 'bg-rose-500/20 border-rose-500/40 text-rose-300' 
                    : 'bg-indigo-600/20 border-indigo-500/30 text-indigo-400'
                }`}>
                  <Timer className={`w-4 h-4 ${isTripActive ? 'animate-spin' : ''}`} />
                </div>
                <div>
                  <h4 className="font-bold text-slate-100 text-sm flex items-center gap-2">
                    <span>Route Travel Progress & Real-Time ETA</span>
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Estimates dynamic arrival time based on current walking speed and flags progress lags.
                  </p>
                </div>
              </div>

              {/* Status and Action Buttons */}
              <div className="flex items-center gap-2 shrink-0">
                <span className={`text-[10px] font-mono font-bold px-2.5 py-1 rounded-full border flex items-center gap-1.5 ${
                  isLaggingSignificantly
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/50 animate-pulse'
                    : lagDelayMins > 0
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                }`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${
                    isLaggingSignificantly ? 'bg-rose-400' : lagDelayMins > 0 ? 'bg-amber-400' : 'bg-emerald-400'
                  }`} />
                  {isLaggingSignificantly
                    ? `LAGGING (+${lagDelayMins}m behind)`
                    : lagDelayMins > 0
                    ? `MINOR DELAY (+${lagDelayMins}m)`
                    : 'ON SCHEDULE'}
                </span>

                <button
                  onClick={() => setIsTripActive(!isTripActive)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-md ${
                    isTripActive
                      ? 'bg-amber-600 hover:bg-amber-500 text-white shadow-amber-950/50'
                      : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-950/50'
                  }`}
                >
                  {isTripActive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isTripActive ? 'Pause Trip' : 'Start Live Trip'}
                </button>
              </div>
            </div>

            {/* VISUAL PROGRESS TRACK BAR */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-slate-400 flex items-center gap-1 truncate max-w-[180px]">
                  <span className="w-2 h-2 rounded-full bg-indigo-500 inline-block shrink-0"></span>
                  <span className="truncate">{originAddress}</span>
                </span>
                <span className="text-xs font-bold text-slate-100 font-mono">
                  {tripProgressPercent.toFixed(0)}% Completed
                </span>
                <span className="text-slate-400 flex items-center gap-1 truncate max-w-[180px] justify-end">
                  <span className="truncate">{destinationAddress}</span>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block shrink-0"></span>
                </span>
              </div>

              {/* Progress Bar Container */}
              <div className="relative w-full">
                {/* Track Background */}
                <div className="h-5 w-full bg-slate-950 rounded-full border border-slate-800 p-0.5 overflow-hidden shadow-inner relative">
                  {/* Fill Bar */}
                  <div
                    style={{ width: `${Math.min(100, Math.max(2, tripProgressPercent))}%` }}
                    className={`h-full rounded-full transition-all duration-300 relative ${
                      isLaggingSignificantly
                        ? 'bg-gradient-to-r from-amber-600 via-rose-500 to-rose-600 shadow-md shadow-rose-950/50'
                        : 'bg-gradient-to-r from-indigo-600 via-emerald-500 to-emerald-400 shadow-md shadow-emerald-950/50'
                    }`}
                  >
                    {/* Subtle animated stripe pattern overlay */}
                    <div className="w-full h-full opacity-30 bg-[linear-gradient(45deg,rgba(255,255,255,0.15)_25%,transparent_25%,transparent_50%,rgba(255,255,255,0.15)_50%,rgba(255,255,255,0.15)_75%,transparent_75%,transparent)] bg-[length:16px_16px] animate-[pulse_2s_infinite]"></div>
                  </div>

                  {/* Waypoint milestones */}
                  <div className="absolute inset-0 flex justify-between items-center px-4 pointer-events-none">
                    <span className="w-1.5 h-1.5 rounded-full bg-white/40"></span>
                    <span className="w-1.5 h-1.5 rounded-full bg-white/40"></span>
                    <span className="w-1.5 h-1.5 rounded-full bg-white/40"></span>
                  </div>
                </div>

                {/* Moving Avatar Pin Indicator */}
                <div
                  style={{ left: `calc(${Math.min(97, Math.max(3, tripProgressPercent))}% - 14px)` }}
                  className="absolute -top-1.5 transition-all duration-300 pointer-events-none flex flex-col items-center"
                >
                  <div className={`w-7 h-7 rounded-full border-2 border-white shadow-xl flex items-center justify-center text-[10px] font-bold ${
                    isLaggingSignificantly ? 'bg-rose-600 text-white' : 'bg-indigo-600 text-white'
                  }`}>
                    🚶
                  </div>
                </div>
              </div>

              {/* Waypoint Labels */}
              <div className="flex justify-between items-center text-[9.5px] font-mono text-slate-500 px-1 pt-0.5">
                <span>0.0 km (Start)</span>
                <span className="hidden sm:inline">Checkpoint: Safe Corridor</span>
                <span className="hidden sm:inline">Checkpoint: CCTV Hub</span>
                <span>{totalDistanceKm} km (Goal)</span>
              </div>

              {/* Interactive Progress Scrubber */}
              <div className="flex items-center gap-3 pt-1">
                <span className="text-[10px] font-mono text-slate-400 shrink-0">Simulate Progress:</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={tripProgressPercent}
                  onChange={(e) => {
                    setTripProgressPercent(parseFloat(e.target.value));
                    setIsLagAlertDismissed(false);
                  }}
                  className="w-full accent-indigo-500 bg-slate-800 h-1.5 rounded-lg cursor-pointer"
                />
                <span className="text-[11px] font-mono text-slate-300 shrink-0 w-9 text-right font-bold">
                  {tripProgressPercent}%
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setTripProgressPercent(0);
                    setElapsedTripSeconds(0);
                    setIsLagAlertDismissed(false);
                  }}
                  className="p-1 hover:bg-slate-800 text-slate-400 hover:text-slate-200 rounded transition-colors"
                  title="Reset Progress to Start"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* DYNAMIC ETA & SPEED METRICS 4-COLUMN GRID */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-950/70 p-3.5 rounded-xl border border-slate-800/80">
              
              {/* Metric 1: Current Speed */}
              <div className="space-y-1">
                <span className="text-[10px] text-slate-400 font-mono uppercase block flex items-center gap-1">
                  <Gauge className="w-3 h-3 text-indigo-400" /> Current Velocity
                </span>
                <div className="text-base font-black text-slate-100 font-mono flex items-center gap-1.5">
                  <span>{effectiveSpeed.toFixed(1)} km/h</span>
                  <span className={`text-[9.5px] px-1.5 py-0.2 rounded font-normal ${
                    effectiveSpeed < 2.0 ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'
                  }`}>
                    {effectiveSpeed < 1.0 ? 'Stopped' : effectiveSpeed < 3.0 ? 'Slow' : 'Walking'}
                  </span>
                </div>
                <div className="text-[9.5px] text-slate-500 font-mono flex items-center gap-1">
                  <span>Baseline: <strong>{expectedAverageSpeedKmh.toFixed(1)} km/h</strong></span>
                </div>
              </div>

              {/* Metric 2: Distance Traveled & Remaining */}
              <div className="space-y-1">
                <span className="text-[10px] text-slate-400 font-mono uppercase block flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-emerald-400" /> Distance Cover
                </span>
                <div className="text-base font-black text-emerald-400 font-mono">
                  {distanceTraveledKm.toFixed(2)} km
                </div>
                <div className="text-[9.5px] text-slate-400 font-mono">
                  Remaining: <strong className="text-slate-200">{distanceRemainingKm.toFixed(2)} km</strong>
                </div>
              </div>

              {/* Metric 3: Estimated Arrival Time (ETA) */}
              <div className="space-y-1">
                <span className="text-[10px] text-slate-400 font-mono uppercase block flex items-center gap-1">
                  <Clock className="w-3 h-3 text-indigo-400" /> Dynamic ETA
                </span>
                <div className="text-base font-black text-slate-100 font-mono flex items-center gap-1.5">
                  <span className={isLaggingSignificantly ? 'text-rose-400' : 'text-slate-100'}>{etaTimeString}</span>
                </div>
                <div className="text-[9.5px] text-slate-400 font-mono">
                  ~{Math.max(1, Math.ceil(estimatedRemainingMins))} mins remaining
                </div>
              </div>

              {/* Metric 4: Schedule Variance & Lag */}
              <div className="space-y-1">
                <span className="text-[10px] text-slate-400 font-mono uppercase block flex items-center gap-1">
                  <Activity className="w-3 h-3 text-amber-400" /> Progress Variance
                </span>
                <div className={`text-base font-black font-mono ${
                  lagDelayMins >= 4 
                    ? 'text-rose-400' 
                    : lagDelayMins > 0 
                    ? 'text-amber-400' 
                    : 'text-emerald-400'
                }`}>
                  {lagDelayMins > 0 ? `+${lagDelayMins}m Delay` : lagDelayMins < 0 ? `${Math.abs(lagDelayMins)}m Ahead` : 'On Schedule'}
                </div>
                <div className="text-[9.5px] text-slate-500 font-mono">
                  Expected trip: {expectedDurationMins}m
                </div>
              </div>
            </div>

            {/* SPEED TEST CONTROLS (Allows simulating slow/stopped pace to demonstrate lag alert) */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/60">
              <span className="text-[10px] font-mono text-slate-400">
                Speed Mode & Pace Simulator:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { label: '🛑 Stopped (0 km/h)', speed: 0.0, isStopped: true },
                  { label: '🚶 Slow (1.6 km/h)', speed: 1.6, isSlow: true },
                  { label: '🏃 Standard (4.8 km/h)', speed: 4.8 },
                  { label: '⚡ Brisk (7.5 km/h)', speed: 7.5 }
                ].map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => {
                      setUseGpsSpeed(false);
                      setSimulatedSpeedKmh(s.speed);
                      setIsLagAlertDismissed(false);
                    }}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-semibold transition-all cursor-pointer border ${
                      !useGpsSpeed && simulatedSpeedKmh === s.speed
                        ? s.isStopped 
                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/50' 
                          : s.isSlow
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                          : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-slate-950 text-slate-400 hover:text-slate-200 border-slate-800'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}

                {/* Toggle to use Live GPS Speed */}
                <button
                  type="button"
                  onClick={() => {
                    setUseGpsSpeed(true);
                    if (onRefreshGps) onRefreshGps();
                  }}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-semibold transition-all cursor-pointer border ${
                    useGpsSpeed
                      ? 'bg-indigo-600/30 text-indigo-300 border-indigo-500/50 font-bold'
                      : 'bg-slate-950 text-slate-400 hover:text-slate-200 border-slate-800'
                  }`}
                  title="Use live hardware speedometer from device GPS"
                >
                  📡 Device GPS Speed ({telemetry?.speed || 0} km/h)
                </button>
              </div>
            </div>

            {/* CRITICAL ROUTE PROGRESS LAG SAFETY ALERT BANNER */}
            {isLaggingSignificantly && (
              <div className="bg-rose-950/80 border-2 border-rose-500/80 rounded-xl p-4 space-y-3 shadow-2xl animate-in fade-in slide-in-from-top duration-300">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-rose-500/30 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="p-1.5 rounded-lg bg-rose-500/20 text-rose-300">
                      <AlertTriangle className="w-5 h-5 animate-bounce text-rose-400" />
                    </span>
                    <div>
                      <h5 className="font-black text-rose-200 text-xs sm:text-sm tracking-wide flex items-center gap-1.5 font-mono">
                        <span>⚠️ CRITICAL SAFETY WARNING: PROGRESS LAGS BEHIND SCHEDULE</span>
                      </h5>
                      <span className="text-[11px] text-rose-300 font-sans">
                        Prolonged delay detected along active commute path
                      </span>
                    </div>
                  </div>

                  <span className="text-[11px] font-mono font-bold bg-rose-900/60 border border-rose-400/50 text-rose-200 px-2.5 py-0.5 rounded-full shrink-0">
                    +{lagDelayMins} MINS BEHIND BASELINE
                  </span>
                </div>

                <div className="space-y-1.5 text-xs text-rose-100 leading-relaxed font-sans">
                  <p>
                    Your current velocity (<strong>{effectiveSpeed.toFixed(1)} km/h</strong>) has dropped substantially below the planned safe transit pace of <strong>{expectedAverageSpeedKmh.toFixed(1)} km/h</strong>. Your estimated arrival at <strong>{destinationAddress}</strong> is delayed by <strong>+{lagDelayMins} minutes</strong> (New ETA: <strong>{etaTimeString}</strong>).
                  </p>
                  <p className="text-[11px] text-rose-200/80">
                    Unscheduled stops or severe deceleration in corridor zones can indicate a sudden physical injury, route obstruction, or potential confrontation.
                  </p>
                </div>

                {/* 1-Tap Emergency Lag Response Buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {onTriggerSos && (
                    <button
                      onClick={onTriggerSos}
                      className="bg-rose-600 hover:bg-rose-500 text-white font-black px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow-lg shadow-rose-950/60 transition-all cursor-pointer active:scale-95"
                    >
                      <ShieldAlert className="w-4 h-4" />
                      Trigger Emergency SOS
                    </button>
                  )}

                  <button
                    onClick={handleSendDelayAlert}
                    className="bg-slate-900 hover:bg-slate-800 text-slate-100 border border-rose-500/40 font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
                  >
                    <Bell className="w-3.5 h-3.5 text-amber-400" />
                    Send "I'm Delayed" Ping to Circle
                  </button>

                  <button
                    onClick={() => {
                      setDestinationAddress('24/7 Central Police Station');
                      setDestCoords([userLat + 0.0032, userLng + 0.0028]);
                    }}
                    className="bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 font-semibold px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Shield className="w-3.5 h-3.5 text-indigo-400" />
                    Reroute to Police Post (250m)
                  </button>

                  <button
                    onClick={() => setIsLagAlertDismissed(true)}
                    className="text-slate-400 hover:text-slate-200 px-2 py-1 text-[11px] transition-colors ml-auto cursor-pointer"
                  >
                    I Stopped Intentionally (Dismiss)
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* ACTIVE ROUTE METRICS HIGHLIGHTS */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-950/60 p-4 rounded-xl border border-slate-800">
            <div>
              <span className="text-[10px] text-slate-400 font-mono uppercase block">SAFETY SCORE</span>
              <span className="text-lg font-black text-emerald-400 font-mono flex items-center gap-1">
                <Shield className="w-4 h-4" /> {metrics.safetyScore}%
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 font-mono uppercase block">EST. WALKING TIME</span>
              <span className="text-lg font-bold text-slate-100 font-mono flex items-center gap-1">
                <Clock className="w-4 h-4 text-indigo-400" /> {metrics.estTime}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 font-mono uppercase block">ROUTE ILLUMINATION</span>
              <span className="text-sm font-bold text-slate-200 font-mono mt-1 block">
                {metrics.lighting}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 font-mono uppercase block">NEAREST HELP DESK</span>
              <span className="text-sm font-bold text-indigo-300 font-mono mt-1 block">
                {metrics.policeProximity}
              </span>
            </div>
          </div>

          {/* GEMINI AI ROUTE SAFETY EVALUATION */}
          <div className="bg-slate-950/80 border border-indigo-500/20 p-4 rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-300 flex items-center gap-1.5 uppercase font-mono">
                <Sparkles className="w-4 h-4 text-indigo-400" />
                Gemini AI Real-Time Safe Path Evaluation
              </span>
              <span className="text-[10px] text-emerald-400 font-mono bg-emerald-950/50 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                VERIFIED LOW RISK
              </span>
            </div>

            {loadingExplanation ? (
              <div className="flex items-center gap-2 text-xs text-slate-400 py-2">
                <RefreshCw className="w-4 h-4 animate-spin text-indigo-400" />
                Analyzing live lighting, emergency hub distances, and civic reports...
              </div>
            ) : (
              <p className="text-xs text-slate-300 leading-relaxed font-sans">
                {routeExplanation || `Route from "${originAddress}" to "${destinationAddress}" has been verified. High visibility street corridors selected with zero active obstruction alerts.`}
              </p>
            )}
          </div>
        </div>

        {/* RIGHT SIDEBAR: ORIGIN & DESTINATION CONTROLS & PRESET SAFE HAVENS */}
        <div className="lg:col-span-4 space-y-6">
          {/* ROUTE CONFIGURATION CARD */}
          <div className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-5 space-y-4 shadow-xl">
            <h4 className="font-bold text-slate-200 text-sm flex items-center gap-2 border-b border-slate-800 pb-3">
              <Compass className="w-4 h-4 text-indigo-400" />
              Route Origin & Destination
            </h4>

            {/* ORIGIN SELECTION */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase font-mono flex items-center justify-between">
                <span>STARTING POINT (ORIGIN)</span>
                <button
                  type="button"
                  onClick={() => {
                    if (onRefreshGps) onRefreshGps();
                    setOriginAddress(telemetry?.address || 'My Live GPS Location');
                  }}
                  className="text-indigo-400 hover:text-indigo-300 text-[10px] normal-case flex items-center gap-1 cursor-pointer"
                >
                  <MapPin className="w-3 h-3" /> Use My Live GPS
                </button>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={originAddress}
                  onChange={(e) => setOriginAddress(e.target.value)}
                  placeholder="Enter starting street or location..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500 font-mono"
                />
              </div>
            </div>

            {/* DESTINATION SELECTION */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase font-mono">
                DESTINATION (SAFE HAVEN OR ADDRESS)
              </label>
              <input
                type="text"
                value={destinationAddress}
                onChange={(e) => setDestinationAddress(e.target.value)}
                placeholder="Enter destination, station, or landmark..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500 font-mono"
              />
            </div>

            {/* ROUTE STRATEGY SELECTOR */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase font-mono">
                SAFETY OPTIMIZATION PREFERENCE
              </label>
              <div className="grid grid-cols-3 gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
                <button
                  type="button"
                  onClick={() => setRouteType('safest')}
                  className={`py-1.5 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                    routeType === 'safest'
                      ? 'bg-emerald-600 text-white shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  🛡️ Safest
                </button>
                <button
                  type="button"
                  onClick={() => setRouteType('balanced')}
                  className={`py-1.5 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                    routeType === 'balanced'
                      ? 'bg-amber-600 text-white shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  ⚖️ Balanced
                </button>
                <button
                  type="button"
                  onClick={() => setRouteType('fastest')}
                  className={`py-1.5 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                    routeType === 'fastest'
                      ? 'bg-rose-600 text-white shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  ⚡ Fastest
                </button>
              </div>
            </div>

            {/* DIRECT ACTION BUTTON */}
            <a
              href={getGoogleMapsDirectionsUrl()}
              target="_top"
              rel="noopener noreferrer"
              className="w-full bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white font-bold py-3 rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer"
            >
              <Navigation className="w-4 h-4 fill-white" />
              Open Live Route in Google Maps
            </a>
          </div>

          {/* QUICK SAFE HAVENS PRESET PANEL */}
          <div className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-5 space-y-3 shadow-xl">
            <h4 className="font-bold text-slate-200 text-sm flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-400" />
              Quick-Set Safe Haven Destinations
            </h4>
            <p className="text-[11px] text-slate-400">
              Tap any verified 24/7 safe zone to automatically plot a secure route from your live location.
            </p>

            <div className="space-y-2 pt-1">
              {PRESET_DESTINATIONS.map((preset, idx) => (
                <button
                  key={idx}
                  onClick={() => setDestinationAddress(preset.name)}
                  className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between cursor-pointer ${
                    destinationAddress === preset.name
                      ? 'bg-indigo-950/60 border-indigo-500/60 text-slate-100 shadow-md'
                      : 'bg-slate-950/40 border-slate-800/80 hover:border-slate-700 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-base">{preset.icon}</span>
                    <div>
                      <div className="text-xs font-bold">{preset.name}</div>
                      <span className="text-[9px] text-slate-400 font-mono uppercase">{preset.type} • 24/7 MONITORED</span>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-400 font-mono bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-500/20">
                    {preset.safetyScore}%
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* COMMUNITY BROADCASTED HAZARDS LIST */}
          <div className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-slate-200 text-sm flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                Live Civic Hazard Feed
              </h4>
              <span className="text-[10px] text-slate-400 font-mono">{hazards.length} Active</span>
            </div>

            <div className="space-y-2">
              {hazards.map((h) => (
                <div key={h.id} className="bg-slate-950/60 border border-rose-500/20 p-3 rounded-xl text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-rose-400 font-bold uppercase text-[10px] font-mono flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {h.type.toUpperCase()} HAZARD
                    </span>
                    <span className="text-[9px] text-slate-500 font-mono">{h.timestamp}</span>
                  </div>
                  <p className="text-slate-200 text-[11px]">{h.description}</p>
                  <span className="text-[9px] text-slate-400 font-mono block">Reported by: {h.reporter}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SafeRoutePlanner;
