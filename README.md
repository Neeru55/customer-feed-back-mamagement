# Customer Feedback Management System

A modern web application for collecting and managing customer feedback.

## Features

- Submit customer feedback with ratings and comments
- View feedback history
- Modern and responsive UI
- RESTful API backend

## Prerequisites

- Node.js (v14 or higher)
- MongoDB
- npm or yarn

## Setup

1. Clone the repository
2. Install backend dependencies:
   ```bash
   npm install
   ```
3. Install frontend dependencies:
   ```bash
   cd client
   npm install
   ```

## Running the Application

1. Start the backend server:
   ```bash
   npm run dev
   ```
   The server will run on http://localhost:5000

2. Start the frontend development server:
   ```bash
   cd client
   npm start
   ```
   The frontend will run on http://localhost:3000

## Environment Variables

Create a `.env` file in the root directory with the following variables:
```
PORT=5000
MONGODB_URI=mongodb://localhost:27017/feedback-db
```

## API Endpoints

- GET /api/feedback - Get all feedback entries
- POST /api/feedback - Submit new feedback

## Technologies Used

- Frontend:
  - React
  - Axios
  - CSS3

- Backend:
  - Node.js
  - Express
  - MongoDB
  - Mongoose 