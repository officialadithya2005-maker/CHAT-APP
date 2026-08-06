# Team Collaboration Platform

A professional real-time collaboration platform built with Node.js, Express, Socket.IO, MongoDB, HTML, CSS, and JavaScript. The project keeps the existing chat experience while extending it into a team-oriented workspace suitable for software engineering interview discussions.

## Features
- User registration and login with JWT and bcrypt
- Protected routes and persistent login
- Modern dashboard with sidebar and responsive layout
- Real-time group and private chat with online presence
- Typing indicator, file uploads, and message search
- File size/type validation and upload progress-friendly feedback
- Clean MVC-style backend structure with REST APIs

## Installation
1. Install dependencies:
   - `cd nodeserver`
   - `npm install`
2. Create a `.env` file from `.env.example`
3. Start MongoDB locally or use Docker Compose
4. Run the app:
   - `npm start`

## Docker
- Build: `docker compose up --build`

## Project Structure
- `nodeserver/config`
- `nodeserver/controllers`
- `nodeserver/models`
- `nodeserver/routes`
- `nodeserver/middleware`
- `nodeserver/sockets`
- `nodeserver/utils`
- `public/`

## API Endpoints
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/logout`
- `GET /api/users`
- `PUT /api/users/profile`
- `GET /api/messages`
- `POST /api/messages`
- `GET /api/messages/search`
- `GET /api/groups`
- `POST /api/groups`
- `POST /api/uploads`

## Tech Stack
- Node.js
- Express.js
- Socket.IO
- MongoDB
- HTML/CSS/JavaScript
- JWT, bcrypt, helmet, express-validator, rate limiting

## Future Improvements
- Add persistent presence for all users
- Add message reactions and editing history
- Add group creation UI
- Add profile picture upload
