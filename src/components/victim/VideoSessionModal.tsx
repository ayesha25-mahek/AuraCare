import React, { useState, useRef, useEffect } from 'react';
import { 
  Video, 
  VideoOff, 
  Mic, 
  MicOff, 
  PhoneOff, 
  ShieldCheck, 
  AlertTriangle, 
  Sparkles, 
  Send, 
  Info, 
  Activity, 
  Volume2, 
  Lock, 
  Camera,
  RefreshCw,
  X
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiService } from '../../services/api';
import { 
  speechRecognitionInstance, 
  speechSynthesisInstance, 
  isSpeechRecognitionSupported, 
  cleanSpeechTranscript,
  SupportedLanguage 
} from '../../services/speechService';
import { 
  LocalVideoSessionTracker, 
  VisualSignalTelemetry 
} from '../../services/videoSessionService';

interface VideoSessionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const VideoSessionModal: React.FC<VideoSessionModalProps> = ({ isOpen, onClose }) => {
  const { currentUser } = useApp();

  const [hasStarted, setHasStarted] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isVideoMuted, setIsVideoMuted] = useState(false);
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [showMeshOverlay, setShowMeshOverlay] = useState(true);
  const [language, setLanguage] = useState<SupportedLanguage>((currentUser.language as SupportedLanguage) || 'en');

  // Interactive conversation
  const [messages, setMessages] = useState<{ id: string; sender: 'user' | 'aura'; text: string; timestamp: string }[]>([
    {
      id: 'welcome-vid',
      sender: 'aura',
      text: `Hello ${currentUser.name.split(' ')[0]}, I am right here with you. Your video feed is processed 100% locally on your device.`,
      timestamp: new Date().toISOString()
    }
  ]);
  const [inputText, setInputText] = useState('');
  const [isAuraSpeaking, setIsAuraSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [loadingResponse, setLoadingResponse] = useState(false);

  // Live On-Device Visual Telemetry
  const [telemetry, setTelemetry] = useState<VisualSignalTelemetry>({
    faceDetected: false,
    faceCount: 0,
    detectionConfidence: 0,
    eyeLevelAlignment: 'centered',
    visualEngagementScore: 0,
    landmarksCount: 0,
    stabilityIndex: 0,
    blinkRateEstimate: 'normal',
    nonDiagnosticDisclaimer: 'Visual signals are processed strictly on-device in volatile browser memory. Facial telemetry is non-diagnostic and does not determine emotions or mental health status with medical certainty.',
    lastUpdated: new Date().toISOString()
  });

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const trackerRef = useRef<LocalVideoSessionTracker | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Keep streamRef synced
  useEffect(() => {
    streamRef.current = stream;
  }, [stream]);

  // Clean shutdown helper for hardware tracks
  const stopAllMediaTracks = () => {
    if (trackerRef.current) {
      trackerRef.current.stop();
      trackerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => {
        try {
          track.stop();
        } catch (e) {}
      });
      streamRef.current = null;
    }
    setStream(null);
    speechRecognitionInstance.stop();
    speechSynthesisInstance.stop();
  };

  // On unmount or modal close, fully release all hardware tracks
  useEffect(() => {
    return () => {
      stopAllMediaTracks();
    };
  }, []);

  const handleClose = () => {
    stopAllMediaTracks();
    setHasStarted(false);
    onClose();
  };

  const startSession = async () => {
    setCameraError(null);
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user'
        },
        audio: true
      });

      setStream(mediaStream);
      streamRef.current = mediaStream;
      setHasStarted(true);

      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play().catch(() => {});
          
          // Initialize local MediaPipe tracker
          if (videoRef.current) {
            trackerRef.current = new LocalVideoSessionTracker({
              videoElement: videoRef.current,
              canvasElement: canvasRef.current || undefined,
              showLandmarkOverlay: showMeshOverlay,
              onTelemetryUpdate: (t) => {
                setTelemetry(t);
              }
            });
            trackerRef.current.start();
          }
        };
      }

      // Initial voice greeting from AURA
      speakGreeting();
    } catch (err: any) {
      console.warn('[VideoSession] getUserMedia error:', err);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setCameraError('Camera / Microphone permission was denied. Please allow camera and audio access in your browser address bar to start.');
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setCameraError('No camera or microphone device was found on your system.');
      } else {
        setCameraError('Unable to access camera or microphone: ' + (err.message || 'Unknown error'));
      }
    }
  };

  const speakGreeting = () => {
    const greeting = `Hello ${currentUser.name.split(' ')[0]}, I can hear and see that you are connected. How are you feeling right now?`;
    speechSynthesisInstance.speak(greeting, language, {
      onStart: () => setIsAuraSpeaking(true),
      onEnd: () => {
        setIsAuraSpeaking(false);
        startListeningLoop();
      },
      onError: () => {
        setIsAuraSpeaking(false);
        startListeningLoop();
      }
    });
  };

  const startListeningLoop = () => {
    if (isAudioMuted || !isSpeechRecognitionSupported()) return;
    speechRecognitionInstance.start(language, {
      onStart: () => setIsListening(true),
      onResult: (transcript, isFinal) => {
        const cleaned = cleanSpeechTranscript(transcript);
        setInputText(cleaned);
        if (isFinal && cleaned.trim().length > 2) {
          handleSendMessage(cleaned);
        }
      },
      onError: () => setIsListening(false),
      onEnd: () => setIsListening(false)
    });
  };

  const toggleVideoMute = () => {
    if (!stream) return;
    const videoTrack = stream.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.enabled = !videoTrack.enabled;
      setIsVideoMuted(!videoTrack.enabled);
    }
  };

  const toggleAudioMute = () => {
    if (!stream) return;
    const audioTrack = stream.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.enabled = !audioTrack.enabled;
      setIsAudioMuted(!audioTrack.enabled);
      if (!audioTrack.enabled) {
        speechRecognitionInstance.stop();
        setIsListening(false);
      } else {
        startListeningLoop();
      }
    }
  };

  const toggleMeshOverlay = () => {
    const nextVal = !showMeshOverlay;
    setShowMeshOverlay(nextVal);
    if (trackerRef.current) {
      trackerRef.current.setOverlayVisibility(nextVal);
    }
  };

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend || inputText).trim();
    if (!query || loadingResponse) return;

    speechRecognitionInstance.stop();
    setIsListening(false);
    setInputText('');

    const userMsg = {
      id: `user-${Date.now()}`,
      sender: 'user' as const,
      text: query,
      timestamp: new Date().toISOString()
    };

    setMessages(prev => [...prev, userMsg]);
    setLoadingResponse(true);

    try {
      const response = await apiService.sendChatMessage(query, language);
      const auraMsg = {
        id: `aura-${Date.now()}`,
        sender: 'aura' as const,
        text: response.response,
        timestamp: new Date().toISOString()
      };
      setMessages(prev => [...prev, auraMsg]);

      // Speak response
      speechSynthesisInstance.speak(response.response, language, {
        onStart: () => setIsAuraSpeaking(true),
        onEnd: () => {
          setIsAuraSpeaking(false);
          startListeningLoop();
        },
        onError: () => {
          setIsAuraSpeaking(false);
          startListeningLoop();
        }
      });
    } catch (e) {
      const fallback = "I'm right here with you. Take your time, there is no pressure to rush.";
      setMessages(prev => [...prev, {
        id: `aura-${Date.now()}`,
        sender: 'aura',
        text: fallback,
        timestamp: new Date().toISOString()
      }]);
    } finally {
      setLoadingResponse(false);
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loadingResponse]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-3 sm:p-6 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-5xl h-[90vh] max-h-[820px] shadow-2xl flex flex-col overflow-hidden text-white">
        
        {/* Top Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/80">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-blue-600 text-white shadow-xs">
              <Video className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-base text-white">Private Video Session with AURA</h2>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  <Lock className="w-3 h-3" />
                  100% On-Device Telemetry
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Non-diagnostic real-time support • Ephemeral browser stream
              </p>
            </div>
          </div>

          <button
            onClick={handleClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Body */}
        <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          
          {/* Left / Top: Live Camera & Vision Feed (7 cols) */}
          <div className="lg:col-span-7 p-4 sm:p-6 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800 bg-slate-950/60 overflow-y-auto">
            
            {/* Live Video Box */}
            <div className="relative w-full aspect-video bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 shadow-inner flex items-center justify-center">
              {!hasStarted ? (
                <div className="text-center p-6 space-y-4 max-w-md">
                  <div className="w-16 h-16 rounded-2xl bg-blue-600/20 border border-blue-500/30 text-blue-400 flex items-center justify-center mx-auto">
                    <Camera className="w-8 h-8" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">Start Optional Video Session</h3>
                    <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                      Your camera and microphone will only be active during this session. 
                      No video or image frames are ever recorded or uploaded.
                    </p>
                  </div>

                  {cameraError && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs text-left flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{cameraError}</span>
                    </div>
                  )}

                  <button
                    onClick={startSession}
                    className="w-full py-3 px-5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Video className="w-4 h-4" />
                    <span>Start Camera & Audio</span>
                  </button>
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full object-cover -scale-x-100 ${isVideoMuted ? 'opacity-0' : 'opacity-100'}`}
                  />
                  <canvas
                    ref={canvasRef}
                    className="absolute inset-0 w-full h-full object-cover -scale-x-100 pointer-events-none"
                  />

                  {isVideoMuted && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900 text-slate-400">
                      <VideoOff className="w-10 h-10 mb-2" />
                      <span className="text-xs font-semibold">Camera is Turned Off</span>
                    </div>
                  )}

                  {/* Top Feed Overlay Badges */}
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
                    <div className="flex items-center gap-2">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold backdrop-blur-md ${
                        telemetry.faceDetected 
                          ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/40' 
                          : 'bg-amber-950/80 text-amber-300 border border-amber-500/40'
                      }`}>
                        <span className={`w-2 h-2 rounded-full ${telemetry.faceDetected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
                        {telemetry.faceDetected ? `Face Detected (${telemetry.faceCount})` : 'Searching Face...'}
                      </span>
                      {telemetry.faceDetected && (
                        <span className="px-2 py-1 rounded-full text-[10px] font-mono font-semibold bg-slate-900/80 text-slate-300 border border-slate-700 backdrop-blur-md">
                          Conf: {telemetry.detectionConfidence}%
                        </span>
                      )}
                    </div>

                    <button
                      onClick={toggleMeshOverlay}
                      className="pointer-events-auto px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-slate-700 backdrop-blur-md transition-colors"
                    >
                      {showMeshOverlay ? 'Hide Mesh' : 'Show Mesh'}
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Media Controls Bar */}
            {hasStarted && (
              <div className="flex items-center justify-between gap-3 mt-4 pt-4 border-t border-slate-800">
                <div className="flex items-center gap-2">
                  <button
                    onClick={toggleAudioMute}
                    className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                      isAudioMuted 
                        ? 'bg-rose-600/20 border-rose-500/40 text-rose-300' 
                        : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                    }`}
                  >
                    {isAudioMuted ? <MicOff className="w-4 h-4 text-rose-400" /> : <Mic className="w-4 h-4 text-emerald-400" />}
                    <span>{isAudioMuted ? 'Unmute' : 'Mute'}</span>
                  </button>

                  <button
                    onClick={toggleVideoMute}
                    className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                      isVideoMuted 
                        ? 'bg-rose-600/20 border-rose-500/40 text-rose-300' 
                        : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                    }`}
                  >
                    {isVideoMuted ? <VideoOff className="w-4 h-4 text-rose-400" /> : <Video className="w-4 h-4 text-blue-400" />}
                    <span>{isVideoMuted ? 'Turn On' : 'Turn Off'}</span>
                  </button>
                </div>

                <button
                  onClick={handleClose}
                  className="px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-2 shadow-lg transition-colors cursor-pointer"
                >
                  <PhoneOff className="w-4 h-4" />
                  <span>End Session</span>
                </button>
              </div>
            )}

            {/* Visual Signal Telemetry Box */}
            <div className="mt-4 p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-300 flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-blue-400" />
                  Safe Visual Behavioural Signals
                </span>
                <span className="text-[10px] text-slate-500 font-mono">MediaPipe Local</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                <div className="p-2 rounded-lg bg-slate-950 border border-slate-800/80">
                  <span className="text-slate-500 block text-[10px]">Face Presence</span>
                  <span className={`font-bold ${telemetry.faceDetected ? 'text-emerald-400' : 'text-slate-400'}`}>
                    {telemetry.faceDetected ? 'Active (1)' : 'None'}
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-slate-950 border border-slate-800/80">
                  <span className="text-slate-500 block text-[10px]">Alignment</span>
                  <span className="font-semibold text-slate-200 capitalize">
                    {telemetry.eyeLevelAlignment.replace('_', ' ')}
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-slate-950 border border-slate-800/80">
                  <span className="text-slate-500 block text-[10px]">Stability Index</span>
                  <span className="font-bold text-blue-400">
                    {telemetry.stabilityIndex}%
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-slate-950 border border-slate-800/80">
                  <span className="text-slate-500 block text-[10px]">Mesh Points</span>
                  <span className="font-semibold text-slate-300">
                    {telemetry.landmarksCount} pts
                  </span>
                </div>
              </div>

              <p className="text-[10px] text-slate-500 leading-relaxed italic border-t border-slate-800/60 pt-1.5">
                {telemetry.nonDiagnosticDisclaimer}
              </p>
            </div>
          </div>

          {/* Right: Interactive Conversation with AURA (5 cols) */}
          <div className="lg:col-span-5 flex flex-col justify-between bg-slate-900 h-full overflow-hidden">
            
            {/* Message History */}
            <div className="flex-1 p-4 overflow-y-auto space-y-3">
              {messages.map((m) => {
                const isUser = m.sender === 'user';
                return (
                  <div
                    key={m.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`max-w-[85%] rounded-2xl p-3.5 text-xs leading-relaxed ${
                      isUser
                        ? 'bg-blue-600 text-white rounded-br-xs'
                        : 'bg-slate-800 text-slate-100 border border-slate-700/80 rounded-bl-xs'
                    }`}>
                      {!isUser && (
                        <div className="flex items-center gap-1.5 mb-1 text-blue-400 font-bold text-[11px]">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>AURA Support</span>
                        </div>
                      )}
                      <p>{m.text}</p>
                      <span className="text-[9px] text-slate-400 mt-1 block text-right">
                        {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                );
              })}
              {loadingResponse && (
                <div className="flex justify-start">
                  <div className="bg-slate-800 border border-slate-700 rounded-2xl p-3 text-xs text-slate-400 flex items-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-400" />
                    <span>AURA is thinking...</span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input & Voice Controls */}
            <div className="p-4 border-t border-slate-800 bg-slate-950/40 space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                  placeholder={isListening ? "Listening to your voice..." : "Type a message to AURA..."}
                  className="flex-1 bg-slate-900 border border-slate-700 text-xs rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-hidden focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => handleSendMessage()}
                  disabled={!inputText.trim() || loadingResponse}
                  className="p-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${isListening ? 'bg-emerald-400 animate-ping' : isAuraSpeaking ? 'bg-blue-400 animate-pulse' : 'bg-slate-500'}`} />
                  {isListening ? 'Voice mic active' : isAuraSpeaking ? 'AURA is speaking...' : 'Voice ready'}
                </span>
                <span className="font-mono text-[10px] text-slate-500">Groq LLM + Browser STT</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
