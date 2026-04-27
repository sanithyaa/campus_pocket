import { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Loader2, Sparkles } from 'lucide-react';
import { GoogleGenerativeAI } from '@google/generative-ai';

// Replace with actual API key or fetch from backend for security
const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || "YOUR_GEMINI_API_KEY";

interface VoiceAgentProps {
  contextData: any;
}

export default function VoiceAgent({ contextData }: VoiceAgentProps) {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  
  const [transcript, setTranscript] = useState('');
  const [response, setResponse] = useState('');
  
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    // Check browser support for SpeechRecognition
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = 'en-US';

      rec.onresult = (event: any) => {
        const text = event.results[0][0].transcript;
        setTranscript(text);
        setIsListening(false);
        processWithGemini(text);
      };

      rec.onerror = (event: any) => {
        console.error('Speech recognition error', event.error);
        setIsListening(false);
        setIsLoading(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
    }
  }, []);

  const toggleListening = () => {
    // Stop any ongoing speech
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
    
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    } else {
      setTranscript('');
      setResponse('');
      setIsListening(true);
      recognitionRef.current?.start();
    }
  };

  const processWithGemini = async (query: string) => {
    setIsLoading(true);
    try {
      if (GEMINI_API_KEY === "YOUR_GEMINI_API_KEY") {
        setTimeout(() => {
          const mockAnswer = `Looking at Johnny's data, his attendance is ${contextData.attendanceRate}. He has a pending fee of $${contextData.fees.pending}.`;
          setResponse(mockAnswer);
          setIsLoading(false);
          speakResponse(mockAnswer);
        }, 1500);
        return;
      }

      const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
      const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
      
      const prompt = `
        You are 'Aida', the Campus Pocket AI Counselor for a parent. You have a friendly, warm, and professional persona.
        The parent is asking a question about their child via voice.
        
        CHILD DATA CONTEXT:
        Name: ${contextData.studentName}
        Attendance Rate: ${contextData.attendanceRate}
        Overall Grade: ${contextData.overallGrade}
        Teacher Note: ${contextData.teacherNote}
        Pending Fees: $${contextData.fees.pending} (${contextData.fees.pendingReason})
        Paid Fees: $${contextData.fees.paid} (${contextData.fees.paidReason})

        PARENT'S VOICE QUERY: "${query}"

        Analyze the parent's intent and answer their question naturally based ONLY on the provided context. 
        Keep your answer very conversational, friendly, and extremely concise (maximum 2 sentences) because it will be spoken out loud via text-to-speech. Do not use markdown formatting.
      `;

      const result = await model.generateContent(prompt);
      const text = result.response.text();
      
      setResponse(text);
      speakResponse(text);
    } catch (error) {
      console.error(error);
      setResponse("Sorry, I had trouble processing that request.");
      setIsLoading(false);
    }
  };

  const speakResponse = (text: string) => {
    setIsLoading(false);
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      
      window.speechSynthesis.speak(utterance);
    } else {
      setIsSpeaking(true);
      setTimeout(() => setIsSpeaking(false), 3000); // Mock speaking state
    }
  };

  const vtuberStateClass = isSpeaking ? 'speaking' : isListening ? 'listening' : '';

  return (
    <div className="glass-panel ai-glow-card" style={{ padding: '32px', textAlign: 'center', marginTop: '32px' }}>
      <h2 style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', color: 'var(--accent-purple)', marginBottom: '8px' }}>
        <Sparkles size={24} /> Virtual Counselor Aida
      </h2>
      <p style={{ color: 'var(--text-muted)', marginBottom: '40px', fontSize: '1.1rem' }}>
        Tap the microphone below to talk to Aida about Johnny's academic progress.
      </p>
      
      <div style={{ marginBottom: '60px', position: 'relative' }}>
        {/* VTuber Avatar Container */}
        <div className={`vtuber-container ${vtuberStateClass}`}>
          <img src="/avatar.png" alt="AI Counselor Aida" className="vtuber-avatar" />
          
          {/* Audio Waves (Only visible when speaking) */}
          {isSpeaking && (
            <div className="vtuber-waves">
              <div className="voice-wave"></div>
              <div className="voice-wave"></div>
              <div className="voice-wave"></div>
              <div className="voice-wave"></div>
              <div className="voice-wave"></div>
            </div>
          )}
        </div>
      </div>

      <div style={{ minHeight: '80px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', marginBottom: '24px' }}>
        {isLoading ? (
          <Loader2 size={32} className="animate-pulse-danger" style={{ animation: 'spin 1s linear infinite', color: 'var(--accent-purple)' }} />
        ) : (
          <>
            {transcript && <p style={{ fontStyle: 'italic', color: 'var(--text-muted)', fontSize: '1.1rem', margin: '0 0 12px 0' }}>"{transcript}"</p>}
            {response && <p style={{ color: 'var(--text-main)', fontWeight: 500, fontSize: '1.2rem', margin: 0, lineHeight: 1.5 }}>{response}</p>}
          </>
        )}
      </div>

      <button 
        onClick={toggleListening}
        className="btn-primary"
        style={{ 
          margin: '0 auto', 
          backgroundColor: isListening ? 'var(--accent-danger)' : 'var(--primary)',
          borderRadius: '50%',
          width: '64px',
          height: '64px',
          boxShadow: isListening ? '0 0 0 10px rgba(239, 68, 68, 0.2)' : '0 4px 12px rgba(30, 58, 138, 0.3)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'all 0.3s ease',
          border: 'none',
          cursor: 'pointer'
        }}
      >
        {isListening ? <MicOff size={28} color="white" /> : <Mic size={28} color="white" />}
      </button>
      
      {isListening && (
        <p style={{ color: 'var(--accent-danger)', marginTop: '16px', fontWeight: 600, animation: 'pulse 2s infinite' }}>
          Listening...
        </p>
      )}
    </div>
  );
}
