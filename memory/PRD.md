# Product Requirements — عيادتي (Clinic Management System)

## Problem Statement (original, verbatim)
نظام ويب متكامل لإدارة عيادة طبية باللغة العربية (RTL كامل) مع دعم الإنجليزية، Production-ready. يشمل: Dashboard + إدارة مرضى (بيانات طبية شاملة: فصيلة دم، نوع مرض سرطان/سكري/ضغط، مرحلة، حساسية، أدوية، تاريخ مرضي، ملفات، ملاحظات) + سجل زيارات (أعراض/تشخيص/علاج/وصفة) + مواعيد + كالندر + أدوية + تعارض دوائي + فوترة + PDF + تتبع مدفوعات + صلاحيات (Admin/Doctor/Receptionist/Nurse) + تقارير + رفع ملفات + Audit Log + QR Code + Excel + PWA. Telegram bot (/today /date /patient) + تقرير يومي.

## Architecture
- **Backend**: FastAPI (single `server.py`) + MongoDB (motor), JWT (PyJWT) + bcrypt, reportlab (PDF), openpyxl (Excel), httpx (Telegram).
- **Frontend**: React 19 + Tailwind + shadcn/ui + Recharts + Sonner + React Router 7. RTL default, EN toggle.

## User Personas
- **Admin** — full access: users, settings, Telegram config, audit log.
- **Doctor** — patients, visits, medications, patient files.
- **Receptionist** — patients, appointments, invoices.
- **Nurse** — view patients, add visits, upload files.

## Core Requirements (static)
- Arabic RTL + English LTR toggle (stored in localStorage, applied to `<html>`).
- Role-based API authorization + role-aware UI (sidebar items, buttons).
- All MongoDB responses strip `_id`.
- All backend routes under `/api`.
- JWT auth (httpOnly cookie + Bearer token) with 12-h expiry.

## Implemented (2026-02)
- ✅ Auth: login, logout, me, JWT + bcrypt, 4 seeded roles
- ✅ Dashboard stats + recent patients
- ✅ Patients CRUD + search + pagination + file upload
- ✅ Medical visits (symptoms/diagnosis/treatment/prescription) timeline
- ✅ Appointments (calendar + list + CRUD)
- ✅ Medications CRUD + drug-conflict checker (Aspirin↔Warfarin seeded)
- ✅ Invoices: create + items + discount/tax + pay (partial/full) + PDF (reportlab)
- ✅ Reports: monthly line chart, visits bar chart, disease pie chart + Excel export
- ✅ Settings: clinic name, currency, Telegram token+chatId, users mgmt
- ✅ Telegram: send test / send daily + webhook for /today /date /patient
- ✅ Audit log (admin only)
- ✅ RTL-aware layout (logical properties `ps-`, `pe-`, `me-`, `ms-`, icon flipping)

## Deferred / Backlog
- **P1**: PWA (service worker + offline cache), automatic DB backup, QR code on patient card, browser push notifications
- **P1**: Proper month arithmetic with dateutil.relativedelta in monthly report
- **P1**: Pydantic validators on `/medications/check-conflicts` and `/invoices/:id/pay` (non-negative amount)
- **P1**: Brute-force lockout (5 attempts/15min) — from auth playbook but not in MVP
- **P2**: Arabic-font PDF via embedded Amiri TTF + arabic-reshaper (currently English labels)
- **P2**: Per-patient QR codes → Telegram deep-link
- **P2**: File ACL (owner check before serving)
- **P2**: Split server.py into routers/

## Test credentials
See `/app/memory/test_credentials.md`.

## Known safe defaults
- Telegram returns `sent=false` until admin saves a bot_token/chat_id via Settings.
