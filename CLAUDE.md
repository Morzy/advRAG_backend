# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Development
npm run start:dev       # Start with hot reload
npm run build           # Compile TypeScript to dist/

# Testing
npm run test            # Run unit tests
npm run test:watch      # Watch mode
npm run test:cov        # With coverage
npm run test:e2e        # End-to-end tests (config: test/jest-e2e.json)
npx jest path/to/spec   # Run a single test file

# Code quality
npm run lint            # ESLint with auto-fix (run after every change)
npm run format          # Prettier formatting
```

## Architecture

This is a NestJS + TypeORM backend for an Advanced RAG (Retrieval-Augmented Generation) chat application. The core idea: users have conversations (which can be nested via parent-child relationships), messages within those conversations, and a memory system that persists preferences and history for RAG context.


