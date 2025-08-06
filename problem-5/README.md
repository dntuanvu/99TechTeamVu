# Problem 5: A Crude Server

A minimal backend service providing CRUD APIs with filtering, built on **ExpressJS + TypeScript** and **SQLite** for persistence via **Prisma**.

## Features

- Create / List / Get / Update / Delete a **Resource**
- Basic filters: `q` (name contains), `status`, `createdFrom`, `createdTo`
- Pagination: `page`, `pageSize`
- Centralized error handler
- SQLite for local persistence

## Tech Stack

- Node.js, ExpressJS
- TypeScript
- Prisma ORM
- SQLite

## Getting Started

### 1) Install dependencies
```bash
npm install
