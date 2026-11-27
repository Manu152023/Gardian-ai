import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { GeofenceZone, GeofenceAlertEvent, RouteModificationProposal, DeviceTelemetry, EmergencyContact } from '../types';
import { 
  calculateDistanceMeters, 
  isInsideGeofence, 
  isHourInUnusualWindow, 
  formatHour, 
  getDefaultGeofenceZones, 
  createRouteModificationProposal 
} from '../utils/geofenceUtils';

interface UseGeofenceSafetyOptions {
  telemetry: DeviceTelemetry;
  contacts?: EmergencyContact[];
  onTriggerEscort?: () => void;
  onNavigateRoute?: (destinationName: string, lat: number, lng: number) => void;
}

export function useGeofenceSafety({
  telemetry,
  contacts,
  onTriggerEscort,
  onNavigateRoute
}: UseGeofenceSafetyOptions) {
  // Persistent Zones List
  const [zones, setZones] = useState<GeofenceZone[]>(() => {
    const saved = localStorage.getItem('guardian_geofence_zones');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {}
    }
    return getDefaultGeofenceZones(telemetry.lat, telemetry.lng, telemetry.address);
  });

  // Persistent Alert History
  const [alertHistory, setAlertHistory] = useState<GeofenceAlertEvent[]>(() => {
    const saved = localStorage.getItem('guardian_geofence_history');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [
      {
        id: 'initial-alert-1',
        zoneId: 'zone-home',
        zoneName: 'Home Sanctuary',
        zoneType: 'SAFE',
        eventType: 'EXIT_SAFE_ZONE_UNUSUAL_HOURS',
        timestamp: Date.now() - 1000 * 60 * 60 * 18,
        formattedTime: 'Yesterday, 11:42 PM',
        lat: telemetry.lat + 0.0028,
        lng: telemetry.lng + 0.0031,
        address: 'West Commercial Boulevard & 4th Cross',
        isUnusualHours: true,
        routeSuggested: true,
        actionTaken: 'Accepted Lit Arterial Route & Alerted Trusted Contacts'
      }
    ];
  });

  // Active Alert & Route Modification Modal
  const [activeAlert, setActiveAlert] = useState<GeofenceAlertEvent | null>(null);
  const [activeRouteProposal, setActiveRouteProposal] = useState<RouteModificationProposal | null>(null);

  // Time & Position Simulation Controls
  const [simulatedHour, setSimulatedHour] = useState<number | null>(null); // e.g. 23 for 11 PM
  const [simulatedOffset, setSimulatedOffset] = useState<{ lat: number; lng: number } | null>(null);

  // Effective coordinates and time
  const effectiveLat = simulatedOffset ? telemetry.lat + simulatedOffset.lat : telemetry.lat;
  const effectiveLng = simulatedOffset ? telemetry.lng + simulatedOffset.lng : telemetry.lng;
  const currentHour = simulatedHour !== null ? simulatedHour : new Date().getHours();

  // Track previous zone state: zoneId -> boolean (was inside)
  const prevInsideMapRef = useRef<{ [zoneId: string]: boolean }>({});
  const initialMountRef = useRef<boolean>(true);

  // Persist zones when updated
  useEffect(() => {
    localStorage.setItem('guardian_geofence_zones', JSON.stringify(zones));
  }, [zones]);

  // Persist alert history
  useEffect(() => {
    localStorage.setItem('guardian_geofence_history', JSON.stringify(alertHistory));
  }, [alertHistory]);

  // Real-time evaluation of all zones
  const zoneStatusList = useMemo(() => {
    return zones.map(zone => {
      const { isInside, distanceMeters } = isInsideGeofence(effectiveLat, effectiveLng, zone);
      const isUnusual = zone.unusualHours.enabled && isHourInUnusualWindow(
        currentHour, 
        zone.unusualHours.startHour, 
        zone.unusualHours.endHour
      );

      return {
        zone,
        isInside,
        distanceMeters,
        isUnusualHoursNow: isUnusual
      };
    });
  }, [zones, effectiveLat, effectiveLng, currentHour]);

  // Audio warning sound helper
  const playGeofenceAlertSound = useCallback(() => {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.15); // A5
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.45);
    } catch (e) {}
  }, []);

  // Monitor state transitions (Inside -> Outside of Safe Zone during unusual hours, or Outside -> Inside Caution Zone)
  useEffect(() => {
    if (initialMountRef.current) {
      // Initialize baseline on first mount without triggering false alerts
      const initialMap: { [zoneId: string]: boolean } = {};
      zoneStatusList.forEach(item => {
        initialMap[item.zone.id] = item.isInside;
      });
      prevInsideMapRef.current = initialMap;
      initialMountRef.current = false;
      return;
    }

    zoneStatusList.forEach(item => {
      const { zone, isInside, isUnusualHoursNow } = item;
      const wasInside = prevInsideMapRef.current[zone.id];

      // Only check active zones
      if (!zone.isActive) {
        prevInsideMapRef.current[zone.id] = isInside;
        return;
      }

      // 1. SAFE ZONE DEPARTURE AT UNUSUAL HOURS
      if (zone.type === 'SAFE' && wasInside === true && isInside === false) {
        if (isUnusualHoursNow) {
          const now = Date.now();
          const alertEvent: GeofenceAlertEvent = {
            id: `alert_${now}`,
            zoneId: zone.id,
            zoneName: zone.name,
            zoneType: 'SAFE',
            eventType: 'EXIT_SAFE_ZONE_UNUSUAL_HOURS',
            timestamp: now,
            formattedTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            lat: effectiveLat,
            lng: effectiveLng,
            address: telemetry.address || 'Outside Safe Boundary',
            isUnusualHours: true,
            routeSuggested: true
          };

          const proposal = createRouteModificationProposal(
            zone,
            { lat: effectiveLat, lng: effectiveLng, address: telemetry.address || 'Departure Location' },
            `Departed ${zone.name} during late-night scheduled unusual hours (${formatHour(zone.unusualHours.startHour)} - ${formatHour(zone.unusualHours.endHour)})`
          );

          setActiveAlert(alertEvent);
          setActiveRouteProposal(proposal);
          setAlertHistory(prev => [alertEvent, ...prev.slice(0, 30)]);
          playGeofenceAlertSound();
        }
      }

      // 2. CAUTION ZONE ENTRY
      if (zone.type === 'CAUTION' && wasInside === false && isInside === true) {
        const now = Date.now();
        const alertEvent: GeofenceAlertEvent = {
          id: `alert_${now}`,
          zoneId: zone.id,
          zoneName: zone.name,
          zoneType: 'CAUTION',
          eventType: 'ENTER_CAUTION_ZONE',
          timestamp: now,
          formattedTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          lat: effectiveLat,
          lng: effectiveLng,
          address: zone.address,
          isUnusualHours: isUnusualHoursNow,
          routeSuggested: true
        };

        const proposal = createRouteModificationProposal(
          zone,
          { lat: effectiveLat, lng: effectiveLng, address: zone.address },
          `Entered Caution Zone: ${zone.name} (${zone.notes || 'High risk corridor'})`
        );

        setActiveAlert(alertEvent);
        setActiveRouteProposal(proposal);
        setAlertHistory(prev => [alertEvent, ...prev.slice(0, 30)]);
        playGeofenceAlertSound();
      }

      // Update ref
      prevInsideMapRef.current[zone.id] = isInside;
    });
  }, [zoneStatusList, effectiveLat, effectiveLng, telemetry.address, playGeofenceAlertSound]);

  // Zone CRUD operations
  const addZone = (newZoneData: Omit<GeofenceZone, 'id' | 'createdAt'>) => {
    const newZone: GeofenceZone = {
      ...newZoneData,
      id: `zone_${Date.now()}`,
      createdAt: Date.now()
    };
    setZones(prev => [newZone, ...prev]);
  };

  const updateZone = (id: string, updates: Partial<GeofenceZone>) => {
    setZones(prev => prev.map(z => z.id === id ? { ...z, ...updates } : z));
  };

  const deleteZone = (id: string) => {
    setZones(prev => prev.filter(z => z.id !== id));
  };

  const toggleZoneActive = (id: string) => {
    setZones(prev => prev.map(z => z.id === id ? { ...z, isActive: !z.isActive } : z));
  };

  const dismissAlert = () => {
    setActiveAlert(null);
    setActiveRouteProposal(null);
  };

  // Simulation triggers for testing unusual hours and zone transitions
  const triggerSimulatedUnusualHoursDeparture = () => {
    // 1. Find home or first safe zone
    const homeZone = zones.find(z => z.type === 'SAFE') || zones[0];
    if (!homeZone) return;

    // Simulate 11:30 PM (23:00)
    setSimulatedHour(23);

    // Offset position to be 300m away (outside radius)
    setSimulatedOffset({ lat: 0.0035, lng: 0.0035 });

    const now = Date.now();
    const alertEvent: GeofenceAlertEvent = {
      id: `sim_alert_${now}`,
      zoneId: homeZone.id,
      zoneName: homeZone.name,
      zoneType: 'SAFE',
      eventType: 'EXIT_SAFE_ZONE_UNUSUAL_HOURS',
      timestamp: now,
      formattedTime: '11:30 PM (Simulated)',
      lat: telemetry.lat + 0.0035,
      lng: telemetry.lng + 0.0035,
      address: 'Industrial Arterial Bypass (Outside Sanctuary)',
      isUnusualHours: true,
      routeSuggested: true
    };

    const proposal = createRouteModificationProposal(
      homeZone,
      { lat: telemetry.lat + 0.0035, lng: telemetry.lng + 0.0035, address: 'Industrial Arterial Bypass' },
      `Device departed ${homeZone.name} at 11:30 PM during unusual hours (10:00 PM – 5:00 AM)`
    );

    setActiveAlert(alertEvent);
    setActiveRouteProposal(proposal);
    setAlertHistory(prev => [alertEvent, ...prev.slice(0, 30)]);
    playGeofenceAlertSound();
  };

  const triggerSimulatedCautionZoneEntry = () => {
    const cautionZone = zones.find(z => z.type === 'CAUTION') || zones[0];
    if (!cautionZone) return;

    // Simulate moving inside caution zone center
    setSimulatedOffset({ 
      lat: cautionZone.lat - telemetry.lat, 
      lng: cautionZone.lng - telemetry.lng 
    });

    const now = Date.now();
    const alertEvent: GeofenceAlertEvent = {
      id: `sim_caution_${now}`,
      zoneId: cautionZone.id,
      zoneName: cautionZone.name,
      zoneType: 'CAUTION',
      eventType: 'ENTER_CAUTION_ZONE',
      timestamp: now,
      formattedTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      lat: cautionZone.lat,
      lng: cautionZone.lng,
      address: cautionZone.address,
      isUnusualHours: true,
      routeSuggested: true
    };

    const proposal = createRouteModificationProposal(
      cautionZone,
      { lat: cautionZone.lat, lng: cautionZone.lng, address: cautionZone.address },
      `Device stepped into ${cautionZone.name} (${cautionZone.category.replace('_', ' ')})`
    );

    setActiveAlert(alertEvent);
    setActiveRouteProposal(proposal);
    setAlertHistory(prev => [alertEvent, ...prev.slice(0, 30)]);
    playGeofenceAlertSound();
  };

  const resetSimulation = () => {
    setSimulatedHour(null);
    setSimulatedOffset(null);
  };

  return {
    zones,
    zoneStatusList,
    alertHistory,
    activeAlert,
    activeRouteProposal,
    effectiveLat,
    effectiveLng,
    currentHour,
    simulatedHour,
    isSimulating: simulatedHour !== null || simulatedOffset !== null,
    addZone,
    updateZone,
    deleteZone,
    toggleZoneActive,
    dismissAlert,
    setSimulatedHour,
    triggerSimulatedUnusualHoursDeparture,
    triggerSimulatedCautionZoneEntry,
    resetSimulation
  };
}
