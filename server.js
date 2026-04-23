/**
 * PathForge Backend Server
 * Express + MongoDB (Mongoose) + JWT Auth
 *
 * Run:
 *   npm install
 *   node server.js   (or: nodemon server.js for dev)
 *
 * Requires: .env with MONGO_URI and JWT_SECRET
 */

const express  = require('express');
const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');
const jwt      = require('jsonwebtoken');
const cors     = require('cors');
require('dotenv').config();

const app  = express();
const PORT = process.env.PORT || 5000;

// ─────────────────────────────────────────────
// MIDDLEWARE
// ─────────────────────────────────────────────
app.use(cors({ origin: '*' }));          // Restrict in production
app.use(express.json());
app.use(express.static(__dirname));      // Serve PathForge-Enhanced.html

// ─────────────────────────────────────────────
// DATABASE CONNECTION
// ─────────────────────────────────────────────
mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser:    true,
  useUnifiedTopology: true,
})
.then(() => console.log('✅  MongoDB connected'))
.catch(err => console.error('❌  MongoDB connection error:', err.message));

// ─────────────────────────────────────────────
// MONGOOSE SCHEMAS & MODELS
// ─────────────────────────────────────────────

// User Schema
const userSchema = new mongoose.Schema({
  name:      { type: String, required: true, trim: true },
  email:     { type: String, required: true, unique: true, lowercase: true },
  password:  { type: String, required: true },
  role:      { type: String, enum: ['student', 'mentor', 'admin'], default: 'student' },
  branch:    { type: String, default: '' },
  year:      { type: Number, default: 1 },
  domain:    { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
});

// Student Progress Schema
const progressSchema = new mongoose.Schema({
  userId:       { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  roadmapId:    { type: String, default: '' },
  skillsDone:   [String],
  skillsDoing:  [String],
  completionPct:{ type: Number, default: 0 },
  sessionsCount:{ type: Number, default: 0 },
  updatedAt:    { type: Date, default: Date.now },
});

// Mentor Schema
const mentorSchema = new mongoose.Schema({
  userId:    { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  company:   String,
  role:      String,
  experience:Number,
  tags:      [String],
  rating:    { type: Number, default: 5 },
  sessions:  { type: Number, default: 0 },
  available: { type: Boolean, default: true },
});

// Mentor Request Schema
const requestSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  mentorId:  { type: mongoose.Schema.Types.ObjectId, ref: 'Mentor' },
  message:   String,
  status:    { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'pending' },
  createdAt: { type: Date, default: Date.now },
});

const User    = mongoose.model('User',    userSchema);
const Progress= mongoose.model('Progress',progressSchema);
const Mentor  = mongoose.model('Mentor',  mentorSchema);
const Request = mongoose.model('Request', requestSchema);

// ─────────────────────────────────────────────
// AUTH MIDDLEWARE
// ─────────────────────────────────────────────
function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'No token provided' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: 'Invalid token' });
  }
}

function adminOnly(req, res, next) {
  if (req.user.role !== 'admin')
    return res.status(403).json({ message: 'Admin access required' });
  next();
}

// ─────────────────────────────────────────────
// ROUTES: AUTH
// ─────────────────────────────────────────────

// POST /api/auth/register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, role, branch, year, domain } = req.body;
    if (!name || !email || !password)
      return res.status(400).json({ message: 'Name, email, and password are required' });

    const exists = await User.findOne({ email });
    if (exists)
      return res.status(409).json({ message: 'Email already registered' });

    const hashed = await bcrypt.hash(password, 12);
    const user   = await User.create({ name, email, password: hashed, role: role || 'student', branch, year, domain });

    // Create blank progress record for new students
    if (!role || role === 'student') {
      await Progress.create({ userId: user._id });
    }

    const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ token, user: { id: user._id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// POST /api/auth/login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ message: 'Email and password required' });

    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: 'User not found' });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ message: 'Incorrect password' });

    const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user._id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// GET /api/auth/me
app.get('/api/auth/me', authMiddleware, async (req, res) => {
  const user = await User.findById(req.user.id).select('-password');
  res.json(user);
});

// ─────────────────────────────────────────────
// ROUTES: PROGRESS
// ─────────────────────────────────────────────

// GET /api/progress
app.get('/api/progress', authMiddleware, async (req, res) => {
  const progress = await Progress.findOne({ userId: req.user.id });
  res.json(progress || {});
});

// PUT /api/progress
app.put('/api/progress', authMiddleware, async (req, res) => {
  const { skillsDone, skillsDoing, completionPct, sessionsCount } = req.body;
  const update = { updatedAt: Date.now() };
  if (skillsDone    !== undefined) update.skillsDone    = skillsDone;
  if (skillsDoing   !== undefined) update.skillsDoing   = skillsDoing;
  if (completionPct !== undefined) update.completionPct = completionPct;
  if (sessionsCount !== undefined) update.sessionsCount = sessionsCount;

  const p = await Progress.findOneAndUpdate({ userId: req.user.id }, update, { new: true, upsert: true });
  res.json(p);
});

// ─────────────────────────────────────────────
// ROUTES: MENTORS
// ─────────────────────────────────────────────

// GET /api/mentors
app.get('/api/mentors', async (req, res) => {
  const { tag, available } = req.query;
  const filter = {};
  if (tag)       filter.tags = tag;
  if (available) filter.available = available === 'true';
  const mentors = await Mentor.find(filter).populate('userId', 'name email');
  res.json(mentors);
});

// POST /api/mentors (Admin only)
app.post('/api/mentors', authMiddleware, adminOnly, async (req, res) => {
  const mentor = await Mentor.create(req.body);
  res.status(201).json(mentor);
});

// POST /api/mentors/:id/request
app.post('/api/mentors/:id/request', authMiddleware, async (req, res) => {
  const { message } = req.body;
  const existing = await Request.findOne({ studentId: req.user.id, mentorId: req.params.id, status: 'pending' });
  if (existing) return res.status(409).json({ message: 'Request already pending' });

  const request = await Request.create({ studentId: req.user.id, mentorId: req.params.id, message });
  res.status(201).json(request);
});

// GET /api/mentors/my-requests
app.get('/api/mentors/my-requests', authMiddleware, async (req, res) => {
  const requests = await Request.find({ studentId: req.user.id }).populate('mentorId');
  res.json(requests);
});

// ─────────────────────────────────────────────
// ROUTES: ADMIN
// ─────────────────────────────────────────────

// GET /api/admin/stats
app.get('/api/admin/stats', authMiddleware, adminOnly, async (req, res) => {
  const [users, mentors, requests] = await Promise.all([
    User.countDocuments(),
    Mentor.countDocuments(),
    Request.countDocuments(),
  ]);
  res.json({ users, mentors, requests });
});

// GET /api/admin/users
app.get('/api/admin/users', authMiddleware, adminOnly, async (req, res) => {
  const users = await User.find().select('-password');
  res.json(users);
});

// DELETE /api/admin/users/:id
app.delete('/api/admin/users/:id', authMiddleware, adminOnly, async (req, res) => {
  await User.findByIdAndDelete(req.params.id);
  res.json({ message: 'User deleted' });
});

// ─────────────────────────────────────────────
// HEALTH CHECK
// ─────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
});

// Serve frontend
app.get('/', (req, res) => {
  res.sendFile(__dirname + '/PathForge-Enhanced.html');
});

// ─────────────────────────────────────────────
// START SERVER
// ─────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀  PathForge server running at http://localhost:${PORT}`);
  console.log(`📡  API available at http://localhost:${PORT}/api`);
  console.log(`🌐  Frontend at http://localhost:${PORT}/\n`);
});
