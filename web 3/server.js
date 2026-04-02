const express = require('express');
const cors = require('cors');
const { Configuration, OpenAIApi } = require('openai');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
if (!OPENAI_API_KEY) {
  console.warn('⚠️  OPENAI_API_KEY is missing in .env');
}

const openai = new OpenAIApi(new Configuration({ apiKey: OPENAI_API_KEY }));

app.get('/', (req, res) => {
  res.json({ status: 'ok', message: 'AI Chat backend running' });
});

app.post('/api/reply', async (req, res) => {
  const { message } = req.body;
  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'message is required' });
  }

  try {
    if (!OPENAI_API_KEY) {
      return res.status(500).json({ reply: 'Server is not configured with OpenAI API key.' });
    }

    const completion = await openai.createChatCompletion({
      model: 'gpt-3.5-turbo',
      messages: [
        { role: 'system', content: 'You are a helpful AI assistant.' },
        { role: 'user', content: message },
      ],
      max_tokens: 220,
      temperature: 0.72,
    });

    const reply = completion.data?.choices?.[0]?.message?.content?.trim() || 'Sorry, I could not generate a response.';
    res.json({ reply });
  } catch (error) {
    console.error('OpenAI error:', error.message || error);
    res.status(500).json({ reply: 'OpenAI request failed, using fallback.' });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`🚀 Server listening on http://localhost:${port}`);
});
