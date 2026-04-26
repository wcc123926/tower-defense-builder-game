const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3001;

app.use(cors());
app.use(bodyParser.json());

const DATA_DIR = path.join(__dirname, 'data');
const LEVELS_FILE = path.join(DATA_DIR, 'levels.json');
const RESULTS_FILE = path.join(DATA_DIR, 'results.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

if (!fs.existsSync(RESULTS_FILE)) {
  fs.writeFileSync(RESULTS_FILE, JSON.stringify(null, null, 2));
}

function getLevelData() {
  if (fs.existsSync(LEVELS_FILE)) {
    const data = fs.readFileSync(LEVELS_FILE, 'utf-8');
    return JSON.parse(data);
  }
  return [];
}

function getLatestResult() {
  if (fs.existsSync(RESULTS_FILE)) {
    const data = fs.readFileSync(RESULTS_FILE, 'utf-8');
    return JSON.parse(data);
  }
  return null;
}

function saveResult(result) {
  fs.writeFileSync(RESULTS_FILE, JSON.stringify(result, null, 2));
}

app.get('/api/levels', (req, res) => {
  const levels = getLevelData();
  res.json(levels);
});

app.get('/api/levels/:id', (req, res) => {
  const levels = getLevelData();
  const level = levels.find(l => l.id === req.params.id);
  
  if (!level) {
    return res.status(404).json({ error: 'Level not found' });
  }
  
  res.json(level);
});

app.get('/api/results/latest', (req, res) => {
  const result = getLatestResult();
  res.json(result);
});

app.post('/api/results', (req, res) => {
  const { levelId, levelName, won, goldEarned, wavesCompleted, monstersKilled, playTime } = req.body;
  
  const result = {
    id: Date.now().toString(),
    levelId,
    levelName,
    won,
    goldEarned,
    wavesCompleted,
    monstersKilled,
    playTime,
    playedAt: new Date().toISOString()
  };
  
  saveResult(result);
  res.json(result);
});

app.listen(PORT, () => {
  console.log(`Tower Defense Server running on http://localhost:${PORT}`);
});
