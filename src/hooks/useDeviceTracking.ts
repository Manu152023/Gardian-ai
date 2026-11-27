import { useState, useEffect, useCallback, useRef } from 'react';
import { DeviceTelemetry } from '../types';

function getDeviceId(): string {
  if (typeof window === 'undefined') return 'server-dev';
  let id = localStorage.getItem('guardian_device_id');
  if (!id) {
    id = 'dev_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now().toString(36);
    localStorage.setItem('guardian_device_id', id);
  }
  return id;
}

function getDeviceName(): string {
  if (typeof navigator === 'undefined') return 'Mobile Phone';
  const ua = navigator.userAgent;
  if (/iPhone/i.test(ua)) return 'Apple iPhone';
  if (/iPad/i.test(ua)) return 'Apple iPad';
  if (/Android/i.test(ua)) return 'Android Phone';
  if (/Mac/i.test(ua)) return 'Mac Workstation';
  if (/Win/i.test(ua)) return 'Windows PC';
  return 'Mobile Device';
}

function getSavedBattery(): number {
  if (typeof window === 'undefined') return 88;
  const saved = localStorage.getItem('guardian_user_battery');
  return saved ? parseInt(saved, 10) : 88;
}

function getInitialCoordinates(): { lat: number; lng: number; hasSaved: boolean; address: string } {
  if (typeof window === 'undefined') {
    return { lat: 13.0827, lng: 80.2707, hasSaved: false, address: 'Detecting Location...' };
  }
  const savedLat = localStorage.getItem('guardian_last_real_lat');
  const savedLng = localStorage.getItem('guardian_last_real_lng');
  const savedAddr = localStorage.getItem('guardian_last_real_addr');
  if (savedLat && savedLng) {
    const lat = parseFloat(savedLat);
    const lng = parseFloat(savedLng);
    if (!isNaN(lat) && !isNaN(lng)) {
      return {
        lat,
        lng,
        hasSaved: true,
        address: savedAddr || `Last Phone GPS: ${lat.toFixed(4)}°, ${lng.toFixed(4)}°`
      };
    }
  }
  return { lat: 13.0827, lng: 80.2707, hasSaved: false, address: 'Detecting Live Phone GPS Location...' };
}

export function useDeviceTracking() {
  const deviceId = useRef<string>(getDeviceId()).current;
  const deviceName = useRef<string>(getDeviceName()).current;
  const initialCoord = useRef(getInitialCoordinates()).current;

  const [telemetry, setTelemetry] = useState<DeviceTelemetry>({
    deviceId,
    deviceName,
    isRealGps: initialCoord.hasSaved,
    batteryLevel: getSavedBattery(),
    isCharging: false,
    chargingTime: null,
    dischargingTime: null,
    batterySupported: false,

    lat: initialCoord.lat,
    lng: initialCoord.lng,
    accuracy: initialCoord.hasSaved ? 12 : 50,
    speed: 0,
    altitude: 15,
    heading: 0,
    address: initialCoord.address,
    locationSupported: typeof navigator !== 'undefined' && 'geolocation' in navigator,
    gpsActive: initialCoord.hasSaved,

    online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    connectionType: '4G / Wi-Fi',
    platform: typeof navigator !== 'undefined' ? navigator.platform || 'Mobile Device' : 'Mobile Device',
    screenSize: typeof window !== 'undefined' ? `${window.innerWidth} x ${window.innerHeight}` : '390 x 844',
    hardwareConcurrency: typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency || 8) : 8,
  });

  const [geoError, setGeoError] = useState<string | null>(null);
  const [isIosDevice, setIsIosDevice] = useState<boolean>(false);
  const hasLocalRealGpsRef = useRef<boolean>(initialCoord.hasSaved);
  const lastPublishedTimeRef = useRef<number>(0);
  const watchIdRef = useRef<number | null>(null);

  // Throttling for reverse geocoding
  const lastGeocodedCoords = useRef<{ lat: number; lng: number; time: number }>({
    lat: initialCoord.lat,
    lng: initialCoord.lng,
    time: 0
  });

  // Sync state to server for cross-device visibility
  const syncToBackend = useCallback(async (dataToSync: Partial<DeviceTelemetry>) => {
    try {
      lastPublishedTimeRef.current = Date.now();
      const payload = {
        deviceId,
        deviceName,
        ...dataToSync,
        timestamp: Date.now()
      };
      await fetch('/api/telemetry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch (e) {
      console.warn("Failed to publish real-time telemetry to backend", e);
    }
  }, [deviceId, deviceName]);

  // Reverse Geocode helper to convert coordinates into street address
  const fetchAddress = useCallback(async (lat: number, lng: number) => {
    const now = Date.now();
    const prev = lastGeocodedCoords.current;
    const distDelta = Math.hypot(lat - prev.lat, lng - prev.lng);

    // Only query if moved at least ~30m (approx 0.0003 deg) or 8 seconds elapsed
    if (now - prev.time < 8000 && distDelta < 0.0003) {
      return;
    }

    lastGeocodedCoords.current = { lat, lng, time: now };

    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`, {
        headers: { 'User-Agent': 'GuardianSafetyApp/2.0 (LiveGPS)' }
      });
      if (res.ok) {
        const data = await res.json();
        const road = data.address?.road || data.address?.pedestrian || data.address?.suburb || 'Current Street';
        const city = data.address?.city || data.address?.town || data.address?.village || data.address?.county || '';
        const neighborhood = data.address?.suburb || data.address?.neighbourhood || data.address?.quarter || '';
        const display = data.display_name || `${road}, ${city}`;

        localStorage.setItem('guardian_last_real_addr', display);

        setTelemetry(prev => {
          const updated = {
            ...prev,
            address: display,
            neighborhood: neighborhood || prev.neighborhood,
            city: city || prev.city
          };
          syncToBackend(updated);
          return updated;
        });
      }
    } catch (e) {
      const fallbackDisplay = `GPS: ${lat.toFixed(5)}°, ${lng.toFixed(5)}°`;
      setTelemetry(prev => {
        const updated = { ...prev, address: fallbackDisplay };
        syncToBackend(updated);
        return updated;
      });
    }
  }, [syncToBackend]);

  // Request & Watch High Precision GPS Location continuously from Phone
  const requestGpsLocation = useCallback((forcePrompt = false) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGeoError('Geolocation is not supported on this device/browser.');
      return null;
    }

    setGeoError(null);

    const handleSuccess = (pos: GeolocationPosition) => {
      const { latitude, longitude, accuracy, speed, altitude, heading } = pos.coords;
      const speedKmH = speed !== null && speed !== undefined ? Math.round(speed * 3.6) : 0;
      
      hasLocalRealGpsRef.current = true;
      localStorage.setItem('guardian_last_real_lat', latitude.toString());
      localStorage.setItem('guardian_last_real_lng', longitude.toString());

      setTelemetry(prev => {
        const updated: DeviceTelemetry = {
          ...prev,
          lat: latitude,
          lng: longitude,
          accuracy: accuracy ? Math.round(accuracy) : 10,
          speed: speedKmH,
          altitude: altitude ? Math.round(altitude) : prev.altitude,
          heading: heading !== null && heading !== undefined ? Math.round(heading) : prev.heading,
          gpsActive: true,
          isRealGps: true,
          lastUpdatedTimestamp: Date.now()
        };
        syncToBackend(updated);
        return updated;
      });

      setGeoError(null);
      fetchAddress(latitude, longitude);
    };

    const handleError = (err: GeolocationPositionError) => {
      console.warn('Geolocation event:', err.message);
      
      let msg = 'Location access is required for real-time surroundings.';
      if (err.code === err.PERMISSION_DENIED) {
        msg = 'Location permission is denied. On iPhone Safari: tap "aA" in URL bar → Website Settings → Location → Allow. On Android Chrome: tap the lock/tune icon beside URL → Permissions → Location → Allow.';
      } else if (err.code === err.POSITION_UNAVAILABLE) {
        msg = 'Searching for satellite / cell GPS lock... Retrying with network triangulation.';
      } else if (err.code === err.TIMEOUT) {
        msg = 'GPS acquisition timed out. Retrying high-precision positioning...';
      }

      setGeoError(msg);

      // Attempt low-accuracy network fallback if high accuracy times out
      try {
        navigator.geolocation.getCurrentPosition(
          handleSuccess,
          () => {},
          { enableHighAccuracy: false, timeout: 8000, maximumAge: 10000 }
        );
      } catch (e) {}
    };

    // Clean up any existing watcher before registering a new one
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }

    try {
      // 1. Immediate position lock attempt
      navigator.geolocation.getCurrentPosition(handleSuccess, handleError, {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0 // Do not accept cached location
      });

      // 2. Real-time continuous position watch
      const watchId = navigator.geolocation.watchPosition(handleSuccess, handleError, {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0 // Live real-time updates as person moves
      });

      watchIdRef.current = watchId;
      return watchId;
    } catch (e) {
      console.warn("Geolocation call exception:", e);
      setGeoError('Tap "Enable Real-Time GPS" to grant phone location permissions.');
      return null;
    }
  }, [fetchAddress, syncToBackend]);

  // Initial Server-side IP Geolocation fallback (only used if device GPS has never been granted)
  const fetchIpLocation = useCallback(async () => {
    if (hasLocalRealGpsRef.current) return;
    try {
      const res = await fetch('/api/ip-location');
      if (res.ok) {
        const data = await res.json();
        if (data.status === 'ok' && data.location) {
          const loc = data.location;
          setTelemetry(prev => {
            if (hasLocalRealGpsRef.current) return prev; // Do not overwrite real GPS
            const updated = {
              ...prev,
              lat: loc.lat,
              lng: loc.lng,
              accuracy: 500,
              address: loc.address,
              gpsActive: true,
              isRealGps: false // Flag as network fallback
            };
            syncToBackend(updated);
            return updated;
          });
        }
      }
    } catch (e) {
      console.warn("IP Geolocation fetch error:", e);
    }
  }, [syncToBackend]);

  // Detect iOS & Device Compass Heading + Mount GPS Watch
  useEffect(() => {
    if (typeof navigator !== 'undefined') {
      const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      setIsIosDevice(isIos);
    }

    fetchIpLocation();

    // Immediately start continuous high-precision GPS tracking
    requestGpsLocation();

    // Auto-retry requesting on first touch or user interaction
    const handleFirstUserInteraction = () => {
      if (!hasLocalRealGpsRef.current) {
        requestGpsLocation();
      }
      window.removeEventListener('touchstart', handleFirstUserInteraction);
      window.removeEventListener('click', handleFirstUserInteraction);
    };

    window.addEventListener('touchstart', handleFirstUserInteraction, { once: true });
    window.addEventListener('click', handleFirstUserInteraction, { once: true });

    // Live Compass / Orientation tracking on phone
    const handleOrientation = (e: DeviceOrientationEvent) => {
      let heading: number | null = null;
      if ((e as any).webkitCompassHeading !== undefined) {
        // iOS Safari gives absolute compass heading directly
        heading = (e as any).webkitCompassHeading;
      } else if (e.alpha !== null) {
        // Android / standard gives alpha degrees from North
        heading = (360 - e.alpha) % 360;
      }

      if (heading !== null && !isNaN(heading)) {
        setTelemetry(prev => ({
          ...prev,
          heading: Math.round(heading!)
        }));
      }
    };

    if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
      window.addEventListener('deviceorientation', handleOrientation, true);
    }

    // Shared telemetry sync: only sync remote battery or non-GPS attributes if phone has real GPS
    const fetchSharedTelemetry = async () => {
      // If phone has active real GPS, DO NOT overwrite its own location with server!
      if (hasLocalRealGpsRef.current) return;

      try {
        const res = await fetch('/api/telemetry');
        if (res.ok) {
          const data = await res.json();
          if (data.status === 'ok' && data.telemetry) {
            const serverTel = data.telemetry;
            // Only adopt server telemetry if this device doesn't have real GPS yet
            if (!hasLocalRealGpsRef.current && serverTel.isRealGps) {
              setTelemetry(prev => ({
                ...prev,
                lat: typeof serverTel.lat === 'number' ? serverTel.lat : prev.lat,
                lng: typeof serverTel.lng === 'number' ? serverTel.lng : prev.lng,
                accuracy: typeof serverTel.accuracy === 'number' ? serverTel.accuracy : prev.accuracy,
                speed: typeof serverTel.speed === 'number' ? serverTel.speed : prev.speed,
                address: serverTel.address || prev.address,
                gpsActive: true,
                isRealGps: true,
                lastUpdatedTimestamp: serverTel.timestamp || prev.lastUpdatedTimestamp
              }));
            }
          }
        }
      } catch (e) {
        console.warn("Failed to fetch shared telemetry", e);
      }
    };

    const interval = setInterval(fetchSharedTelemetry, 3000);

    return () => {
      clearInterval(interval);
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      window.removeEventListener('touchstart', handleFirstUserInteraction);
      window.removeEventListener('click', handleFirstUserInteraction);
      if (typeof window !== 'undefined') {
        window.removeEventListener('deviceorientation', handleOrientation, true);
      }
    };
  }, [fetchIpLocation, requestGpsLocation]);

  // REAL BATTERY API (Android Chrome / Edge / Desktop)
  useEffect(() => {
    let batteryInstance: any = null;

    const updateBatteryInfo = (battery: any) => {
      const levelPercent = Math.round(battery.level * 100);
      const isCharging = battery.charging;

      localStorage.setItem('guardian_user_battery', levelPercent.toString());

      setTelemetry(prev => {
        const updated = {
          ...prev,
          batteryLevel: levelPercent,
          isCharging,
          chargingTime: battery.chargingTime,
          dischargingTime: battery.dischargingTime,
          batterySupported: true,
        };
        syncToBackend(updated);
        return updated;
      });
    };

    if (typeof navigator !== 'undefined' && 'getBattery' in navigator) {
      (navigator as any).getBattery().then((battery: any) => {
        batteryInstance = battery;
        updateBatteryInfo(battery);

        battery.addEventListener('levelchange', () => updateBatteryInfo(battery));
        battery.addEventListener('chargingchange', () => updateBatteryInfo(battery));
      }).catch((err: any) => {
        console.warn('Battery API rejected:', err);
      });
    } else {
      setTelemetry(prev => ({ ...prev, batterySupported: false }));
    }

    return () => {
      if (batteryInstance) {
        try {
          batteryInstance.removeEventListener('levelchange', () => updateBatteryInfo(batteryInstance));
          batteryInstance.removeEventListener('chargingchange', () => updateBatteryInfo(batteryInstance));
        } catch (e) {}
      }
    };
  }, [syncToBackend]);

  // Manual Battery Override for iOS or direct sync
  const setBatteryOverride = (percent: number, charging = false) => {
    const safePercent = Math.min(100, Math.max(0, percent));
    localStorage.setItem('guardian_user_battery', safePercent.toString());

    setTelemetry(prev => {
      const updated = {
        ...prev,
        batteryLevel: safePercent,
        isCharging: charging
      };
      syncToBackend(updated);
      return updated;
    });
  };

  // Manual Location setter (e.g. from map pin drag, search, or calibration)
  const setManualLocation = useCallback((lat: number, lng: number, address?: string) => {
    hasLocalRealGpsRef.current = true;
    localStorage.setItem('guardian_last_real_lat', lat.toString());
    localStorage.setItem('guardian_last_real_lng', lng.toString());

    setTelemetry(prev => {
      const updated: DeviceTelemetry = {
        ...prev,
        lat,
        lng,
        accuracy: 10,
        address: address || `Selected Location: ${lat.toFixed(4)}°, ${lng.toFixed(4)}°`,
        gpsActive: true,
        isRealGps: true,
        lastUpdatedTimestamp: Date.now()
      };
      syncToBackend(updated);
      return updated;
    });

    if (!address) {
      fetchAddress(lat, lng);
    }
  }, [fetchAddress, syncToBackend]);

  return {
    telemetry,
    geoError,
    isIosDevice,
    requestGpsLocation,
    setBatteryOverride,
    setManualLocation
  };
}
