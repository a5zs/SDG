# عيادتي — Clinic Management System

Full-stack Arabic (RTL) + English clinic management system with FastAPI + React + MongoDB.

## Features
- Full RTL Arabic UI + English toggle
- JWT auth with 4 roles: **Admin / Doctor / Receptionist / Nurse**
- Dashboard with real-time stats
- Patient records (demographics, disease type, stage, history, allergies, medications, notes, critical flag, tags, files)
- Medical visits per patient (symptoms / diagnosis / treatment / prescription)
- Appointment calendar
- Medications management + drug-conflict simulator
- Invoices + PDF generation + payment tracking
- Reports with charts (monthly revenue, visits, disease distribution) + Excel export
- File uploads (X-rays, reports)
- Audit log
- Telegram bot integration — `/today`, `/date YYYY-MM-DD`, `/patient NAME` + daily report

## Tech
- **Backend**: FastAPI, MongoDB (motor), bcrypt, PyJWT, reportlab, openpyxl, httpx
- **Frontend**: React 19, React Router 7, Tailwind, shadcn/ui, Recharts, Lucide icons, Sonner
- **RTL/LTR**: toggled dynamically on `<html>`; Tailwind logical properties (`ps-`, `pe-`, `me-`, `ms-`, `border-e-`, `border-s-`)

## Demo Accounts
| Role | Email | Password |
|------|-------|----------|
| Admin | admin@clinic.com | admin123 |
| Doctor | doctor@clinic.com | doctor123 |
| Receptionist | reception@clinic.com | reception123 |
| Nurse | nurse@clinic.com | nurse123 |

## Env (backend/.env)
```
MONGO_URL=mongodb://localhost:27017
DB_NAME=clinic_db
JWT_SECRET=<random-hex>
ADMIN_EMAIL=admin@clinic.com
ADMIN_PASSWORD=admin123
CORS_ORIGINS=*
FRONTEND_URL=http://localhost:3000
```

## Telegram Setup
1. Create a bot with [@BotFather](https://t.me/BotFather) → get **Bot Token**
2. Send a message to the bot, then call `https://api.telegram.org/bot<token>/getUpdates` → copy the `chat.id`
3. Open **Settings → Telegram** in the app, paste both → Save → click "Send test"
4. (Optional) Register webhook: `https://api.telegram.org/bot<token>/setWebhook?url=<backend_url>/api/telegram/webhook`

## Running
Everything is supervisor-managed. Backend on `:8001`, Frontend on `:3000`.
