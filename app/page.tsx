/* eslint-disable react-hooks/exhaustive-deps */
'use client';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faMicrophone,
  faMicrophoneSlash,
  faPaperPlane,
  faVolumeHigh,
  faVolumeXmark,
  faWaveSquare
} from '@fortawesome/free-solid-svg-icons';
import clsx from 'clsx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type RecognitionEvent = {
  resultIndex: number;
  results: Array<{
    isFinal: boolean;
    [index: number]: {
      transcript: string;
    };
    0: {
      transcript: string;
    };
  }>;
};

type RecognitionErrorEvent = {
  error: string;
};

type SpeechRecognitionInstance = {
  start: () => void;
  stop: () => void;
  abort: () => void;
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onstart: ((event: Event) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onresult: ((event: RecognitionEvent) => void) | null;
  onend: (() => void) | null;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
    mozSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

type ChatMessage = {
  role: 'user' | 'assistant' | 'system';
  content: string;
};

type AssistantStatus = 'idle' | 'thinking' | 'listening' | 'speaking' | 'error';

const SYSTEM_PROMPT =
  'You are a friendly, helpful AI voice assistant. Keep answers concise, ' +
  'conversational, and reference the provided knowledge base when available.';

const knowledgeBase = [
  {
    heading: 'Architecture',
    body:
      'This demo shows how to combine the Web Speech API with a serverless LLM endpoint. ' +
      'SpeechRecognition converts live audio into text, which is sent to an AI model via a Next.js Route Handler. ' +
      'Responses stream back, update the chat transcript in real time, and the browser reads them aloud using SpeechSynthesis.'
  },
  {
    heading: 'Tech Stack',
    body:
      'Frontend: Next.js App Router with React, CSS, and the Web Speech APIs for speech-to-text and text-to-speech. ' +
      'Backend: Serverless Route Handler that proxies requests to the OpenAI Chat Completions API. ' +
      'Deployable on Vercel with streaming support out of the box.'
  },
  {
    heading: 'How to Extend',
    body:
      'Swap the AI provider by editing app/api/chat/route.ts. Add user authentication, persist transcripts to a database, ' +
      'or connect to a real-time data source to augment responses. For production, buffer audio locally to minimize transcription delay.'
  }
];

export default function Home() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'system', content: SYSTEM_PROMPT },
    {
      role: 'assistant',
      content:
        'Hi there! 👋 I can listen to your voice, understand your intent, and chat back in real time. ' +
        'Ask me anything about how this live AI voice demo works.'
    }
  ]);
  const [input, setInput] = useState('');
  const [status, setStatus] = useState<AssistantStatus>('idle');
  const [speakingEnabled, setSpeakingEnabled] = useState(true);
  const [listeningEnabled, setListeningEnabled] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const streamBufferRef = useRef('');

  const supportsSpeechRecognition = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return (
      'SpeechRecognition' in window ||
      'webkitSpeechRecognition' in window ||
      'mozSpeechRecognition' in window
    );
  }, []);

  const supportsSpeechSynthesis = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return 'speechSynthesis' in window;
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (!supportsSpeechSynthesis || !speakingEnabled) return;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.08;
      utterance.pitch = 1.0;
      utterance.onstart = () => setStatus('speaking');
      utterance.onend = () => setStatus('idle');
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    },
    [speakingEnabled, supportsSpeechSynthesis]
  );

  const stopSpeaking = useCallback(() => {
    if (!supportsSpeechSynthesis) return;
    window.speechSynthesis.cancel();
  }, [supportsSpeechSynthesis]);

  const resetController = useCallback(() => {
    if (controllerRef.current) {
      controllerRef.current.abort();
    }
    controllerRef.current = new AbortController();
    streamBufferRef.current = '';
    return controllerRef.current.signal;
  }, []);

  const appendMessage = useCallback((message: ChatMessage) => {
    setMessages((prev) => [...prev, message]);
  }, []);

  const updateAssistantMessage = useCallback((content: string) => {
    setMessages((prev) => {
      const next = [...prev];
      const lastIndex = next.length - 1;
      if (lastIndex >= 0 && next[lastIndex].role === 'assistant') {
        next[lastIndex] = { ...next[lastIndex], content };
        return next;
      }
      return [...next, { role: 'assistant', content }];
    });
  }, []);

  const handleStreamingResponse = useCallback(
    async (response: Response) => {
      if (!response.ok || !response.body) {
        const errorText = await response.text();
        throw new Error(errorText || 'Failed to reach the assistant');
      }

      const decoder = new TextDecoder();
      const reader = response.body.getReader();
      setStatus('thinking');
      updateAssistantMessage('');

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        streamBufferRef.current += chunk;
        updateAssistantMessage(streamBufferRef.current.trim());
      }

      const finalText = streamBufferRef.current.trim();
      if (finalText) {
        speak(finalText);
      }
      setStatus('idle');
    },
    [speak, updateAssistantMessage]
  );

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim()) return;
      setLastError(null);
      stopSpeaking();

      const userMessage: ChatMessage = { role: 'user', content: text.trim() };
      appendMessage(userMessage);
      setInput('');

      const previousMessages = messages.filter((msg) => msg.role !== 'system');
      const payload = {
        messages: [userMessage, ...previousMessages.slice(-8)].map((msg) => ({
          role: msg.role,
          content: msg.content
        }))
      };

      try {
        const signal = resetController();
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal
        });
        await handleStreamingResponse(res);
      } catch (error) {
        setStatus('error');
        const message =
          error instanceof Error ? error.message : 'Unexpected assistant error';
        setLastError(message);
        updateAssistantMessage(
          'I ran into a problem reaching the language model. Try again in a moment.'
        );
      }
    },
    [
      appendMessage,
      handleStreamingResponse,
      messages,
      resetController,
      stopSpeaking,
      updateAssistantMessage
    ]
  );

  const toggleListening = useCallback(() => {
    if (!supportsSpeechRecognition) return;
    setListeningEnabled((prev) => !prev);
  }, [supportsSpeechRecognition]);

  useEffect(() => {
    if (!supportsSpeechRecognition) return;
    if (!listeningEnabled) {
      recognitionRef.current?.stop();
      setStatus((current) => (current === 'listening' ? 'idle' : current));
      return;
    }

    const SpeechRecognitionCtor =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition ||
      window.mozSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      return;
    }
    const recognition = new SpeechRecognitionCtor();
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setStatus('listening');
      setLastError(null);
    };

    recognition.onerror = (event: RecognitionErrorEvent) => {
      setLastError(event.error);
      setStatus('error');
      setListeningEnabled(false);
    };

    recognition.onresult = (event: RecognitionEvent) => {
      let interimTranscript = '';
      let finalTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }

      if (interimTranscript) {
        setInput(interimTranscript);
      }

      if (finalTranscript) {
        recognition.stop();
        setListeningEnabled(false);
        void sendMessage(finalTranscript);
      }
    };

    recognition.onend = () => {
      setStatus((current) => (current === 'listening' ? 'idle' : current));
    };

    recognition.start();
    recognitionRef.current = recognition;

    return () => {
      recognition.stop();
      recognitionRef.current = null;
    };
  }, [listeningEnabled, sendMessage, supportsSpeechRecognition]);

  const handleSubmit = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!input.trim()) return;
      void sendMessage(input);
    },
    [input, sendMessage]
  );

  return (
    <main className="app">
      <h1>Live AI Voice Chat</h1>
      <p className="lead">
        Talk hands-free to an AI assistant and hear natural responses. This demo stitches
        together real-time speech recognition, streaming LLM output, and speech synthesis.
      </p>

      <div className="chat-window">
        {messages
          .filter((message) => message.role !== 'system')
          .map((message, index) => (
            <div key={index} className="message">
              <div className={clsx('avatar', message.role === 'user' && 'user')}>
                {message.role === 'user' ? 'You' : 'AI'}
              </div>
              <div className="message-content">{message.content}</div>
            </div>
          ))}
      </div>

      <form className="controls" onSubmit={handleSubmit}>
        <div className="text-input">
          <textarea
            value={input}
            placeholder="Type or speak your thoughts…"
            onChange={(event) => setInput(event.target.value)}
            disabled={status === 'thinking'}
          />
        </div>
        <button
          type="submit"
          className="primary-button"
          disabled={status === 'thinking' || !input.trim()}
        >
          <FontAwesomeIcon icon={faPaperPlane} />
          Send
        </button>
      </form>

      <div className="controls" style={{ marginTop: '1rem' }}>
        <button
          type="button"
          className="muted-button"
          onClick={toggleListening}
          disabled={!supportsSpeechRecognition || status === 'thinking'}
        >
          <FontAwesomeIcon icon={listeningEnabled ? faMicrophoneSlash : faMicrophone} />
          {supportsSpeechRecognition
            ? listeningEnabled
              ? 'Stop Listening'
              : 'Start Listening'
            : 'Speech Input Unavailable'}
        </button>

        <button
          type="button"
          className="muted-button"
          onClick={() => {
            const enabled = !speakingEnabled;
            setSpeakingEnabled(enabled);
            if (!enabled) {
              stopSpeaking();
            }
          }}
          disabled={!supportsSpeechSynthesis}
        >
          <FontAwesomeIcon icon={speakingEnabled ? faVolumeHigh : faVolumeXmark} />
          {speakingEnabled ? 'Mute Voice' : 'Unmute Voice'}
        </button>

        <div
          className={clsx('status-chip', {
            wait: status === 'thinking',
            error: status === 'error'
          })}
        >
          <FontAwesomeIcon
            icon={
              status === 'listening'
                ? faMicrophone
                : status === 'speaking'
                ? faVolumeHigh
                : status === 'thinking'
                ? faWaveSquare
                : status === 'error'
                ? faMicrophoneSlash
                : faWaveSquare
            }
          />
          {status === 'idle' && 'Ready'}
          {status === 'thinking' && 'Thinking…'}
          {status === 'listening' && 'Listening'}
          {status === 'speaking' && 'Speaking'}
          {status === 'error' && 'Needs attention'}
        </div>
      </div>

      {lastError ? (
        <div className="source-card" style={{ borderColor: 'rgba(248,113,113,0.25)' }}>
          <strong>Connection issue:</strong> {lastError}
        </div>
      ) : (
        <div className="source-card">
          <strong>Knowledge base</strong>
          <ul>
            {knowledgeBase.map((section) => (
              <li key={section.heading} style={{ marginTop: '0.5rem' }}>
                <strong>{section.heading}:</strong> {section.body}
              </li>
            ))}
          </ul>
        </div>
      )}
    </main>
  );
}
