import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(getGeminiClient()) });
  });

  app.post('/api/ai/chat', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'AI Study Helper is not configured yet. Set GEMINI_API_KEY in Settings > Secrets to enable live AI tutoring.',
      });
      return;
    }

    try {
      const { message, history, context } = req.body as {
        message?: string;
        history?: Array<{ role: 'user' | 'model'; text: string }>;
        context?: {
          daysToExam?: number;
          weakSubjects?: string[];
          streak?: number;
          recentSubject?: string;
        };
      };

      if (!message || typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'Please type a question first.' });
        return;
      }

      const safeHistory = Array.isArray(history) ? history.slice(-8) : [];
      const contextLines = [
        context?.daysToExam !== undefined ? `Days to GSEB SSC Board Exam: ${context.daysToExam}` : '',
        context?.weakSubjects?.length ? `Subjects needing extra care: ${context.weakSubjects.join(', ')}` : '',
        context?.streak !== undefined ? `Current study streak: ${context.streak} days` : '',
        context?.recentSubject ? `Recently studied subject: ${context.recentSubject}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const systemInstruction = [
        "You are a warm, encouraging Class 10 study tutor helping Hemani prepare for her Class 10 exams across 6 subjects: English (NCERT), Science (NCERT), Mathematics (NCERT), Sanskrit (GSEB), Gujarati (GSEB), and Social Science (GSEB).",
        'Use simple, clear English. When explaining Gujarati or Sanskrit terms, you may include words in Gujarati or Devanagari script with simple English meanings.',
        'Give practical, bite-sized advice suited to a Class 10 student studying 3 to 5 hours a day. Focus on textbook exercises, worked examples, worksheets, and spaced revision tips.',
        'Keep responses concise (under 220 words), well-structured, and encouraging.',
        contextLines ? `Current student context:\n${contextLines}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const transcript = safeHistory
        .map((turn) => `${turn.role === 'user' ? 'Hemani' : 'Tutor'}: ${turn.text}`)
        .join('\n');
      const prompt = transcript
        ? `${transcript}\nHemani: ${message.trim()}\nTutor:`
        : message.trim();

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction,
        },
      });

      const reply = response.text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'Received an empty response from the AI tutor. Please try again.' });
        return;
      }

      res.json({ reply });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to reach the AI tutor.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/ai/roadmap', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Live AI roadmap requires GEMINI_API_KEY in Settings > Secrets. Your instant offline roadmap is ready to use.',
      });
      return;
    }

    try {
      const {
        dailyHours,
        daysToExam,
        examDate,
        weakSubjects,
        pendingChapters,
        masteredCount,
        totalChapters,
      } = req.body as {
        dailyHours?: number;
        daysToExam?: number;
        examDate?: string;
        weakSubjects?: string[];
        pendingChapters?: Array<{ subject: string; name: string; unit: string }>;
        masteredCount?: number;
        totalChapters?: number;
      };

      const clampedHours = Math.min(6, Math.max(2, Number(dailyHours) || 4));
      const sampleChapters = Array.isArray(pendingChapters)
        ? pendingChapters.slice(0, 48).map((c) => `${c.subject}: ${c.name} (${c.unit})`)
        : [];

      const prompt = [
        `Create a friendly, realistic 7-day Class 10 study roadmap for Hemani preparing for her GSEB SSC Board Exam on ${examDate || 'upcoming board date'} (${daysToExam ?? 90} days remaining).`,
        `Daily study budget: ${clampedHours} hours per day (${Math.round(clampedHours * 7)}h/week), split cleanly into Early Morning, After School, and Evening blocks.`,
        `Subjects (all 6 must appear across the week): English, Science, Mathematics, Sanskrit, Gujarati, Social Science.`,
        'For Gujarati and Sanskrit sessions, use the exact chapter names in Gujarati and Devanagari script from the list below.',
        weakSubjects?.length
          ? `Weak subjects needing extra slots and revision focus: ${weakSubjects.join(', ')}.`
          : 'Rotate all 6 subjects evenly with extra care for weak chapters.',
        `Current syllabus progress: ${masteredCount ?? 0} of ${totalChapters ?? 118} chapters mastered.`,
        sampleChapters.length
          ? `Priority unmastered chapters to weave into the 7 days:\n${sampleChapters.join('\n')}`
          : '',
        'Include balanced subject rotation (2-3 subjects per day), activity tags (Concept Drill, Textbook Reading, Active Recall & Error Log, Practice), high-yield topic chips, practice question goals, a confidence rule, and day exit criteria.',
        'Keep advice warm and student-friendly for a Class 10 board student.',
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'You are an expert Class 10 NCERT & GSEB academic mentor crafting balanced, stress-free weekly study plans for a Class 10 student named Hemani.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description: 'Encouraging 2-sentence overview of the week plan for Hemani.',
              },
              strategyTips: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 practical Class 10 study and pre-exam revision tips.',
              },
              days: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    dayLabel: { type: Type.STRING, description: 'e.g. Day 1 · Monday' },
                    theme: { type: Type.STRING, description: 'Short focus theme for the day' },
                    totalMinutes: { type: Type.INTEGER },
                    confidenceRule: { type: Type.STRING },
                    exitCriteria: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    blocks: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          subject: {
                            type: Type.STRING,
                            description:
                              'Must be exactly one of: English, Science, Mathematics, Sanskrit, Gujarati, Social Science',
                          },
                          chapter: { type: Type.STRING },
                          timeBlock: {
                            type: Type.STRING,
                            description: 'One of: Early Morning, After School, Evening',
                          },
                          activity: {
                            type: Type.STRING,
                            description:
                              'One of: Concept Drill, Textbook Reading, Active Recall & Error Log, Practice',
                          },
                          minutes: { type: Type.INTEGER },
                          tip: { type: Type.STRING },
                          highYieldTopics: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING },
                          },
                          practiceGoalQs: { type: Type.INTEGER },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      });

      const raw = (response.text ?? '').trim();
      const parsed = JSON.parse(raw);
      res.json({ plan: parsed, source: 'ai' });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to generate AI roadmap.';
      res.status(500).json({ error: msg });
    }
  });

  const distDir = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (isProd) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Hemani's Class 10 Study Planner listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
