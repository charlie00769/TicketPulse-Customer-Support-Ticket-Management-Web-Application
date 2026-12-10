# TicketPulse 🎫

**A full-stack customer support ticket management system with real-time updates, SLA tracking and customer ratings.**

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22.5+-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-010101?logo=socketdotio&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-Auth-000000?logo=jsonwebtokens&logoColor=white)

Customers raise, track and rate support tickets. Admins manage every ticket from a secure, live dashboard with search, filters, analytics and SLA alerts.

---

## ✨ Features

### Customer side
- Raise a ticket with name, email, phone, subject, description, category and priority
- Get a unique, readable **Ticket ID** (e.g. `TKT-1001`) with a success message
- **Track a ticket** using Ticket ID + email and see the support team's reply
- **Rate the support** (1–5 stars + feedback) once the ticket is resolved

### Admin side
- 🔐 **Secure login** with JWT (admin routes and live connection are protected)
- ⚡ **Real-time updates** via WebSockets — new tickets pop up instantly, no refresh
- 📊 **Dashboard stats** — Total, Open, In Progress, Resolved, Overdue, Avg. rating, resolution rate
- 📈 **Charts** — tickets by category and by priority
- ⏱️ **SLA tracking** — ticket age with targets (High 24h, Medium 48h, Low 72h); overdue tickets highlighted
- 🔎 **Search, filter and sort** — by ID, name, email, subject, status, priority, category
- 📝 **View details, update status, reply to customer, delete** tickets
- 📤 **Export to CSV**

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React (Vite), React Router, JavaScript, HTML5, CSS3 |
| Backend | Node.js, Express.js, REST APIs |
| Database | SQLite (built-in `node:sqlite`) |
| Real-time | Socket.IO (WebSockets) |
| Auth | JSON Web Tokens (JWT) |

---

## 🔄 How It Works

```
Customer submits ticket (React)
      │  POST /api/tickets
      ▼
Express API ── validates ──► SQLite (saves as TKT-1001)
      │
      └── Socket.IO ──► Admin dashboard (live popup)
                              │
                 Admin updates status / reply (JWT)
                              │
Customer tracks ticket ◄──────┘  → sees reply → rates 1–5 ★
```

---

## 📁 Project Structure

```
ticket-app/
├── backend/
│   ├── server.js            # API, database, auth, real-time events
│   └── package.json
└── frontend/
    ├── index.html
    ├── package.json
    └── src/
        ├── main.jsx         # React entry point
        ├── App.jsx          # Navbar + routes (/ and /admin)
        ├── api.js           # All backend calls + login token
        ├── index.css        # Styling
        └── pages/
            ├── RaiseTicket.jsx      # Customer: raise, track, rate
            ├── AdminLogin.jsx       # Admin login
            └── AdminDashboard.jsx   # Stats, charts, table, live updates
```

---

## 🚀 Getting Started

### Prerequisites
- **Node.js 22.5 or newer** (needed for built-in SQLite)

### 1. Clone the repo
```bash
git clone https://github.com/charlie00769/ticketpulse.git
cd ticketpulse
```

### 2. Start the backend
```bash
cd backend
npm install
node server.js
```
Runs on **http://localhost:5000** — the database file `tickets.db` is created automatically.

### 3. Start the frontend (new terminal)
```bash
cd frontend
npm install
npm run dev
```
Open **http://localhost:5173**

> 💡 **Windows PowerShell:** if `npm` is blocked, use `npm.cmd` instead.

### 4. Log in as admin
Go to **http://localhost:5173/admin**

| Username | Password |
|---|---|
| `admin` | `admin123` |

---

## 📡 API Endpoints

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/tickets` | Public | Create a ticket |
| GET | `/api/track/:code?email=` | Public | Track a ticket |
| POST | `/api/track/:code/rate` | Public | Rate a resolved ticket |
| POST | `/api/login` | Public | Admin login (returns JWT) |
| GET | `/api/tickets` | Admin | List tickets (`search`, `status`, `priority`, `category`, `sort`) |
| GET | `/api/stats` | Admin | Dashboard statistics |
| PATCH | `/api/tickets/:id` | Admin | Update status / reply |
| DELETE | `/api/tickets/:id` | Admin | Delete a ticket |

---

## 🗄️ Database Schema

**Table: `tickets`**

| Column | Type | Description |
|---|---|---|
| `id` | INTEGER (PK) | Auto-increment ID |
| `ticket_code` | TEXT | Readable ID, e.g. `TKT-1001` |
| `name`, `email`, `phone` | TEXT | Customer details |
| `subject`, `description` | TEXT | Complaint |
| `category`, `priority` | TEXT | Classification |
| `status` | TEXT | Open / In Progress / Resolved |
| `admin_note` | TEXT | Reply shown to customer |
| `rating`, `feedback` | INTEGER, TEXT | Customer rating |
| `created_at`, `updated_at`, `resolved_at` | TEXT | Timestamps |

---

## 🔮 Future Enhancements

- Conversation thread between customer and support
- Assign tickets to agents with an activity log
- Email notifications on status change
- File attachments (screenshots)
- Pagination for large ticket lists
- Multiple admin roles with hashed passwords
- Deploy on AWS (EC2 / Lambda + API Gateway, RDS / DynamoDB)

---

## 👤 Author

**Kaustubh Valanjuwani**
B.Tech, Artificial Intelligence & Data Science, RAIT

[GitHub](https://github.com/charlie00769) · [LinkedIn](https://linkedin.com/in/kaustubh-valanjuwani-498007284) · [Portfolio](https://kaustubh-valanjuwani.netlify.app)
