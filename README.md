# Advanced RAG Backend for Conversational AI

This is a backend service for a conversational AI application built with NestJS and PostgreSQL. It supports user accounts, conversations, and message history with parent-child conversation relationships.

## Features

- User authentication and registration
- Multiple conversations per user
- Message history storage
- Parent-child conversation relationships
- Support for AI responses with multiple segments
- Ability to create new conversations from specific segments of AI responses

## Tech Stack

- NestJS (Node.js framework)
- PostgreSQL (with vector support)
- TypeORM (ORM for database operations)
- bcrypt (password hashing)
- jsonwebtoken (JWT for authentication)

## Project Structure

```
src/
├── main.ts              # Application entry point
├── app.module.ts        # Root module
├── modules/
│   ├── user/            # User module
│   │   ├── user.entity.ts
│   │   ├── user.service.ts
│   │   ├── user.controller.ts
│   │   └── user.module.ts
│   ├── conversation/    # Conversation module
│   │   ├── conversation.entity.ts
│   │   ├── conversation.service.ts
│   │   ├── conversation.controller.ts
│   │   └── conversation.module.ts
│   └── message/         # Message module
│       ├── message.entity.ts
│       ├── message.service.ts
│       ├── message.controller.ts
│       └── message.module.ts
└── config/              # Configuration files
```

## Database Schema

### Users Table

- `id` (Primary Key)
- `username` (String)
- `password` (String, hashed)
- `email` (String, unique)

### Conversations Table

- `id` (Primary Key)
- `title` (String)
- `userId` (Foreign Key to Users)
- `parentId` (Foreign Key to Conversations, nullable)

### Messages Table

- `id` (Primary Key)
- `content` (String)
- `role` (Enum: 'user' or 'ai')
- `segmentIndex` (Integer, nullable)
- `conversationId` (Foreign Key to Conversations)

## API Endpoints

### User Endpoints

- `POST /users/register` - Register a new user
- `POST /users/login` - Login and get token
- `GET /users/:id` - Get user details

### Conversation Endpoints

- `POST /conversations` - Create a new conversation
- `GET /conversations/user/:userId` - Get all conversations for a user
- `GET /conversations/:id` - Get conversation details
- `POST /conversations/child` - Create a child conversation

### Message Endpoints

- `POST /messages` - Create a new message
- `GET /messages/conversation/:conversationId` - Get all messages for a conversation
- `GET /messages/:id` - Get message details

## Getting Started

### Prerequisites

- Node.js (v18+)
- PostgreSQL (with vector extension installed)

### Installation

1. Clone the repository
2. Install dependencies: `npm install`
3. Configure the database connection in `app.module.ts`
4. Start the server: `npm run start:dev`

### Environment Variables

The following environment variables are required (update in `app.module.ts`):

- `DATABASE_HOST` - PostgreSQL host
- `DATABASE_PORT` - PostgreSQL port
- `DATABASE_USERNAME` - PostgreSQL username
- `DATABASE_PASSWORD` - PostgreSQL password
- `DATABASE_NAME` - PostgreSQL database name

## Usage

1. Register a new user via `/users/register`
2. Login via `/users/login` to get a token
3. Create a conversation via `/conversations`
4. Send messages via `/messages`
5. Create child conversations via `/conversations/child` when you want to follow up on a specific segment of an AI response

## Notes

- The current implementation uses a mock token for authentication. In a production environment, you should implement proper JWT token generation and validation.
- The PostgreSQL connection string is currently hardcoded. For production, use environment variables.
- The vector support for PostgreSQL is not explicitly implemented in this version but can be added by extending the entity schemas and adding vector-related operations.

