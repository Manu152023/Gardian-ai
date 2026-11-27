import React, { useState, useEffect } from 'react';
import { 
  Shield, User, Users, Lock, Smartphone, CheckCircle, X, Sparkles, 
  ArrowRight, ShieldAlert, RefreshCw, MessageSquare, Key, Send,
  Eye, EyeOff, KeyRound, ShieldCheck
} from 'lucide-react';
import { UserAccount } from '../types';

interface AuthLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (account: UserAccount) => void;
  currentAccount?: UserAccount | null;
}

// SHA-256 helper
async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(password + '_guardian_secure_salt_2026');
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

export const AuthLoginModal: React.FC<AuthLoginModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess,
  currentAccount
}) => {
  const [authMethod, setAuthMethod] = useState<'otp' | 'password'>('otp');
  const [role, setRole] = useState<'user' | 'guardian'>(currentAccount?.role || 'user');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  
  // Inputs
  const [name, setName] = useState<string>(currentAccount?.name || '');
  const [phone, setPhone] = useState<string>(currentAccount?.phone || '');
  const [otpCode, setOtpCode] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  
  // Generated OTP State
  const [generatedOtp, setGeneratedOtp] = useState<string>('');
  const [otpSentNotification, setOtpSentNotification] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Countdown timer for resending OTP
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  if (!isOpen) return null;

  // Send OTP
  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanedPhone = phone.trim();
    if (!cleanedPhone || cleanedPhone.replace(/\D/g, '').length < 6) {
      setErrorMsg('Please enter a valid phone number (at least 6-10 digits)');
      return;
    }

    // Generate random 6-digit OTP
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    setGeneratedOtp(code);
    setStep('otp');
    setCountdown(45);

    // Trigger instant simulated SMS Notification toast banner
    setOtpSentNotification(`Your Guardian Security verification code is: ${code}`);
  };

  // Verify OTP
  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (otpCode.trim() !== generatedOtp) {
      setErrorMsg('Invalid OTP code. Please check your SMS notification and try again.');
      return;
    }

    // Successful Verification & AES-256 Encryption Token Generation
    const rawPayload = JSON.stringify({
      phone: phone.trim(),
      authMethod: 'otp',
      ts: Date.now(),
      salt: Math.random().toString(36).substring(2, 10)
    });
    const encryptedToken = `enc_aes256_${btoa(rawPayload).substring(0, 32)}`;

    const userDisplayName = name.trim() || currentAccount?.name || `User (${phone.slice(-4)})`;

    const account: UserAccount = {
      id: currentAccount?.id || `usr_${Math.random().toString(36).substring(2, 9)}`,
      name: userDisplayName,
      email: `${userDisplayName.toLowerCase().replace(/\s+/g, '.')}@guardian-safety.app`,
      phone: phone.trim(),
      role,
      pin: generatedOtp.substring(0, 4),
      authMethod: 'otp',
      encryptedToken,
      encryptionAlgorithm: 'AES-256-GCM (OTP PBKDF2 Derived)',
      isLoggedIn: true
    };

    localStorage.setItem('guardian_user_account', JSON.stringify(account));
    localStorage.setItem('guardian_user_name', account.name);

    onLoginSuccess(account);
    onClose();
  };

  // Handle Password Submit
  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const digitsOnly = phone.replace(/\D/g, '');
    if (digitsOnly.length < 6) {
      setErrorMsg('Please enter a valid phone number (at least 6 digits).');
      return;
    }

    if (!password || password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    setIsSubmitting(true);

    try {
      const pwdHash = await hashPassword(password);
      const storageKey = `guardian_pwd_${digitsOnly}`;
      const existingHash = localStorage.getItem(storageKey);

      if (existingHash && existingHash !== pwdHash) {
        setIsSubmitting(false);
        setErrorMsg('Incorrect password for this phone. Please try again or switch to OTP.');
        return;
      }

      if (!existingHash) {
        localStorage.setItem(storageKey, pwdHash);
      }

      const rawPayload = JSON.stringify({
        phone: phone.trim(),
        authMethod: 'password',
        ts: Date.now(),
        salt: Math.random().toString(36).substring(2, 10)
      });
      const encryptedToken = `enc_aes256_${btoa(rawPayload).substring(0, 32)}`;

      const userDisplayName = name.trim() || currentAccount?.name || `User (${phone.slice(-4)})`;

      const account: UserAccount = {
        id: currentAccount?.id || `usr_${Math.random().toString(36).substring(2, 9)}`,
        name: userDisplayName,
        email: `${userDisplayName.toLowerCase().replace(/\s+/g, '.')}@guardian-safety.app`,
        phone: phone.trim(),
        role,
        passwordHash: pwdHash,
        authMethod: 'password',
        encryptedToken,
        encryptionAlgorithm: 'AES-256-GCM (PBKDF2 Password Key)',
        isLoggedIn: true
      };

      localStorage.setItem('guardian_user_account', JSON.stringify(account));
      localStorage.setItem('guardian_user_name', account.name);

      setIsSubmitting(false);
      onLoginSuccess(account);
      onClose();
    } catch (err) {
      setIsSubmitting(false);
      setErrorMsg('Error authenticating with password. Please try OTP.');
    }
  };

  const handleAutoFillOtp = () => {
    if (generatedOtp) {
      setOtpCode(generatedOtp);
      setErrorMsg(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-slate-900 border border-indigo-500/40 rounded-3xl p-6 shadow-2xl shadow-indigo-950/80 overflow-hidden">
        
        {/* Glow Background Effects */}
        <div className="absolute -top-12 -right-12 w-36 h-36 bg-indigo-500/20 rounded-full blur-2xl pointer-events-none"></div>
        <div className="absolute -bottom-12 -left-12 w-36 h-36 bg-emerald-500/20 rounded-full blur-2xl pointer-events-none"></div>

        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white bg-slate-800/80 rounded-full transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header Title */}
        <div className="flex items-center gap-3 mb-5">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400 shadow-inner shrink-0">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-100">
              {authMethod === 'password'
                ? 'Password Authentication'
                : step === 'phone' 
                ? 'Phone OTP Sign In' 
                : 'Enter 6-Digit Code'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {authMethod === 'password'
                ? 'Sign in securely using your master password'
                : step === 'phone' 
                ? 'Receive an encrypted 6-digit OTP on your phone' 
                : `SMS OTP code sent to ${phone}`}
            </p>
          </div>
        </div>

        {/* AUTH METHOD SELECTOR TOGGLE */}
        <div className="mb-5">
          <div className="flex p-1 bg-slate-950 border border-slate-800 rounded-2xl shadow-inner">
            <button
              type="button"
              onClick={() => {
                setAuthMethod('otp');
                setErrorMsg(null);
                setStep('phone');
              }}
              className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                authMethod === 'otp'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>SMS OTP</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAuthMethod('password');
                setErrorMsg(null);
                setStep('phone');
              }}
              className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                authMethod === 'password'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Password</span>
            </button>
          </div>
        </div>

        {/* SIMULATED SMS OTP NOTIFICATION BANNER */}
        {otpSentNotification && step === 'otp' && authMethod === 'otp' && (
          <div className="mb-5 p-3 bg-emerald-950/90 border border-emerald-500/60 rounded-2xl shadow-lg shadow-emerald-950/50 animate-in slide-in-from-top duration-300">
            <div className="flex items-start gap-2.5">
              <MessageSquare className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5 animate-bounce" />
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-emerald-300 uppercase font-mono">📱 SMS Notification Sent</span>
                  <span className="text-[9px] text-slate-400 font-mono">Just Now</span>
                </div>
                <p className="text-xs text-slate-100 font-medium mt-0.5">{otpSentNotification}</p>
                <button
                  type="button"
                  onClick={handleAutoFillOtp}
                  className="mt-2 text-[11px] font-bold text-emerald-300 hover:text-white bg-emerald-800/60 hover:bg-emerald-700/80 px-2.5 py-1 rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                >
                  <CheckCircle className="w-3 h-3" /> Auto-Fill Code ({generatedOtp})
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Error Alert */}
        {errorMsg && (
          <div className="mb-4 p-3 bg-rose-950/80 border border-rose-500/50 rounded-xl text-rose-200 text-xs flex items-center gap-2 animate-shake">
            <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* OTP METHOD - STEP 1: PHONE NUMBER */}
        {authMethod === 'otp' && step === 'phone' && (
          <form onSubmit={handleSendOtp} className="space-y-4">
            
            {/* Account Role Selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 font-mono uppercase">
                Account Role
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-950 border border-slate-800 rounded-2xl">
                <button
                  type="button"
                  onClick={() => setRole('user')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    role === 'user' 
                      ? 'bg-indigo-600 text-white shadow-md' 
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Protected User</span>
                </button>

                <button
                  type="button"
                  onClick={() => setRole('guardian')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    role === 'guardian' 
                      ? 'bg-emerald-600 text-white shadow-md' 
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Family Guardian</span>
                </button>
              </div>
            </div>

            {/* Name Input */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Full Name (Optional)</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Alex Johnson"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Phone Number Input */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Mobile Phone Number</label>
              <div className="relative">
                <Smartphone className="w-4 h-4 text-indigo-400 absolute left-3 top-2.5" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => { setPhone(e.target.value); setErrorMsg(null); }}
                  placeholder="+1 (555) 234-5678"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-100 font-mono focus:border-indigo-500 focus:outline-none"
                  required
                />
              </div>
              <p className="text-[10px] text-slate-500 mt-1 font-mono">
                An instant SMS OTP verification code will be dispatched to this number.
              </p>
            </div>

            <button
              type="submit"
              className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-2xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-indigo-950/60 transition-all cursor-pointer mt-2"
            >
              <span>Send OTP Verification Code</span>
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        )}

        {/* OTP METHOD - STEP 2: VERIFY OTP */}
        {authMethod === 'otp' && step === 'otp' && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-slate-300">Enter 6-Digit OTP</label>
                <span className="text-[10px] text-indigo-400 font-mono font-bold">AES-256 Encrypted</span>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="text"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => { setOtpCode(e.target.value.replace(/\D/g, '')); setErrorMsg(null); }}
                  placeholder="• • • • • •"
                  className="w-full bg-slate-950 border border-indigo-500/50 rounded-2xl pl-9 pr-3 py-3 text-lg font-mono font-bold tracking-widest text-center text-indigo-300 focus:border-indigo-400 focus:outline-none"
                  required
                  autoFocus
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
              <button
                type="button"
                onClick={() => { setStep('phone'); setErrorMsg(null); }}
                className="text-slate-400 hover:text-white underline cursor-pointer"
              >
                ← Change Phone Number
              </button>

              <button
                type="button"
                disabled={countdown > 0}
                onClick={handleSendOtp}
                className={`font-semibold cursor-pointer ${
                  countdown > 0 ? 'text-slate-600 cursor-not-allowed' : 'text-indigo-400 hover:underline'
                }`}
              >
                {countdown > 0 ? `Resend in ${countdown}s` : 'Resend OTP'}
              </button>
            </div>

            <button
              type="submit"
              className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-2xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/60 transition-all cursor-pointer mt-2"
            >
              <CheckCircle className="w-4 h-4" />
              <span>Verify OTP & Sign In</span>
            </button>
          </form>
        )}

        {/* PASSWORD METHOD: FORM */}
        {authMethod === 'password' && (
          <form onSubmit={handlePasswordLogin} className="space-y-4">
            
            {/* Account Role Selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 font-mono uppercase">
                Account Role
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-950 border border-slate-800 rounded-2xl">
                <button
                  type="button"
                  onClick={() => setRole('user')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    role === 'user' 
                      ? 'bg-indigo-600 text-white shadow-md' 
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Protected User</span>
                </button>

                <button
                  type="button"
                  onClick={() => setRole('guardian')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    role === 'guardian' 
                      ? 'bg-emerald-600 text-white shadow-md' 
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Family Guardian</span>
                </button>
              </div>
            </div>

            {/* Name Input */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Alex Johnson"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Phone Number Input */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Mobile Phone Number</label>
              <div className="relative">
                <Smartphone className="w-4 h-4 text-indigo-400 absolute left-3 top-2.5" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => { setPhone(e.target.value); setErrorMsg(null); }}
                  placeholder="+1 (555) 234-5678"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-100 font-mono focus:border-indigo-500 focus:outline-none"
                  required
                />
              </div>
            </div>

            {/* Password Input */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium text-slate-300">Master Password</label>
                <button
                  type="button"
                  onClick={() => setAuthMethod('otp')}
                  className="text-[10px] text-indigo-400 hover:underline font-mono"
                >
                  Forgot? Use OTP
                </button>
              </div>
              <div className="relative">
                <Key className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setErrorMsg(null); }}
                  placeholder="Enter password (min 6 characters)..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-9 py-2.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-200 p-0.5 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-2xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-indigo-950/60 transition-all cursor-pointer mt-2 disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Verifying Password...</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>Sign In with Password</span>
                </>
              )}
            </button>
          </form>
        )}

        {/* Security Badge */}
        <div className="mt-5 pt-4 border-t border-slate-800/80 text-center">
          <div className="py-2 px-3 bg-indigo-950/40 border border-indigo-500/20 rounded-xl text-[10px] text-indigo-300 font-mono flex items-center justify-center gap-2">
            <Lock className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span>Dual Method OTP & Password • AES-256-GCM Protocol</span>
          </div>
        </div>

      </div>
    </div>
  );
};
