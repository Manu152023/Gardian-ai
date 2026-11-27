import React, { useState, useEffect, useRef } from 'react';
import { 
  Users, UserCheck, Heart, Smartphone, Battery, Wifi, MapPin, 
  ShieldAlert, Activity, Plus, Trash2, Edit3, Save, MessageSquare, Phone,
  Globe, RefreshCw, AlertCircle, Key, CheckCircle, ExternalLink, ShieldCheck, Share2, Check
} from 'lucide-react';
import { INITIAL_CONTACTS, INITIAL_MEDICAL_PROFILE } from '../data/mockData';
import { EmergencyContact, MedicalProfile, DeviceTelemetry, LiveShareSession } from '../types';

interface FamilyGuardianProps {
  safetyScore: number;
  batteryLow: boolean;
  unfamiliarArea: boolean;
  unusualMovement: boolean;
  rapidSpeedIncrease: boolean;
  motionActive: boolean;
  telemetry?: DeviceTelemetry;
  contacts?: EmergencyContact[];
  onUpdateContacts?: (contacts: EmergencyContact[]) => void;
  userName?: string;
  onOpenLiveShareModal?: () => void;
  activeShareSession?: LiveShareSession | null;
}

export const FamilyGuardian: React.FC<FamilyGuardianProps> = ({
  safetyScore,
  batteryLow,
  unfamiliarArea,
  unusualMovement,
  rapidSpeedIncrease,
  motionActive,
  telemetry,
  contacts: externalContacts,
  onUpdateContacts,
  userName = 'User',
  onOpenLiveShareModal,
  activeShareSession
}) => {
  // Local persistent state fallback
  const [localContacts, setLocalContacts] = useState<EmergencyContact[]>(() => {
    if (externalContacts && externalContacts.length > 0) return externalContacts;
    const saved = localStorage.getItem('guardian_contacts');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return INITIAL_CONTACTS.map(c => ({
      ...c,
      fullAccess: c.id === 'contact-1',
      permissions: {
        location: true,
        battery: true,
        autoSos: true,
        audioTriggers: true
      }
    }));
  });

  const contacts = externalContacts || localContacts;

  const updateContactsList = (newList: EmergencyContact[]) => {
    setLocalContacts(newList);
    localStorage.setItem('guardian_contacts', JSON.stringify(newList));
    if (onUpdateContacts) {
      onUpdateContacts(newList);
    }
  };

  const [medical, setMedical] = useState<MedicalProfile>(() => {
    const saved = localStorage.getItem('guardian_medical_profile');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return INITIAL_MEDICAL_PROFILE;
  });

  const [isEditingMedical, setIsEditingMedical] = useState<boolean>(false);
  
  // Adding contact form state
  const [newContactName, setNewContactName] = useState('');
  const [newContactRelation, setNewContactRelation] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');
  const [newContactEmail, setNewContactEmail] = useState('');
  const [newContactSharingPreference, setNewContactSharingPreference] = useState<'Always-On' | 'Emergency-Only'>('Always-On');
  const [newContactFullAccess, setNewContactFullAccess] = useState<boolean>(true);
  const [showAddForm, setShowAddForm] = useState(false);

  // Editing Contact Modal / Inline State
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editRelation, setEditRelation] = useState('');
  const [editPhone, setEditPhone] = useState('');

  // Form Validation State
  const [formErrors, setFormErrors] = useState<{ name?: string; relation?: string; phone?: string }>({});

  // Leaflet map refs and synchronization status
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const [mapSyncTime, setMapSyncTime] = useState<string>(new Date().toLocaleTimeString());
  const [isMapRefreshing, setIsMapRefreshing] = useState<boolean>(false);

  // Toast / Share State
  const [shareSuccessToast, setShareSuccessToast] = useState<string | null>(null);

  // Leaflet Initialization
  useEffect(() => {
    const L = (window as any).L;
    if (!L) {
      console.warn("Leaflet object is not loaded from CDN.");
      return;
    }

    if (mapRef.current) {
      try {
        mapRef.current.remove();
      } catch (e) {
        console.warn("Error removing leaflet map instance", e);
      }
      mapRef.current = null;
    }

    const baseLat = telemetry?.lat || 13.0827;
    const baseLng = telemetry?.lng || 80.2707;

    const map = L.map('family-leaflet-map', {
      zoomControl: false,
      attributionControl: true
    }).setView([baseLat, baseLng], 13.5);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 20
    }).addTo(map);

    mapRef.current = map;

    // Force re-render of Leaflet bounds
    setTimeout(() => {
      map.invalidateSize();
    }, 250);

    return () => {
      if (mapRef.current) {
        try {
          mapRef.current.remove();
        } catch (e) {
          console.warn("Cleanup error for map removal", e);
        }
        mapRef.current = null;
      }
    };
  }, []);

  // Synchronize contacts on the Leaflet map as marker pins
  useEffect(() => {
    const map = mapRef.current;
    const L = (window as any).L;
    if (!map || !L) return;

    // Clear old markers
    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];

    const baseLat = telemetry?.lat || 13.0827;
    const baseLng = telemetry?.lng || 80.2707;

    // Add User's Live Location Marker
    const userIcon = L.divIcon({
      html: `<div class="relative flex items-center justify-center">
        <span class="absolute inline-flex h-9 w-9 rounded-full bg-emerald-400/50 opacity-75 animate-ping"></span>
        <div class="relative w-7 h-7 rounded-full bg-indigo-600 border-2 border-white shadow-xl flex items-center justify-center text-white text-[11px] font-bold">
          📍
        </div>
        <span class="absolute -top-5 whitespace-nowrap bg-slate-900/90 text-[9px] font-bold text-emerald-400 px-1.5 py-0.2 rounded border border-emerald-500/40">
          YOU (LIVE)
        </span>
      </div>`,
      className: '',
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });

    const userMarker = L.marker([baseLat, baseLng], { icon: userIcon, zIndexOffset: 1000 })
      .bindPopup(`
        <div class="p-1 min-w-[150px] font-sans text-slate-900">
          <strong class="text-indigo-600 text-xs block font-bold">📍 ${userName} (Your Device)</strong>
          <span class="text-[10px] text-slate-700 block mt-0.5">${telemetry?.address || 'Current Position'}</span>
          <div class="mt-1.5 text-[9.5px] font-mono text-emerald-700 font-semibold flex items-center justify-between">
            <span>Battery: ${telemetry?.batteryLevel || 85}%</span>
            <span>GPS: Active 🟢</span>
          </div>
        </div>
      `)
      .addTo(map);

    markersRef.current.push(userMarker);
    map.panTo([baseLat, baseLng], { animate: true });

    contacts.forEach((contact, idx) => {
      const latOffset = (idx === 0 ? 0.0035 : idx === 1 ? -0.0040 : idx === 2 ? 0.0055 : (idx % 2 === 0 ? 0.0020 : -0.0025)) + ((idx * 0.0003) % 0.001);
      const lngOffset = (idx === 0 ? -0.0020 : idx === 1 ? 0.0045 : idx === 2 ? -0.0050 : (idx % 2 === 0 ? -0.0030 : 0.0035)) - ((idx * 0.0002) % 0.001);
      
      const lat = baseLat + latOffset;
      const lng = baseLng + lngOffset;

      const isMasked = !contact.isTrusted || (contact.sharingPreference === 'Emergency-Only' && safetyScore >= 80);

      let emoji = '🟢';
      if (!contact.isTrusted) emoji = '⚪';
      else if (contact.fullAccess) emoji = '🔑';
      else if (isMasked) emoji = '🟡';

      const initials = contact.name.split(' ').map(n => n[0]).join('');

      const customIcon = L.divIcon({
        html: `<div class="relative flex items-center justify-center">
          <span class="absolute inline-flex h-8 w-8 rounded-full ${contact.fullAccess ? 'bg-indigo-400/30 animate-ping' : contact.isTrusted && !isMasked ? 'bg-emerald-400/20 animate-ping' : ''}"></span>
          <div class="relative w-8 h-8 rounded-full flex items-center justify-center ${contact.avatarColor || 'bg-slate-700'} border border-slate-950 text-[10px] font-bold text-slate-50 shadow-md">
            ${initials}
          </div>
          <span class="absolute -bottom-1 -right-1 text-[9px] bg-slate-900 rounded-full leading-none p-0.5">${emoji}</span>
        </div>`,
        className: '',
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      });

      const popupContent = `
        <div class="p-1 min-w-[140px] text-slate-200">
          <strong class="text-indigo-400 text-[10px] font-mono block uppercase">Safety Contact Node</strong>
          <span class="text-xs font-bold block mt-0.5">${contact.name}</span>
          <span class="text-[9.5px] text-slate-400 font-mono block mt-1">Relation: ${contact.relation}</span>
          <span class="text-[9.5px] font-mono block mt-0.5">Access Level: ${
            contact.fullAccess 
              ? '<span class="text-indigo-400 font-bold">FULL ACCESS GRANTED 🔑</span>' 
              : contact.isTrusted
              ? '<span class="text-emerald-400 font-bold">LIMITED ACCESS</span>'
              : '<span class="text-slate-500 font-bold">PAUSED</span>'
          }</span>
        </div>
      `;

      const m = L.marker([lat, lng], { icon: customIcon })
        .bindPopup(popupContent)
        .addTo(map);

      markersRef.current.push(m);
    });

  }, [contacts, safetyScore, telemetry]);

  // Spouse PING simulation log
  const [pingLog, setPingLog] = useState<string[]>(['Sarah Jenkins initiated baseline handshake sync.', 'GPS lock verified. Live device telemetry stream ACTIVE.']);

  // Add Contact with Phone & Full Access
  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: { name?: string; relation?: string; phone?: string } = {};

    const trimmedName = newContactName.trim();
    if (!trimmedName) {
      errors.name = 'Contact name is required.';
    } else if (trimmedName.length < 2) {
      errors.name = 'Name must be at least 2 characters.';
    }

    const trimmedRelation = newContactRelation.trim();
    if (!trimmedRelation) {
      errors.relation = 'Relationship is required (e.g. Spouse, Parent, Friend).';
    }

    const trimmedPhone = newContactPhone.trim();
    if (!trimmedPhone) {
      errors.phone = 'Phone number is required.';
    } else if (!/^\+?[0-9\s\-()]{7,15}$/.test(trimmedPhone)) {
      errors.phone = 'Invalid phone format (minimum 7 digits).';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setFormErrors({});
    const colors = ['bg-rose-500', 'bg-blue-500', 'bg-purple-500', 'bg-teal-500', 'bg-amber-500', 'bg-emerald-500'];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];

    const newContact: EmergencyContact = {
      id: `contact-${Date.now()}`,
      name: trimmedName,
      relation: trimmedRelation,
      phone: trimmedPhone,
      email: newContactEmail.trim() || undefined,
      isTrusted: true,
      fullAccess: newContactFullAccess,
      avatarColor: randomColor,
      sharingPreference: newContactSharingPreference,
      permissions: {
        location: true,
        battery: true,
        autoSos: true,
        audioTriggers: true
      }
    };

    updateContactsList([...contacts, newContact]);
    setNewContactName('');
    setNewContactRelation('');
    setNewContactPhone('');
    setNewContactEmail('');
    setNewContactSharingPreference('Always-On');
    setNewContactFullAccess(true);
    setShowAddForm(false);
  };

  const handleDeleteContact = (id: string) => {
    updateContactsList(contacts.filter(c => c.id !== id));
  };

  const handleToggleFullAccess = (id: string) => {
    updateContactsList(contacts.map(c => c.id === id ? { ...c, fullAccess: !c.fullAccess, isTrusted: true } : c));
  };

  const handleToggleTrusted = (id: string) => {
    updateContactsList(contacts.map(c => c.id === id ? { ...c, isTrusted: !c.isTrusted } : c));
  };

  const handleToggleSharingPreference = (id: string, preference: 'Always-On' | 'Emergency-Only') => {
    updateContactsList(contacts.map(c => c.id === id ? { ...c, sharingPreference: preference } : c));
  };

  const handleSaveMedical = () => {
    localStorage.setItem('guardian_medical_profile', JSON.stringify(medical));
    setIsEditingMedical(false);
  };

  const handleStartEditContact = (contact: EmergencyContact) => {
    setEditingContactId(contact.id);
    setEditName(contact.name);
    setEditRelation(contact.relation);
    setEditPhone(contact.phone);
  };

  const handleSaveEditedContact = (id: string) => {
    updateContactsList(contacts.map(c => {
      if (c.id === id) {
        return {
          ...c,
          name: editName.trim() || c.name,
          relation: editRelation.trim() || c.relation,
          phone: editPhone.trim() || c.phone
        };
      }
      return c;
    }));
    setEditingContactId(null);
  };

  const handleCopyLiveLink = () => {
    const liveUrl = typeof window !== 'undefined' ? window.location.href : '';
    const bat = telemetry?.batteryLevel || 88;
    const addr = telemetry?.address || 'Current Location';
    const textToCopy = `${liveUrl}\n📍 Live GPS Location: ${addr}\n🔋 Battery Level: ${bat}%\n🛡️ Real-Time Status Stream Active`;
    
    if (navigator.clipboard) {
      navigator.clipboard.writeText(textToCopy);
      setShareSuccessToast('Copied live tracking link & real-time battery status!');
      setTimeout(() => setShareSuccessToast(null), 3000);
    }
  };

  const handleWhatsAppShare = (contact: EmergencyContact) => {
    const bat = telemetry?.batteryLevel || 88;
    const addr = telemetry?.address || 'Current Location';
    const appUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const text = `🚨 Guardian Safety Alert! Hi ${contact.name}, I am sharing my live real-time safety status with you:\n📍 Location: ${addr}\n🔋 Live Battery: ${bat}%\n🛡️ Safety Score: ${safetyScore}%\n🌐 View Real-Time Dashboard: ${appUrl}`;
    
    // Clean phone number
    const cleanPhone = contact.phone.replace(/[^0-9]/g, '');
    const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  const handleSmsAlert = (contact: EmergencyContact) => {
    const bat = telemetry?.batteryLevel || 88;
    const appUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const text = `Guardian Alert: Hi ${contact.name}, my live battery is ${bat}% and location is active at ${telemetry?.address || 'GPS Coordinates'}. Track live: ${appUrl}`;
    const cleanPhone = contact.phone.replace(/[^0-9]/g, '');
    window.open(`sms:${cleanPhone}?body=${encodeURIComponent(text)}`, '_self');
    
    setShareSuccessToast(`SMS template prepared for ${contact.name}`);
    setTimeout(() => setShareSuccessToast(null), 3000);
  };

  // Find primary contact for view
  const primaryContact = contacts[0] || INITIAL_CONTACTS[0];

  return (
    <div id="family-guardian" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      
      {/* Toast Notification */}
      {shareSuccessToast && (
        <div className="fixed top-20 right-6 z-50 bg-emerald-600 text-slate-50 font-bold text-xs px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2 animate-in slide-in-from-top-3">
          <CheckCircle className="w-4 h-4" />
          {shareSuccessToast}
        </div>
      )}

      {/* COLUMN 1: Emergency Contacts Circles & Diagnostics (8 Grid span) */}
      <div className="lg:col-span-8 space-y-6">
        
        {/* CONTACTS MANAGEMENT WITH FULL ACCESS */}
        <div className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-6 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 border-b border-slate-800 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-indigo-400" />
                <h3 className="font-bold text-slate-100 text-base">
                  Emergency Contacts & Full Access Lifelines
                </h3>
              </div>
              <p className="text-slate-400 text-xs mt-0.5">
                Add trusted family members or guardians. Contacts with <strong className="text-indigo-400">Full Access</strong> can view your live GPS, battery %, and receive instant SOS broadcasts.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button 
                onClick={onOpenLiveShareModal || handleCopyLiveLink}
                className={`border text-xs font-bold px-3.5 py-2 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md ${
                  activeShareSession
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-400 animate-pulse'
                    : 'bg-emerald-600/20 border-emerald-500/40 hover:bg-emerald-600/30 text-emerald-300'
                }`}
                title="Configure and Share Live Real-Time Tracking Session"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>
                  {activeShareSession 
                    ? (activeShareSession.durationHours === 0 ? 'Live Stream Active (24/7)' : `Live Stream (${activeShareSession.durationHours}h)`)
                    : 'Share Live GPS & Battery (Hours)'}
                </span>
              </button>

              <button 
                onClick={() => setShowAddForm(!showAddForm)}
                className="bg-indigo-600 hover:bg-indigo-500 text-slate-50 text-xs font-bold px-4 py-2 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-lg shadow-indigo-950/40 shrink-0"
              >
                <Plus className="w-4 h-4" />
                Add Contact
              </button>
            </div>
          </div>

          {/* Add Contact Form Inline */}
          {showAddForm && (
            <form onSubmit={handleAddContact} className="bg-slate-950/80 border border-indigo-500/30 p-5 rounded-2xl mb-6 space-y-4 animate-in fade-in slide-in-from-top-4 duration-200 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <h4 className="text-xs font-bold text-indigo-400 flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4" />
                  Add New Emergency Lifeline Contact
                </h4>
                <span className="text-[10px] text-slate-500 font-mono">SAKTHI PROTECT</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] text-slate-400 font-mono block mb-1">CONTACT NAME *</label>
                  <input 
                    type="text" 
                    value={newContactName}
                    onChange={(e) => {
                      setNewContactName(e.target.value);
                      if (formErrors.name) setFormErrors(prev => ({ ...prev, name: undefined }));
                    }}
                    placeholder="e.g. Sarah Jenkins"
                    className={`w-full bg-slate-900 border ${formErrors.name ? 'border-rose-500' : 'border-slate-800 focus:border-indigo-500'} rounded-xl text-xs text-slate-100 px-3 py-2 focus:outline-none`}
                  />
                  {formErrors.name && <span className="text-[10px] text-rose-400 font-mono mt-1 block">⚠️ {formErrors.name}</span>}
                </div>

                <div>
                  <label className="text-[10px] text-slate-400 font-mono block mb-1">RELATIONSHIP *</label>
                  <select
                    value={newContactRelation}
                    onChange={(e) => {
                      setNewContactRelation(e.target.value);
                      if (formErrors.relation) setFormErrors(prev => ({ ...prev, relation: undefined }));
                    }}
                    className={`w-full bg-slate-900 border ${formErrors.relation ? 'border-rose-500' : 'border-slate-800 focus:border-indigo-500'} rounded-xl text-xs text-slate-100 px-3 py-2 focus:outline-none`}
                  >
                    <option value="">Select Relation...</option>
                    <option value="Spouse / Partner">Spouse / Partner</option>
                    <option value="Parent / Mother">Parent / Mother</option>
                    <option value="Parent / Father">Parent / Father</option>
                    <option value="Sibling / Sister">Sibling / Sister</option>
                    <option value="Sibling / Brother">Sibling / Brother</option>
                    <option value="Close Friend">Close Friend</option>
                    <option value="Neighbor / Guardian">Neighbor / Guardian</option>
                    <option value="Local Officer / Patrol">Local Officer / Patrol</option>
                  </select>
                  {formErrors.relation && <span className="text-[10px] text-rose-400 font-mono mt-1 block">⚠️ {formErrors.relation}</span>}
                </div>

                <div>
                  <label className="text-[10px] text-slate-400 font-mono block mb-1">PHONE NUMBER *</label>
                  <input 
                    type="tel" 
                    value={newContactPhone}
                    onChange={(e) => {
                      setNewContactPhone(e.target.value);
                      if (formErrors.phone) setFormErrors(prev => ({ ...prev, phone: undefined }));
                    }}
                    placeholder="+1 (555) 019-2831"
                    className={`w-full bg-slate-900 border ${formErrors.phone ? 'border-rose-500' : 'border-slate-800 focus:border-indigo-500'} rounded-xl text-xs text-slate-100 px-3 py-2 focus:outline-none`}
                  />
                  {formErrors.phone && <span className="text-[10px] text-rose-400 font-mono mt-1 block">⚠️ {formErrors.phone}</span>}
                </div>
              </div>

              {/* Full Access Toggle */}
              <div className="bg-indigo-950/40 border border-indigo-500/20 p-3 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Key className="w-4 h-4 text-indigo-400 shrink-0" />
                  <div>
                    <h5 className="text-xs font-bold text-slate-100">Grant Full Access Permissions</h5>
                    <p className="text-[10px] text-slate-400">Allows viewing real-time GPS coordinates, battery level %, and automatic SOS alerts.</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setNewContactFullAccess(!newContactFullAccess)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                    newContactFullAccess 
                      ? 'bg-indigo-600 text-slate-50 border border-indigo-400 shadow-md' 
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  {newContactFullAccess ? '🔑 FULL ACCESS GRANTED' : 'RESTRICTED'}
                </button>
              </div>

              <div className="flex justify-end gap-2 pt-1 border-t border-slate-800/80">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddForm(false);
                    setFormErrors({});
                  }}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold px-4 py-2 rounded-xl"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="bg-indigo-600 hover:bg-indigo-500 text-slate-50 text-xs font-bold px-5 py-2 rounded-xl shadow-md cursor-pointer"
                >
                  Save Lifeline Contact
                </button>
              </div>
            </form>
          )}

          {/* Contacts Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {contacts.map((contact) => (
              <div 
                key={contact.id} 
                className={`bg-slate-950/60 border rounded-2xl p-4 flex flex-col justify-between space-y-4 transition-all ${
                  contact.fullAccess ? 'border-indigo-500/40 shadow-lg shadow-indigo-950/20' : 'border-slate-800/80'
                }`}
              >
                {/* Header Profile */}
                <div className="flex items-start justify-between w-full">
                  <div className="flex items-center gap-3">
                    <div className={`w-11 h-11 rounded-full flex items-center justify-center font-extrabold text-slate-50 text-sm shadow-md ${contact.avatarColor}`}>
                      {contact.name.split(' ').map(n => n[0]).join('')}
                    </div>

                    <div>
                      {editingContactId === contact.id ? (
                        <div className="space-y-1">
                          <input 
                            type="text" 
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="bg-slate-900 border border-slate-700 text-xs text-slate-100 px-2 py-0.5 rounded w-full"
                          />
                          <input 
                            type="text" 
                            value={editRelation}
                            onChange={(e) => setEditRelation(e.target.value)}
                            className="bg-slate-900 border border-slate-700 text-[10px] text-slate-300 px-2 py-0.5 rounded w-full"
                          />
                          <input 
                            type="text" 
                            value={editPhone}
                            onChange={(e) => setEditPhone(e.target.value)}
                            className="bg-slate-900 border border-slate-700 text-[10px] text-slate-300 px-2 py-0.5 rounded w-full font-mono"
                          />
                          <button
                            onClick={() => handleSaveEditedContact(contact.id)}
                            className="bg-emerald-600 text-slate-50 text-[10px] font-bold px-2 py-0.5 rounded flex items-center gap-1 mt-1"
                          >
                            <Save className="w-3 h-3" /> Save
                          </button>
                        </div>
                      ) : (
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h4 className="text-xs font-bold text-slate-100">{contact.name}</h4>
                            {contact.fullAccess && (
                              <span className="text-[9px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-1.5 py-0.2 rounded font-extrabold font-mono flex items-center gap-0.5">
                                <Key className="w-2.5 h-2.5" /> FULL ACCESS
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">{contact.relation} • <span className="font-mono text-indigo-300">{contact.phone}</span></p>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleStartEditContact(contact)}
                      className="p-1.5 text-slate-500 hover:text-indigo-300 hover:bg-slate-900 rounded-lg transition-colors"
                      title="Edit Contact"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>

                    <button 
                      onClick={() => handleDeleteContact(contact.id)}
                      className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-slate-900 rounded-lg transition-colors"
                      title="Remove Contact"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Full Access & Permission Toggle Card */}
                <div className="bg-slate-900/60 p-3 rounded-xl border border-slate-850 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono text-slate-400 font-bold uppercase">
                      Access Permission
                    </span>
                    <button
                      onClick={() => handleToggleFullAccess(contact.id)}
                      className={`text-[9px] font-extrabold font-mono px-2 py-0.5 rounded-lg border transition-all cursor-pointer ${
                        contact.fullAccess
                          ? 'bg-indigo-600/30 text-indigo-300 border-indigo-500/50 hover:bg-indigo-600/40'
                          : 'bg-slate-800/80 text-slate-400 border-slate-700 hover:bg-slate-700'
                      }`}
                    >
                      {contact.fullAccess ? '🔑 FULL ACCESS ACTIVE' : '🔒 RESTRICTED ACCESS'}
                    </button>
                  </div>

                  {/* Permission Indicators */}
                  <div className="grid grid-cols-2 gap-1.5 pt-1 text-[9px] font-mono">
                    <div className={`p-1.5 rounded flex items-center gap-1 ${contact.fullAccess ? 'bg-indigo-500/10 text-indigo-300 border border-indigo-500/20' : 'bg-slate-950 text-slate-500'}`}>
                      <MapPin className="w-3 h-3 text-indigo-400" />
                      <span>GPS Location: {contact.fullAccess ? 'Stream Live' : 'Masked'}</span>
                    </div>

                    <div className={`p-1.5 rounded flex items-center gap-1 ${contact.fullAccess ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20' : 'bg-slate-950 text-slate-500'}`}>
                      <Battery className="w-3 h-3 text-emerald-400" />
                      <span>Battery %: {contact.fullAccess ? 'Live Stream' : 'Disabled'}</span>
                    </div>
                  </div>
                </div>

                {/* 1-Tap Quick Actions */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <a
                    href={`tel:${contact.phone.replace(/[^0-9+]/g, '')}`}
                    target="_top"
                    rel="noopener noreferrer"
                    className="bg-emerald-600 hover:bg-emerald-500 text-slate-50 font-bold py-2 px-2 rounded-xl text-[11px] flex items-center justify-center gap-1 shadow-md transition-all cursor-pointer"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Call
                  </a>

                  <button
                    onClick={() => handleSmsAlert(contact)}
                    className="bg-indigo-600 hover:bg-indigo-500 text-slate-50 font-bold py-2 px-2 rounded-xl text-[11px] flex items-center justify-center gap-1 shadow-md transition-all cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    SMS
                  </button>

                  <button
                    onClick={() => handleWhatsAppShare(contact)}
                    className="bg-teal-600 hover:bg-teal-500 text-slate-50 font-bold py-2 px-2 rounded-xl text-[11px] flex items-center justify-center gap-1 shadow-md transition-all cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    WhatsApp
                  </button>
                </div>

              </div>
            ))}
          </div>
        </div>

        {/* MEDICAL PROFILE CARD */}
        <div className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-6 shadow-xl">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-semibold text-slate-100 flex items-center gap-2">
              <Heart className="w-5 h-5 text-rose-400 animate-pulse" />
              Emergency Medical & Personal Details
            </h3>

            <button 
              onClick={() => {
                if (isEditingMedical) {
                  handleSaveMedical();
                } else {
                  setIsEditingMedical(true);
                }
              }}
              className="text-xs font-bold text-slate-200 hover:text-slate-100 flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer"
            >
              {isEditingMedical ? (
                <>
                  <Save className="w-3.5 h-3.5 text-emerald-400" />
                  Save Card
                </>
              ) : (
                <>
                  <Edit3 className="w-3.5 h-3.5 text-indigo-400" />
                  Edit Details
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-slate-950/40 border border-slate-850 p-3.5 rounded-xl">
              <span className="text-[9px] font-mono text-slate-500 uppercase block">BLOOD TYPE</span>
              {isEditingMedical ? (
                <input 
                  type="text" 
                  value={medical.bloodType}
                  onChange={(e) => setMedical({ ...medical, bloodType: e.target.value })}
                  className="w-full bg-slate-900 text-xs text-slate-100 p-1 border border-slate-800 rounded mt-1 focus:outline-none focus:border-indigo-500"
                />
              ) : (
                <p className="text-sm font-extrabold text-rose-400 mt-1">{medical.bloodType}</p>
              )}
            </div>

            <div className="bg-slate-950/40 border border-slate-850 p-3.5 rounded-xl">
              <span className="text-[9px] font-mono text-slate-500 uppercase block">ALLERGIES</span>
              {isEditingMedical ? (
                <input 
                  type="text" 
                  value={medical.allergies}
                  onChange={(e) => setMedical({ ...medical, allergies: e.target.value })}
                  className="w-full bg-slate-900 text-xs text-slate-100 p-1 border border-slate-800 rounded mt-1 focus:outline-none focus:border-indigo-500"
                />
              ) : (
                <p className="text-xs text-slate-200 font-semibold truncate mt-1" title={medical.allergies}>
                  {medical.allergies || 'None recorded'}
                </p>
              )}
            </div>

            <div className="bg-slate-950/40 border border-slate-850 p-3.5 rounded-xl">
              <span className="text-[9px] font-mono text-slate-500 uppercase block">ACTIVE MEDS</span>
              {isEditingMedical ? (
                <input 
                  type="text" 
                  value={medical.medications}
                  onChange={(e) => setMedical({ ...medical, medications: e.target.value })}
                  className="w-full bg-slate-900 text-xs text-slate-100 p-1 border border-slate-800 rounded mt-1 focus:outline-none focus:border-indigo-500"
                />
              ) : (
                <p className="text-xs text-slate-200 font-semibold truncate mt-1" title={medical.medications}>
                  {medical.medications || 'None recorded'}
                </p>
              )}
            </div>

            <div className="bg-slate-950/40 border border-slate-850 p-3.5 rounded-xl flex flex-col justify-between">
              <span className="text-[9px] font-mono text-slate-500 uppercase block">ORGAN DONOR</span>
              <div className="flex items-center gap-1.5 mt-1">
                {isEditingMedical ? (
                  <input 
                    type="checkbox" 
                    checked={medical.organDonor}
                    onChange={(e) => setMedical({ ...medical, organDonor: e.target.checked })}
                    className="accent-indigo-500"
                  />
                ) : (
                  <span className={`text-[10px] font-bold font-mono px-2 py-0.5 rounded ${medical.organDonor ? 'bg-rose-500/10 text-rose-300' : 'bg-slate-800 text-slate-500'}`}>
                    {medical.organDonor ? 'REGISTERED' : 'UNREGISTERED'}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* CIRCLE LIVE MAP TRACKER */}
        <div className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-6 space-y-4 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-slate-100 flex items-center gap-2">
                <Globe className="w-5 h-5 text-emerald-400" />
                Live Contact Network Map
              </h3>
              <p className="text-slate-400 text-xs">
                Visual coordinate stream of your full access lifelines and family network nodes.
              </p>
            </div>
            
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => {
                  setIsMapRefreshing(true);
                  setTimeout(() => {
                    setIsMapRefreshing(false);
                    setMapSyncTime(new Date().toLocaleTimeString());
                    if (mapRef.current) {
                      mapRef.current.invalidateSize();
                    }
                  }, 800);
                }}
                disabled={isMapRefreshing}
                className="bg-slate-950 border border-slate-800 hover:bg-slate-900 text-slate-300 text-[10px] font-mono px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${isMapRefreshing ? 'animate-spin' : ''}`} />
                <span>SYNC GPS MAP</span>
              </button>
            </div>
          </div>

          <div className="relative bg-slate-950 border border-slate-850 rounded-xl overflow-hidden aspect-[16/9] w-full flex items-center justify-center">
            <div 
              id="family-leaflet-map" 
              className="w-full h-full z-10" 
              style={{ minHeight: '260px' }}
            />
            <div className="absolute top-3 left-3 bg-slate-950/90 border border-slate-800 px-2.5 py-1 rounded-lg text-[9px] font-mono text-emerald-400 flex items-center gap-1.5 z-20 shadow-md">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
              <span>GPS STREAM: ACTIVE</span>
            </div>
          </div>
        </div>

      </div>

      {/* COLUMN 2: FULL ACCESS REMOTE VIEWPORT SIMULATION (4 Grid span) */}
      <div className="lg:col-span-4 bg-slate-950 border border-slate-850 rounded-3xl p-4 shadow-2xl relative overflow-hidden flex flex-col justify-between max-w-[340px] mx-auto w-full aspect-[9/19] select-none">
        
        <div className="absolute top-2 inset-x-0 flex justify-center z-20">
          <div className="w-20 h-4 bg-slate-900 rounded-full border border-slate-800 flex items-center justify-center">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-800"></span>
          </div>
        </div>

        <div className="flex-grow flex flex-col justify-between pt-6 space-y-4">
          
          <div className="flex items-center justify-between border-b border-slate-900 pb-2.5">
            <div className="flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-indigo-400" />
              <span className="text-[10px] font-bold text-slate-100">{primaryContact.name} ({primaryContact.relation})</span>
            </div>
            <div className="flex items-center gap-1 text-[9px] font-mono text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
              <span>LIVE TRACKING</span>
            </div>
          </div>

          {/* User Live Telemetry Display */}
          <div className="space-y-3">
            <div className="bg-indigo-950/40 p-3 rounded-xl border border-indigo-500/20 space-y-1">
              <span className="text-[8px] font-mono text-indigo-400 font-bold uppercase block">TRACKED USER: {userName}</span>
              <p className="text-xs font-bold text-slate-100 truncate">
                📍 {telemetry?.address || 'Central District Safety Corridor'}
              </p>
              <p className="text-[9px] font-mono text-slate-400 mt-0.5">
                GPS Lat: {telemetry?.lat.toFixed(4)}° • Lng: {telemetry?.lng.toFixed(4)}°
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[9px] font-mono">
              <div className="bg-slate-900/60 p-2.5 rounded-xl border border-slate-800 space-y-1">
                <span className="text-slate-500">LIVE BATTERY</span>
                <span className="flex items-center gap-1 text-[11px] font-bold text-slate-100">
                  <Battery className={`w-3.5 h-3.5 ${batteryLow ? 'text-rose-400 animate-pulse' : 'text-emerald-400'}`} />
                  {telemetry?.batteryLevel || 88}% {telemetry?.isCharging ? '⚡' : ''}
                </span>
              </div>
              
              <div className="bg-slate-900/60 p-2.5 rounded-xl border border-slate-800 space-y-1">
                <span className="text-slate-500">SPEED & ACCURACY</span>
                <span className="flex items-center gap-1 text-[11px] font-bold text-slate-100">
                  <Activity className="w-3.5 h-3.5 text-indigo-400" />
                  {telemetry?.speed || 0} km/h (±{telemetry?.accuracy || 8}m)
                </span>
              </div>
            </div>

            <div className="bg-slate-900/60 p-3 rounded-xl border border-slate-800 space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="text-[8px] font-mono text-slate-500 uppercase">SAFETY LEVEL</span>
                <span className="text-xs font-extrabold text-emerald-400 font-mono">{safetyScore}% SAFE</span>
              </div>
              <div className="w-full bg-slate-950 h-1.5 rounded-full overflow-hidden">
                <div className="bg-emerald-500 h-full transition-all" style={{ width: `${safetyScore}%` }}></div>
              </div>
            </div>
          </div>

          <div className="bg-slate-900/40 p-2.5 rounded-xl border border-slate-900 font-mono text-[8px] text-slate-500 h-24 overflow-y-auto space-y-1">
            <span className="text-indigo-400 font-bold block mb-1">REAL-TIME LIFELINE LOGS</span>
            {pingLog.map((log, i) => (
              <p key={i} className="leading-tight text-slate-400">{log}</p>
            ))}
          </div>

        </div>
      </div>

    </div>
  );
};
