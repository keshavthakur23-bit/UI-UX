# PathForge — Career & Skill Guidance Portal

> Built at PCCOE Pune | TY B.Tech AY 2025-26

## 🚀 Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
# Edit .env and add your MongoDB Atlas URI
```

### 3. Set up MongoDB Atlas
1. Go to [mongodb.com/cloud/atlas](https://mongodb.com/cloud/atlas)
2. Create a free cluster
3. Get your connection string (looks like: `mongodb+srv://...`)
4. Paste it into `.env` as `MONGO_URI`

### 4. Launch the server
```bash
npm start
# OR for auto-reload during development:
npm run dev
```

### 5. Open in browser
Visit: [http://localhost:5000](http://localhost:5000)

---

## 📡 API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | No | Register new user |
| POST | `/api/auth/login` | No | Login & get JWT token |
| GET | `/api/auth/me` | JWT | Get current user |
| GET | `/api/progress` | JWT | Get student progress |
| PUT | `/api/progress` | JWT | Update student progress |
| GET | `/api/mentors` | No | List all mentors |
| POST | `/api/mentors` | Admin | Add mentor |
| POST | `/api/mentors/:id/request` | JWT | Request mentorship |
| GET | `/api/admin/stats` | Admin | Platform stats |
| GET | `/api/admin/users` | Admin | All users |
| GET | `/api/health` | No | Health check |

---

## 🗂️ Project Structure

```
pathforge/
├── server.js              # Express + MongoDB backend
├── PathForge-Enhanced.html # Frontend (3D, animated, interactive)
├── .env                   # Your secrets (never commit!)
├── .env.example           # Template
└── package.json
```

---

## 🔑 JWT Usage (Frontend)

After login, store token and use in headers:
```javascript
// After login:
localStorage.setItem('pf_token', data.token);

// For protected API calls:
fetch('/api/progress', {
  headers: { 'Authorization': 'Bearer ' + localStorage.getItem('pf_token') }
})
```

---

## 👥 Roles
- **student** — can view roadmap, track skills, request mentors
- **mentor** — can accept/reject mentorship requests
- **admin** — full platform management access

---

Built with ♥ at PCCOE Pune by Rohan Kulkarni & Priya Sharma
