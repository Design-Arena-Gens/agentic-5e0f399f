import { NextResponse } from 'next/server';
import OpenAI from 'openai';

type IncomingMessage = {
  role: 'user' | 'assistant';
  content: string;
};

const FALLBACK_REPLY =
  "I'm having trouble reaching the language model right now. Please confirm your API key is configured and try again.";

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { messages?: IncomingMessage[] };
    const conversation = body.messages ?? [];

    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json(
        {
          error:
            'OPENAI_API_KEY is not configured on the server. Please add it to your environment variables.'
        },
        { status: 500 }
      );
    }

    const stream = await createStream(conversation);
    return new NextResponse(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store'
      }
    });
  } catch (error) {
    console.error('Chat route error', error);
    return NextResponse.json({ error: 'Failed to process chat request' }, { status: 500 });
  }
}

async function createStream(messages: IncomingMessage[]) {
  const systemPrompt =
    'You are a real-time voice assistant named Echo. ' +
    'Respond with concise, friendly answers that sound natural when spoken aloud. ' +
    'When relevant, surface implementation tips for building live AI voice interfaces.';

  const client = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
  });

  const response = await client.chat.completions.create({
    model: 'gpt-4o-mini',
    temperature: 0.8,
    presence_penalty: 0.4,
    frequency_penalty: 0.1,
    messages: [
      {
        role: 'system',
        content: systemPrompt
      },
      ...messages.map((message) => ({
        role: message.role,
        content: message.content
      }))
    ],
    stream: true
  });

  const encoder = new TextEncoder();
  const iterator = response[Symbol.asyncIterator]();

  return new ReadableStream({
    async pull(controller) {
      try {
        const { value, done } = await iterator.next();
        if (done) {
          controller.close();
          return;
        }

        const delta = value.choices[0]?.delta?.content ?? '';
        if (delta) {
          controller.enqueue(encoder.encode(delta));
        }
      } catch (error) {
        console.error('Streaming error', error);
        controller.enqueue(encoder.encode(FALLBACK_REPLY));
        controller.close();
      }
    },
    async cancel() {
      await iterator.return?.();
    }
  });
}
