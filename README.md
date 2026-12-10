# HelpDesk – Customer Support Ticket Management

A full-stack app with two pages connected to one backend and database:

- **User page (`/`)**: raise a ticket, get a unique Ticket ID (e.g. `TKT-1001`), and track its status.
- **Admin page (`/admin`)**: dashboard stats, a ticket table with search, filters and sorting, status updates, replies, delete and CSV export.

## Tech stack

- **Frontend:** React (Vite), React Router, CSS
- **Backend:** Node.js, Express, REST APIs
- **Database:** SQLite (built into Node 22.5+, stored in `backend/tickets.db`)

## Run it

```
cd backend
npm install
node server.js          # http://localhost:5000

cd frontend
npm install
npm run dev             # http://localhost:5173
```

## API

| Method | Route | What it does |
| --- | --- | --- |
| POST | /api/tickets | Create a ticket (validated) and return it with its Ticket ID |
| GET | /api/tickets?search=&status=&priority=&category=&sort= | List tickets with search, filters and sorting |
| GET | /api/tickets/:id | Get one ticket |
| PATCH | /api/tickets/:id | Update status and/or admin note |
| DELETE | /api/tickets/:id | Delete a ticket |
| GET | /api/stats | Dashboard counts |
| GET | /api/track/:code?email= | Customer tracks a ticket by ID + email |

## Extra features beyond the brief

- Readable Ticket IDs (`TKT-1001`) and a **Track your ticket** panel for customers
- Admin **reply/note** that the customer sees when tracking
- **High Priority Pending** stat and a **resolution rate** progress bar
- Inline **status dropdown** in the table, plus a **details panel**
- **Sort** by newest, oldest or highest priority; **Export CSV**
- Server-side **validation** (required fields, email format, allowed values) and clear error messages
- Phone field, character counter, loading states, `created_at` / `updated_at` timestamps

## Future improvements

- Admin login with JWT
- Email notifications when status changes
- Pagination for large ticket lists
- Deploy on AWS (EC2 or Lambda + API Gateway, with DynamoDB or RDS)
