import { useState, useEffect, useRef, useCallback } from 'react';

interface UseWakeWordOptions {
  defaultPhrase?: string;
  onWakeWordDetected: (phrase: string, confidence: number) => void;
}

export function useWakeWord({
  defaultPhrase = 'Guardian Help',
  onWakeWordDetected
}: UseWakeWordOptions) {
  // Saved user preferences
  const [wakeWord, setWakeWordState] = useState<string>(() => {
    return localStorage.getItem('guardian_wake_word_phrase') || defaultPhrase;
  });

  const [isListening, setIsListening] = useState<boolean>(() => {
    const saved = localStorage.getItem('guardian_wake_word_enabled');
    return saved === 'true';
  });

  const [lastDetectedTranscript, setLastDetectedTranscript] = useState<string>('');
  const [lastDetectionTime, setLastDetectionTime] = useState<number | null>(null);
  const [detectionCount, setDetectionCount] = useState<number>(0);
  const [micActive, setMicActive] = useState<boolean>(false);
  const [isSupported, setIsSupported] = useState<boolean>(false);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [recentDetections, setRecentDetections] = useState<{ phrase: string; timestamp: number }[]>([]);

  // Recognition reference & loop control
  const recognitionRef = useRef<any>(null);
  const isListeningRef = useRef<boolean>(isListening);
  const wakeWordRef = useRef<string>(wakeWord);
  const debounceRef = useRef<number>(0);

  // Keep refs in sync
  useEffect(() => {
    isListeningRef.current = isListening;
    localStorage.setItem('guardian_wake_word_enabled', isListening ? 'true' : 'false');
  }, [isListening]);

  useEffect(() => {
    wakeWordRef.current = wakeWord;
    localStorage.setItem('guardian_wake_word_phrase', wakeWord);
  }, [wakeWord]);

  // Check speech recognition support
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      setIsSupported(!!SpeechRecognition);
    }
  }, []);

  // Normalization helper
  const normalize = (text: string) => {
    return text
      .toLowerCase()
      .replace(/[^\w\s]/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
  };

  // Match phrase against target wake word
  const matchWakeWord = useCallback((transcript: string, targetPhrase: string): boolean => {
    const normTranscript = normalize(transcript);
    const normTarget = normalize(targetPhrase);

    if (!normTranscript || !normTarget) return false;

    // Direct inclusion
    if (normTranscript.includes(normTarget)) return true;

    // Check individual keywords (e.g. if target is "guardian help", match both words in proximity)
    const targetWords = normTarget.split(' ').filter(w => w.length > 2);
    if (targetWords.length > 1) {
      const allWordsPresent = targetWords.every(word => normTranscript.includes(word));
      if (allWordsPresent) return true;
    }

    // Common phonetic variants for "guardian help"
    if (normTarget.includes('guardian') && normTarget.includes('help')) {
      const variants = [
        'gardian help', 'gargian help', 'garden help', 'guardian help', 
        'guardian sos', 'help guardian', 'guardian please help', 'hey guardian help',
        'guardian emergency', 'guardian save me'
      ];
      if (variants.some(v => normTranscript.includes(v))) return true;
    }

    return false;
  }, []);

  // Trigger action when wake word is confirmed
  const triggerDetected = useCallback((phrase: string, confidence: number = 95) => {
    const now = Date.now();
    // Debounce triggers by at least 4 seconds to prevent duplicate firing in one breath
    if (now - debounceRef.current < 4000) return;
    debounceRef.current = now;

    setLastDetectionTime(now);
    setDetectionCount(prev => prev + 1);
    setRecentDetections(prev => [{ phrase, timestamp: now }, ...prev.slice(0, 9)]);

    // Trigger synthetic audio confirmation beep
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.setValueAtTime(1320, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch (e) {}

    // Invoke user callback (starts SOS + Audio Recording)
    onWakeWordDetected(phrase, confidence);
  }, [onWakeWordDetected]);

  // Start continuous speech recognition loop
  const startListening = useCallback(() => {
    setPermissionError(null);

    const SpeechRecognition = typeof window !== 'undefined' 
      ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition 
      : null;

    if (!SpeechRecognition) {
      setPermissionError('Web Speech API is not supported in this browser. You can still use the 1-tap simulated trigger.');
      setIsListening(false);
      return;
    }

    try {
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch (e) {}
      }

      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';
      recognition.maxAlternatives = 3;

      recognition.onstart = () => {
        setMicActive(true);
        setPermissionError(null);
      };

      recognition.onresult = (event: any) => {
        let interimTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            interimTranscript += transcript;
          } else {
            interimTranscript += transcript;
          }
        }

        const trimmed = interimTranscript.trim();
        if (trimmed) {
          setLastDetectedTranscript(trimmed);

          // Check if wake word phrase is detected
          if (matchWakeWord(trimmed, wakeWordRef.current)) {
            triggerDetected(trimmed, 98);
          }
        }
      };

      recognition.onerror = (event: any) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setPermissionError('Microphone access was denied. Please allow microphone access in browser settings to enable voice wake word.');
          setIsListening(false);
          setMicActive(false);
        } else if (event.error === 'no-speech') {
          // Expected when silent; loop will auto-restart
        } else {
          console.warn('Speech recognition warning:', event.error);
        }
      };

      recognition.onend = () => {
        setMicActive(false);
        // Automatically restart speech loop if user still has wake word enabled
        if (isListeningRef.current) {
          setTimeout(() => {
            if (isListeningRef.current) {
              try {
                recognition.start();
              } catch (e) {
                // If already running or resetting
              }
            }
          }, 300);
        }
      };

      recognition.start();
      recognitionRef.current = recognition;
      setIsListening(true);

    } catch (err: any) {
      console.warn('Failed to start speech recognition:', err);
      setPermissionError(err.message || 'Could not access speech recognition');
      setIsListening(false);
      setMicActive(false);
    }
  }, [matchWakeWord, triggerDetected]);

  // Stop listening
  const stopListening = useCallback(() => {
    setIsListening(false);
    setMicActive(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch (e) {}
      recognitionRef.current = null;
    }
  }, []);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  // Set custom wake word phrase
  const setCustomWakeWord = useCallback((phrase: string) => {
    const trimmed = phrase.trim();
    if (trimmed) {
      setWakeWordState(trimmed);
    }
  }, []);

  // Manual trigger for testing/simulator
  const triggerWakeWordManual = useCallback((phraseOverride?: string) => {
    const testPhrase = phraseOverride || wakeWordRef.current;
    setLastDetectedTranscript(`(Manual Test Trigger) "${testPhrase}"`);
    triggerDetected(testPhrase, 99);
  }, [triggerDetected]);

  // Auto-start on mount if previously enabled by user
  useEffect(() => {
    if (isListening) {
      startListening();
    }
    return () => {
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch (e) {}
      }
    };
  }, []);

  return {
    wakeWord,
    setCustomWakeWord,
    isListening,
    toggleListening,
    startListening,
    stopListening,
    lastDetectedTranscript,
    lastDetectionTime,
    detectionCount,
    micActive,
    isSupported,
    permissionError,
    recentDetections,
    triggerWakeWordManual
  };
}
