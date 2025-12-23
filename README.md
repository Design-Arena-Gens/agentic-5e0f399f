# Live AI Voice Chat – Next.js Demo

This project demonstrates how to build a production-ready, live conversational voice interface with Next.js, streaming large language model responses, and the browser’s Web Speech APIs.

## Key Features

- **Hands-free conversation** – Toggle microphone capture to dictate messages that auto-send when you stop speaking.
- **Real-time AI replies** – Streamed responses appear token-by-token from a serverless Next.js Route Handler that proxies OpenAI.
- **Voice playback** – Replies are read aloud with the Speech Synthesis API and can be muted at any time.
- **Knowledge base hints** – Inline implementation notes that describe the architecture and extension ideas.

## Tech Stack

- Next.js App Router (React 18)
- TypeScript
- OpenAI Chat Completions API for language generation
- Web Speech API (speech recognition + speech synthesis)
- CSS for glassmorphism-inspired UI

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```

2. Provide your OpenAI API key (for local development, use a `.env.local` file):
   ```bash
   echo "OPENAI_API_KEY=sk-..." > .env.local
   ```

3. Run the development server:
   ```bash
   npm run dev
   ```

4. Open http://localhost:3000 to chat with the assistant.

## Deployment

The project is optimized for deployment on Vercel. Set `OPENAI_API_KEY` in the Vercel project settings and run:

```bash
vercel deploy --prod --yes --token $VERCEL_TOKEN --name agentic-5e0f399f
```

Verify the production deployment:

```bash
curl https://agentic-5e0f399f.vercel.app
```

## Customization Ideas

- Swap the OpenAI call in `app/api/chat/route.ts` for an alternative provider or a self-hosted model endpoint.
- Persist transcripts to a database and render conversation history.
- Add WebRTC audio streaming for low-latency collaboration or co-listening.
- Enhance the UI with waveform visualizers or voice selection controls.

---

Build captivating, audio-first AI experiences by combining client-side speech interfaces with scalable serverless AI backends. This repo gives you a launchpad. Customize freely!***
