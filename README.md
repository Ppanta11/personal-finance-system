# personal-finance-system
AI-Powered Personal Finance and Group Expense Management System

## Folders
- `server/`: backend API (Node, Express, MongoDB)
- `client/`: frontend (React, Vite)
- `analytics/`: Python service, planned for the final phase (not needed yet)

## Run the backend
1. Install Node.js 22 and either MongoDB Community Server (on your computer) or create a free MongoDB Atlas database.
2. `cd server` then `npm install`
3. Copy `.env.example` to `.env`. Set `JWT_SECRET` to a long random text. If you use Atlas, set `MONGODB_URI` to your Atlas connection string.
4. `npm run dev`. The server runs at http://localhost:5001

`npm test` checks the backend. It needs MongoDB running on this computer.

## Run the frontend
`cd client`, `npm install`, `npm run dev`

See [server/API.md](server/API.md) for every endpoint.
