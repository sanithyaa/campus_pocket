import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
// @ts-ignore
import Voice, { SpeechResultsEvent, SpeechErrorEvent } from '@react-native-voice/voice';
// @ts-ignore
import Tts from 'react-native-tts';

// For production, use environment variables and the @google/generative-ai SDK.
const GEMINI_API_KEY = "YOUR_GEMINI_API_KEY";

export default function VoiceAgent() {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [response, setResponse] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    Voice.onSpeechResults = onSpeechResults;
    Voice.onSpeechError = onSpeechError;
    Tts.setDefaultLanguage('en-US');
    
    return () => {
      Voice.destroy().then(Voice.removeAllListeners);
    };
  }, []);

  const onSpeechResults = async (e: SpeechResultsEvent) => {
    if (e.value && e.value.length > 0) {
      const text = e.value[0];
      setTranscript(text);
      setIsListening(false);
      await processWithGemini(text);
    }
  };

  const onSpeechError = (e: SpeechErrorEvent) => {
    console.error(e.error);
    setIsListening(false);
  };

  const toggleListening = async () => {
    if (isListening) {
      await Voice.stop();
      setIsListening(false);
    } else {
      setTranscript('');
      setResponse('');
      setIsListening(true);
      await Voice.start('en-US');
    }
  };

  const processWithGemini = async (query: string) => {
    setIsLoading(true);
    try {
      // Using REST API for simplicity. SDK usage: `const genAI = new GoogleGenerativeAI(API_KEY);`
      const result = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ 
            parts: [{ 
              text: `You are an AI assistant for a Parent Portal app called Campus Pocket. 
              The parent asked: "${query}". 
              Analyze the intent. In a real app, you would use function calling to fetch Supabase data.
              For this MVP, assume the child is doing well, attendance is 90%, and there are no pending fees. Keep the answer under 2 sentences.` 
            }] 
          }]
        })
      });

      const data = await result.json();
      const aiText = data.candidates[0].content.parts[0].text;
      setResponse(aiText);
      
      // Speak the response aloud
      Tts.speak(aiText);
    } catch (error) {
      console.error(error);
      setResponse("Sorry, I had trouble processing that.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Campus Pocket Assistant</Text>
      
      <View style={styles.transcriptBox}>
        <Text style={styles.text}>{transcript || "Tap the microphone and start speaking..."}</Text>
      </View>

      {isLoading && <ActivityIndicator size="large" color="#0000ff" />}

      {response ? (
        <View style={styles.responseBox}>
          <Text style={styles.responseText}>{response}</Text>
        </View>
      ) : null}

      <TouchableOpacity 
        style={[styles.micButton, isListening ? styles.listening : null]} 
        onPress={toggleListening}
      >
        <Text style={styles.micText}>{isListening ? "Stop" : "Speak"}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, alignItems: 'center', backgroundColor: '#f5f5f5', borderRadius: 10 },
  title: { fontSize: 20, fontWeight: 'bold', marginBottom: 20 },
  transcriptBox: { padding: 15, backgroundColor: '#fff', width: '100%', borderRadius: 8, marginBottom: 20 },
  text: { fontSize: 16, color: '#333' },
  responseBox: { padding: 15, backgroundColor: '#e3f2fd', width: '100%', borderRadius: 8, marginBottom: 20 },
  responseText: { fontSize: 16, color: '#1565c0', fontStyle: 'italic' },
  micButton: { backgroundColor: '#4caf50', padding: 20, borderRadius: 50, width: 80, alignItems: 'center', justifyContent: 'center' },
  listening: { backgroundColor: '#f44336' },
  micText: { color: '#fff', fontWeight: 'bold' }
});
