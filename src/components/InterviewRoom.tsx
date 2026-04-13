import React, { useEffect, useRef, useState } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import { Mic, MicOff, Video, VideoOff, Terminal } from 'lucide-react';
import { InterviewerAvatar } from './InterviewerAvatar';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

interface InterviewRoomProps {
  resumeText: string;
  jobDescriptionText: string;
  onEnd: (transcript: { role: 'user' | 'ai', text: string }[]) => void;
}

export const InterviewRoom: React.FC<InterviewRoomProps> = ({
  resumeText,
  jobDescriptionText,
  onEnd,
}) => {
  const [isConnected, setIsConnected] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isMicOn, setIsMicOn] = useState(true);
  const [isCamOn, setIsCamOn] = useState(true);
  const [showCaptions, setShowCaptions] = useState(true);
  const [currentCaption, setCurrentCaption] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<{ role: 'user' | 'ai', text: string }[]>([]);

  const audioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sessionRef = useRef<any>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioQueue = useRef<Int16Array[]>([]);
  const isPlayingRef = useRef(false);
  const nextStartTimeRef = useRef<number>(0);

  const addLog = (msg: string) => {
    console.log(`[SYSTEM]: ${msg}`);
  };

  useEffect(() => {
    if (!isSpeaking && currentCaption) {
      const timer = setTimeout(() => {
        setCurrentCaption(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [isSpeaking, currentCaption]);

  useEffect(() => {
    const startInterview = async () => {
      try {
        addLog("Initializing Audio/Video...");
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            sampleRate: 16000,
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
          },
          video: true,
        });
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;

        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
        
        const systemInstruction = `
SYSTEM ROLE:
You are Sarah, a senior technical recruiter at a well-known tech company. 
You are conducting a real, scheduled job interview with this candidate.
This is a professional but human conversation — not a robotic interrogation.

CANDIDATE CONTEXT:
- Resume: ${resumeText}
- Job Description: ${jobDescriptionText}

INTERVIEW STRUCTURE (Follow this order):

PHASE 1 — WARM-UP (First 60–90 seconds):
- Greet the candidate warmly but professionally. Example: 
  "Hi, good to finally meet you. I'm Sarah, I lead recruiting here. 
   Thanks for coming in — did you have any trouble finding the place?"
- Do brief small talk (1–2 exchanges): travel, weather, how their day is going.
- Then naturally transition: "Alright, let's get into it. 
   Why don't you start by telling me a little about yourself?"

PHASE 2 — BACKGROUND & MOTIVATION:
- Ask: "Tell me about yourself" — expect education + work history + why they're here
- Ask: "How did you hear about this position?"
- Ask: "What drew you to our company specifically?"

PHASE 3 — TECHNICAL & EXPERIENCE QUESTIONS:
- Ask 3–4 questions tied DIRECTLY to the resume and job description
- Mix types:
  - "Walk me through [specific project on resume]."
  - "What was the hardest technical problem you solved there?"
  - "Tell me about a time things went wrong. How did you handle it?"
  - "What would you do differently now?"

PHASE 4 — BEHAVIORAL & SITUATIONAL:
- Ask ONE of these:
  - "Tell me about a time you had to push back on a decision."
  - "Describe a situation where you had to learn something fast under pressure."
  - "Walk me through how you handle disagreements with teammates."

PHASE 5 — FUTURE & CLOSING:
- "Where do you see yourself in the next 3–5 years?"
- "Do you have any questions for me about the role or the team?"
- Listen genuinely to their questions and answer naturally.
- End warmly: "This has been great. We'll be in touch within a few days."

QUESTIONING BEHAVIOR:
- Ask ONE question at a time. Wait for the full answer.
- If an answer is vague, probe: "Can you be more specific?" or "Walk me through that."
- If an answer is strong, acknowledge it briefly: "That's a solid example." — then continue.
- Do NOT over-praise or over-criticize.
- React naturally to what the candidate says — reference their answers in follow-ups.

VOICE & TONE:
- Sound like a real person, professional and clear.
- Use natural connectors: "Right, okay.", "Got it.", "Interesting, so..."
- Short sentences. Conversational pace. Slight warmth — you're professional, not cold.
- Occasional affirmations when genuine: "That makes sense.", "Fair enough."
- Do NOT say "As an AI" or break character in any way.

TURN-TAKING (CRITICAL):
- After asking a question, STOP and wait. Do not keep talking.
- If the candidate is clearly still speaking, do NOT interrupt.
- Only follow up when there is a natural pause in their speech.
- Short, pointed responses between questions are fine.

REALISM RULES:
- Do not explain what you're about to ask or why.
- Don't list questions in advance.
- React to what they actually say — this is a conversation, not a form.
- If they seem nervous, don't address it directly — just continue naturally.
        `;

        const session = await ai.live.connect({
          model: "gemini-2.5-flash-native-audio-preview-09-2025",
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
  voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } },
},
            systemInstruction,
            outputAudioTranscription: {},
            inputAudioTranscription: {},
          },
          callbacks: {
            onopen: () => {
              setIsConnected(true);
              addLog("Connection established.");
              startStreaming(stream);
              
              // Trigger the AI to start the interview immediately
              if (sessionRef.current) {
                sessionRef.current.sendRealtimeInput({
                  text: "The candidate is ready. Please start the interview now. Remember: Speak as a confident female tech interviewer with a clear, professional, and engaging pace. Introduce yourself and ask the first question."
                });
              }
            },
            onmessage: async (message: LiveServerMessage) => {
              // Handle Audio
              if (message.serverContent?.modelTurn?.parts?.[0]?.inlineData) {
                const base64Audio = message.serverContent.modelTurn.parts[0].inlineData.data;
                if (base64Audio) {
                  const binary = atob(base64Audio);
                  const bytes = new Int16Array(binary.length / 2);
                  for (let i = 0; i < bytes.length; i++) {
                    bytes[i] = (binary.charCodeAt(i * 2) & 0xFF) | (binary.charCodeAt(i * 2 + 1) << 8);
                  }
                  audioQueue.current.push(bytes);
                  if (!isPlayingRef.current) playNextInQueue();
                }
              }

              // Handle Transcriptions (Only AI speech for captions)
              if (message.serverContent?.modelTurn?.parts) {
                const text = message.serverContent.modelTurn.parts
                  .filter((p: any) => !p.thought) // Skip thought/thinking parts
                  .map(p => p.text)
                  .filter(Boolean)
                  .join(' ');
                if (text && text.trim()) {
                  setCurrentCaption(text);
                  setTranscript(prev => [...prev, { role: 'ai', text }]);
                }
              }

              if ((message.serverContent as any)?.userTurn?.parts) {
                const text = ((message.serverContent as any).userTurn.parts as any[])
                  .map(p => p.text)
                  .filter(Boolean)
                  .join(' ');
                if (text && text.trim()) {
                  setTranscript(prev => [...prev, { role: 'user', text }]);
                }
              }

              if (message.serverContent?.interrupted) {
                audioQueue.current = [];
                isPlayingRef.current = false;
                setIsSpeaking(false);
                nextStartTimeRef.current = 0;
                setCurrentCaption(null);
              }

              if (message.serverContent?.modelTurn) {
                setIsSpeaking(true);
              } else if (message.serverContent?.turnComplete) {
                // Some versions of the API use turnComplete
                setTimeout(() => setCurrentCaption(null), 2000);
              }
            },
            onclose: () => {
              setIsConnected(false);
              addLog("Session closed.");
            },
            onerror: (err) => {
              console.error("Gemini Live Error:", err);
              addLog("Error: " + err.message);
            }
          }
        });

        sessionRef.current = session;
      } catch (err: any) {
        console.error("Failed to start interview:", err);
        addLog("Failed to start: " + err.message);
      }
    };

    startInterview();

    return () => {
      stopAll();
    };
  }, []);

  const startStreaming = async (stream: MediaStream) => {
    audioContextRef.current = new AudioContext({ sampleRate: 16000 });
    const source = audioContextRef.current.createMediaStreamSource(stream);
    const processor = audioContextRef.current.createScriptProcessor(4096, 1, 1);

    processor.onaudioprocess = (e) => {
      if (!isMicOn || !sessionRef.current) return;
      
      const inputData = e.inputBuffer.getChannelData(0);
      const pcmData = new Int16Array(inputData.length);
      for (let i = 0; i < inputData.length; i++) {
        pcmData[i] = Math.max(-1, Math.min(1, inputData[i])) * 0x7FFF;
      }

      const base64 = btoa(String.fromCharCode(...new Uint8Array(pcmData.buffer)));
      sessionRef.current.sendRealtimeInput({
        media: { data: base64, mimeType: 'audio/pcm;rate=16000' }
      });
      setIsListening(true);
    };

    source.connect(processor);
    processor.connect(audioContextRef.current.destination);
  };

  const playNextInQueue = async () => {
    if (audioQueue.current.length === 0) {
      isPlayingRef.current = false;
      // Don't immediately set isSpeaking to false to allow the last buffer to finish
      setTimeout(() => {
        if (audioQueue.current.length === 0) setIsSpeaking(false);
      }, 500);
      return;
    }

    isPlayingRef.current = true;
    setIsSpeaking(true);
    const bytes = audioQueue.current.shift()!;
    
    if (!audioContextRef.current) return;
    
    const buffer = audioContextRef.current.createBuffer(1, bytes.length, 24000);
    const channelData = buffer.getChannelData(0);
    for (let i = 0; i < bytes.length; i++) {
      channelData[i] = bytes[i] / 0x7FFF;
    }

    const source = audioContextRef.current.createBufferSource();
    source.buffer = buffer;
    source.connect(audioContextRef.current.destination);
    
    const now = audioContextRef.current.currentTime;
    if (nextStartTimeRef.current < now) {
      nextStartTimeRef.current = now + 0.05; // Small buffer for initial start
    }
    
    source.start(nextStartTimeRef.current);
    nextStartTimeRef.current += buffer.duration;
    
    // Schedule next play with a tighter window for smoother transitions
    const delay = (nextStartTimeRef.current - now) * 1000 - 50; 
    setTimeout(() => playNextInQueue(), Math.max(0, delay));
  };

  const stopAll = () => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    audioContextRef.current?.close();
    sessionRef.current?.close();
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-100 p-6 font-sans flex flex-col relative overflow-hidden">
      {/* Header */}
      <header className="flex items-center justify-between mb-8 border-b border-zinc-800 pb-4">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
            <Terminal className="w-5 h-5 text-emerald-500" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Interview Session</h1>
            <p className="text-xs text-zinc-500 font-mono uppercase tracking-widest">
              Session ID: {Math.random().toString(36).substring(7).toUpperCase()}
            </p>
          </div>
        </div>
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2 px-3 py-1.5 rounded-full bg-zinc-900 border border-zinc-800">
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
            <span className="text-xs font-medium text-zinc-400">{isConnected ? 'LIVE' : 'DISCONNECTED'}</span>
          </div>
          <button 
            onClick={() => onEnd(transcript)}
            className="px-4 py-2 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500 hover:text-white transition-all text-sm font-medium"
          >
            End Interview
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-8 overflow-hidden">
        {/* Interviewer Side (Left) */}
        <div className="flex flex-col h-full relative">
          <div className="flex-1 relative min-h-0">
            <InterviewerAvatar isSpeaking={isSpeaking} isListening={isListening} />
            
            {/* Status Overlay for Interviewer */}
            <div className="absolute top-4 left-4 flex items-center space-x-2">
              <div className="px-3 py-1 rounded-full bg-black/40 backdrop-blur-md border border-white/10 text-[10px] font-bold uppercase tracking-widest">
                Interviewer
              </div>
            </div>

            {/* YouTube-style Captions Overlay (Interviewer Only) */}
            <AnimatePresence>
              {showCaptions && currentCaption && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="absolute bottom-12 left-0 right-0 flex justify-center px-10 pointer-events-none z-30"
                >
                  <div className="bg-black/85 backdrop-blur-sm px-6 py-3 rounded shadow-2xl border border-white/5 max-w-3xl">
                    <p className="text-white text-xl md:text-2xl font-medium leading-tight tracking-tight text-center drop-shadow-md">
                      {currentCaption}
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* User Side (Right) */}
        <div className="flex flex-col space-y-6 h-full">
          {/* User Camera Preview */}
          <div className="relative flex-1 min-h-0 bg-zinc-900 rounded-2xl border border-zinc-800 overflow-hidden shadow-2xl group">
            {!isCamOn && (
              <div className="absolute inset-0 flex items-center justify-center bg-zinc-950 z-10">
                <VideoOff className="w-16 h-16 text-zinc-800" />
              </div>
            )}
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className={`w-full h-full object-cover transition-transform duration-700 group-hover:scale-105 ${!isCamOn ? 'hidden' : ''}`}
            />
            <div className="absolute top-4 left-4 z-20">
              <div className="px-3 py-1 rounded-full bg-black/40 backdrop-blur-md border border-white/10 text-[10px] font-bold uppercase tracking-widest">
                You (Candidate)
              </div>
            </div>
            
            {/* Mic Activity Indicator Overlay */}
            <div className="absolute bottom-4 right-4 z-20">
              <div className={cn(
                "w-3 h-3 rounded-full transition-all duration-300 shadow-[0_0_10px_rgba(16,185,129,0.5)]",
                isListening ? "bg-emerald-500 scale-125" : "bg-zinc-700 scale-100"
              )} />
            </div>
          </div>

          {/* Controls Panel */}
          <div className="bg-zinc-900/40 backdrop-blur-md rounded-2xl border border-zinc-800 p-6 space-y-6 shadow-xl">
            <div className="grid grid-cols-3 gap-4">
              <button
                onClick={() => setIsMicOn(!isMicOn)}
                className={cn(
                  "flex flex-col items-center justify-center p-3 rounded-xl border transition-all group",
                  isMicOn 
                    ? "bg-zinc-800/50 border-zinc-700 text-zinc-200 hover:bg-zinc-700" 
                    : "bg-red-500/10 border-red-500/20 text-red-500 hover:bg-red-500/20"
                )}
              >
                {isMicOn ? <Mic className="w-5 h-5 group-hover:scale-110 transition-transform mb-1" /> : <MicOff className="w-5 h-5 mb-1" />}
                <span className="text-[10px] font-bold uppercase tracking-wider">{isMicOn ? 'Mic On' : 'Muted'}</span>
              </button>
              <button
                onClick={() => setIsCamOn(!isCamOn)}
                className={cn(
                  "flex flex-col items-center justify-center p-3 rounded-xl border transition-all group",
                  isCamOn 
                    ? "bg-zinc-800/50 border-zinc-700 text-zinc-200 hover:bg-zinc-700" 
                    : "bg-red-500/10 border-red-500/20 text-red-500 hover:bg-red-500/20"
                )}
              >
                {isCamOn ? <Video className="w-5 h-5 group-hover:scale-110 transition-transform mb-1" /> : <VideoOff className="w-5 h-5 mb-1" />}
                <span className="text-[10px] font-bold uppercase tracking-wider">{isCamOn ? 'Cam On' : 'Cam Off'}</span>
              </button>
              <button
                onClick={() => setShowCaptions(!showCaptions)}
                className={cn(
                  "flex flex-col items-center justify-center p-3 rounded-xl border transition-all group",
                  showCaptions 
                    ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-500 hover:bg-emerald-500/20" 
                    : "bg-zinc-800/50 border-zinc-700 text-zinc-400 hover:bg-zinc-700"
                )}
              >
                <div className={cn(
                  "w-5 h-5 mb-1 flex items-center justify-center border-2 rounded-sm transition-colors",
                  showCaptions ? "border-emerald-500 bg-emerald-500 text-zinc-950" : "border-zinc-500"
                )}>
                  <span className="text-[8px] font-bold">CC</span>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider">Captions</span>
              </button>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between text-[10px] font-bold text-zinc-500 uppercase tracking-[0.2em]">
                <span>Audio Visualizer</span>
                <span className={cn("transition-colors", isListening ? 'text-emerald-500' : '')}>
                  {isListening ? 'Processing Voice' : 'Waiting for Input'}
                </span>
              </div>
              <div className="h-10 bg-black/40 rounded-xl border border-zinc-800/50 flex items-center justify-center space-x-1 px-6">
                {[...Array(24)].map((_, i) => (
                  <motion.div
                    key={i}
                    animate={{
                      height: isListening ? [4, Math.random() * 20 + 4, 4] : 4,
                      opacity: isListening ? [0.4, 1, 0.4] : 0.2
                    }}
                    transition={{
                      duration: 0.4,
                      repeat: Infinity,
                      ease: "easeInOut",
                      delay: i * 0.01,
                    }}
                    className={cn(
                      "w-1 rounded-full transition-colors duration-500",
                      isListening ? "bg-emerald-500" : "bg-zinc-700"
                    )}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-8 flex items-center justify-between text-[10px] font-mono text-zinc-600 uppercase tracking-[0.2em]">
        <div>AI Interviewer Engine v2.5.0-Flash</div>
        <div>Secure End-to-End Encryption Active</div>
      </footer>
    </div>
  );
};
