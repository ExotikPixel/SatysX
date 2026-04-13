const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// Your Twitter credentials - store these as Railway environment variables
const BEARER_TOKEN = process.env.TWITTER_BEARER_TOKEN || 'AAAAAAAAAAAAAAAAAAAAAKTy8wEAAAAAKu9kcQt9HAzUY%2F6RQa%2BOi%2FfOF2Q%3DRqugmpew8hPiYtY3lwcoRLXdbi2hVhGtWTy7KD8q3ZJvNhmhVM';

app.use(cors()); // Allow requests from your frontend
app.use(express.json());

// Cache tweets for 5 minutes to avoid rate limits
let cache = { data: null, timestamp: 0 };
const CACHE_TTL = 5 * 60 * 1000;

app.get('/api/saty-feed', async (req, res) => {
  try {
    // Return cached data if fresh
    if (cache.data && Date.now() - cache.timestamp < CACHE_TTL) {
      return res.json({ ...cache.data, cached: true });
    }

    // Step 1: Get Saty's user ID
    const userRes = await fetch(
      'https://api.twitter.com/2/users/by/username/satymahajan?user.fields=profile_image_url,description,public_metrics',
      { headers: { 'Authorization': `Bearer ${BEARER_TOKEN}` } }
    );

    if (!userRes.ok) {
      const err = await userRes.json();
      return res.status(userRes.status).json({ error: 'Twitter API error', details: err });
    }

    const userData = await userRes.json();
    const userId = userData.data.id;

    // Step 2: Fetch latest tweets
    const tweetsRes = await fetch(
      `https://api.twitter.com/2/users/${userId}/tweets?max_results=20&tweet.fields=created_at,public_metrics,entities&exclude=retweets`,
      { headers: { 'Authorization': `Bearer ${BEARER_TOKEN}` } }
    );

    if (!tweetsRes.ok) {
      const err = await tweetsRes.json();
      return res.status(tweetsRes.status).json({ error: 'Tweets fetch failed', details: err });
    }

    const tweetsData = await tweetsRes.json();

    const result = {
      user: userData.data,
      tweets: tweetsData.data || [],
      cached: false,
      fetchedAt: new Date().toISOString()
    };

    // Store in cache
    cache = { data: result, timestamp: Date.now() };

    res.json(result);

  } catch (err) {
    console.error('Proxy error:', err);
    res.status(500).json({ error: 'Server error', message: err.message });
  }
});

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => console.log(`Saty proxy running on port ${PORT}`));
