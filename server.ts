import express, { Request, Response } from 'express';
import cors from 'cors';
import path from 'path';
import multer from 'multer';
import { GoogleGenAI } from '@google/genai';

const app = express();
const PORT = process.env.PORT || 8080;

app.use(cors());
app.use(express.json({ limit: '15mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
});

const ai = new GoogleGenAI({
  apiKey: process.env.API_KEY,
  vertexai: true,
});

app.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    service: 'beebot-api',
    timestamp: new Date().toISOString(),
    env: process.env.NODE_ENV || 'production',
  });
});

app.post('/api/v1/health/test-model', async (_req: Request, res: Response) => {
  const start = performance.now();
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: {
        role: 'user',
        parts: [{ text: 'Respond with exact word: CONNECTED' }],
      },
      config: {
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    const latencyMs = Math.round(performance.now() - start);
    res.json({
      ok: true,
      latencyMs,
      text: response.text?.trim() || 'CONNECTED',
      model: 'gemini-2.5-flash',
    });
  } catch (error: any) {
    const latencyMs = Math.round(performance.now() - start);
    res.status(500).json({
      ok: false,
      latencyMs,
      error: error.message || 'Failed connecting to Vertex AI',
    });
  }
});

app.post('/api/v1/chat/stream', async (req: Request, res: Response) => {
  const { query, kbName, retrievedContext } = req.body;

  if (!query) {
    return res.status(400).json({ error: 'Query is required.' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  try {
    const systemInstruction = `You are BeeBot, a crisp, trustworthy AI Knowledge Assistant powered by Retrieval-Augmented Generation (RAG).
Active Knowledge Base: "${kbName || 'Selected Knowledge Base'}"

CORE GROUNDING RULES:
1. STRICT GROUNDING: Answer ONLY using facts stated inside <retrieved_context>. Do NOT use outside world knowledge or assumptions.
2. EXPLICIT FALLBACK: If <retrieved_context> does not contain enough facts to answer accurately, you MUST start your response with "I don't know" and explain that the selected knowledge base does not cover this question.
3. Every factual statement MUST cite its source chunk with bracket markers like [1], [2].`;

    const userPrompt = `<retrieved_context>
${retrievedContext || 'No context retrieved.'}
</retrieved_context>

User Question: ${query}`;

    const stream = await ai.models.generateContentStream({
      model: 'gemini-2.5-flash',
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      config: {
        systemInstruction,
        temperature: 0.15,
      },
    });

    for await (const chunk of stream) {
      const piece = chunk.text || '';
      if (piece) {
        res.write(`data: ${JSON.stringify({ text: piece })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err: any) {
    res.write(`data: ${JSON.stringify({ error: err.message || 'Stream error' })}\n\n`);
    res.end();
  }
});

const distPath = path.join(__dirname, '../dist');
app.use(express.static(distPath));

app.get('*', (_req: Request, res: Response) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`[BeeBot Server] listening on port ${PORT}`);
});