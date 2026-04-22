from dotenv import load_dotenv
from pathlib import Path
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import io
import uuid
import logging
import bcrypt
import jwt
import httpx
from datetime import datetime, timezone, timedelta, date
from typing import List, Optional, Literal
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response, UploadFile, File, Form, Query
from fastapi.responses import StreamingResponse, FileResponse, HTMLResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.lib import colors
from reportlab.lib.units import mm
import openpyxl

# ---------- DB ----------
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

# ---------- App ----------
app = FastAPI(title="Clinic Management API")
api = APIRouter(prefix="/api")

JWT_ALGO = "HS256"
UPLOAD_DIR = ROOT_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

# ---------- Utils ----------
def now_utc() -> datetime:
    return datetime.now(timezone.utc)

def iso(dt: datetime) -> str:
    return dt.isoformat()

def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

def verify_password(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False

def create_access_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "role": role,
        "exp": now_utc() + timedelta(hours=12),
        "type": "access",
    }
    return jwt.encode(payload, os.environ["JWT_SECRET"], algorithm=JWT_ALGO)

async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, os.environ["JWT_SECRET"], algorithms=[JWT_ALGO])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

def require_roles(*roles: str):
    async def _dep(user: dict = Depends(get_current_user)):
        if user["role"] not in roles and user["role"] != "admin":
            raise HTTPException(status_code=403, detail="Forbidden")
        return user
    return _dep

async def audit(user: dict, action: str, entity: str, entity_id: str = "", details: str = ""):
    await db.audit_logs.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user.get("id"),
        "user_email": user.get("email"),
        "action": action,
        "entity": entity,
        "entity_id": entity_id,
        "details": details,
        "created_at": iso(now_utc()),
    })

# ---------- Models ----------
class UserIn(BaseModel):
    email: EmailStr
    password: str
    name: str
    role: Literal["admin", "doctor", "receptionist", "nurse"] = "receptionist"

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class UserOut(BaseModel):
    id: str
    email: str
    name: str
    role: str
    created_at: str

class PrescribedMed(BaseModel):
    name: str = ""
    dosage: str = ""
    frequency: str = ""
    duration: str = ""
    notes: str = ""

class PatientIn(BaseModel):
    name: str
    age: Optional[int] = None
    gender: Optional[Literal["male", "female"]] = None
    phone: Optional[str] = ""
    address: Optional[str] = ""
    blood_type: Optional[str] = ""
    disease_type: Optional[str] = ""
    cancer_subtype: Optional[str] = ""
    disease_stage: Optional[str] = ""
    severity: Optional[Literal["mild", "moderate", "severe", "critical", ""]] = ""
    current_status: Optional[str] = ""
    disease_duration: Optional[str] = ""
    temperature: Optional[float] = None
    main_symptoms: Optional[str] = ""
    chronic_conditions: Optional[List[str]] = []
    medical_history: Optional[str] = ""
    allergies: Optional[str] = ""
    medications: Optional[List[str]] = []
    prescribed_medications: Optional[List[PrescribedMed]] = []
    lab_tests: Optional[List[str]] = []
    follow_up_date: Optional[str] = ""
    patient_instructions: Optional[str] = ""
    doctor_id: Optional[str] = ""
    notes: Optional[str] = ""
    tags: Optional[List[str]] = []
    is_critical: Optional[bool] = False
    health_status: Optional[str] = ""

class VisitIn(BaseModel):
    patient_id: str
    symptoms: Optional[str] = ""
    diagnosis: Optional[str] = ""
    treatment: Optional[str] = ""
    prescription: Optional[str] = ""
    doctor_id: Optional[str] = ""
    visit_date: Optional[str] = None

class AppointmentIn(BaseModel):
    patient_id: str
    doctor_id: Optional[str] = ""
    appointment_date: str  # ISO
    reason: Optional[str] = ""
    status: Optional[Literal["scheduled", "completed", "cancelled", "missed"]] = "scheduled"

class MedicationIn(BaseModel):
    name: str
    dosage: Optional[str] = ""
    category: Optional[str] = ""
    stock: Optional[int] = 0
    conflicts_with: Optional[List[str]] = []
    notes: Optional[str] = ""

class InvoiceItem(BaseModel):
    description: str
    quantity: int = 1
    unit_price: float = 0

class InvoiceIn(BaseModel):
    patient_id: str
    items: List[InvoiceItem]
    discount: Optional[float] = 0
    tax: Optional[float] = 0
    notes: Optional[str] = ""
    status: Optional[Literal["unpaid", "paid", "partial"]] = "unpaid"

class SettingsIn(BaseModel):
    telegram_bot_token: Optional[str] = None
    telegram_chat_id: Optional[str] = None
    clinic_name: Optional[str] = None
    currency: Optional[str] = None

# ---------- Auth routes ----------
@api.post("/auth/login")
async def login(data: LoginIn, response: Response):
    email = data.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="بيانات الدخول غير صحيحة")
    token = create_access_token(user["id"], user["email"], user["role"])
    response.set_cookie("access_token", token, httponly=True, samesite="lax", secure=False, max_age=12 * 3600, path="/")
    return {
        "token": token,
        "user": {"id": user["id"], "email": user["email"], "name": user["name"], "role": user["role"]}
    }

@api.post("/auth/logout")
async def logout(response: Response, user: dict = Depends(get_current_user)):
    response.delete_cookie("access_token", path="/")
    return {"message": "logged out"}

@api.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return user

class ChangePasswordIn(BaseModel):
    current_password: str
    new_password: str

@api.post("/auth/change-password")
async def change_password(data: ChangePasswordIn, user: dict = Depends(get_current_user)):
    u = await db.users.find_one({"id": user["id"]})
    if not u or not verify_password(data.current_password, u["password_hash"]):
        raise HTTPException(status_code=400, detail="كلمة المرور الحالية غير صحيحة")
    if len(data.new_password) < 4:
        raise HTTPException(status_code=400, detail="كلمة المرور الجديدة قصيرة جداً")
    await db.users.update_one({"id": user["id"]}, {"$set": {"password_hash": hash_password(data.new_password)}})
    await audit(user, "update", "password", user["id"])
    return {"message": "تم تغيير كلمة المرور"}

# ---------- Users (admin) ----------
@api.get("/users")
async def list_users(user: dict = Depends(require_roles("admin"))):
    rows = await db.users.find({}, {"_id": 0, "password_hash": 0}).to_list(1000)
    return rows

@api.post("/users")
async def create_user(data: UserIn, user: dict = Depends(require_roles("admin"))):
    email = data.email.lower().strip()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="البريد مستخدم بالفعل")
    doc = {
        "id": str(uuid.uuid4()),
        "email": email,
        "password_hash": hash_password(data.password),
        "name": data.name,
        "role": data.role,
        "created_at": iso(now_utc()),
    }
    await db.users.insert_one(doc)
    await audit(user, "create", "user", doc["id"], f"created {email}")
    return {"id": doc["id"], "email": doc["email"], "name": doc["name"], "role": doc["role"]}

@api.delete("/users/{user_id}")
async def delete_user(user_id: str, user: dict = Depends(require_roles("admin"))):
    if user_id == user["id"]:
        raise HTTPException(status_code=400, detail="لا يمكن حذف نفسك")
    res = await db.users.delete_one({"id": user_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="غير موجود")
    await audit(user, "delete", "user", user_id)
    return {"deleted": True}

# ---------- Patients ----------
@api.get("/patients")
async def list_patients(
    q: str = "",
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    disease: str = "",
    critical: Optional[bool] = None,
    user: dict = Depends(get_current_user),
):
    filt: dict = {}
    if q:
        filt["$or"] = [
            {"name": {"$regex": q, "$options": "i"}},
            {"phone": {"$regex": q, "$options": "i"}},
        ]
    if disease:
        filt["disease_type"] = disease
    if critical is not None:
        filt["is_critical"] = critical
    total = await db.patients.count_documents(filt)
    skip = (page - 1) * limit
    rows = await db.patients.find(filt, {"_id": 0}).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    return {"total": total, "page": page, "limit": limit, "items": rows}

@api.get("/patients/{pid}")
async def get_patient(pid: str, user: dict = Depends(get_current_user)):
    p = await db.patients.find_one({"id": pid}, {"_id": 0})
    if not p:
        raise HTTPException(status_code=404, detail="غير موجود")
    return p

@api.post("/patients")
async def create_patient(data: PatientIn, user: dict = Depends(require_roles("admin", "doctor", "receptionist"))):
    doc = data.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["created_at"] = iso(now_utc())
    doc["updated_at"] = iso(now_utc())
    doc["files"] = []
    await db.patients.insert_one(doc)
    await audit(user, "create", "patient", doc["id"], data.name)
    doc.pop("_id", None)
    return doc

@api.put("/patients/{pid}")
async def update_patient(pid: str, data: PatientIn, user: dict = Depends(require_roles("admin", "doctor", "receptionist"))):
    update = data.model_dump()
    update["updated_at"] = iso(now_utc())
    res = await db.patients.update_one({"id": pid}, {"$set": update})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="غير موجود")
    await audit(user, "update", "patient", pid)
    p = await db.patients.find_one({"id": pid}, {"_id": 0})
    return p

@api.delete("/patients/{pid}")
async def delete_patient(pid: str, user: dict = Depends(require_roles("admin", "doctor"))):
    res = await db.patients.delete_one({"id": pid})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="غير موجود")
    await db.visits.delete_many({"patient_id": pid})
    await db.appointments.delete_many({"patient_id": pid})
    await audit(user, "delete", "patient", pid)
    return {"deleted": True}

# ---------- Visits (medical records) ----------
@api.get("/patients/{pid}/visits")
async def list_visits(pid: str, user: dict = Depends(get_current_user)):
    rows = await db.visits.find({"patient_id": pid}, {"_id": 0}).sort("visit_date", -1).to_list(500)
    return rows

@api.post("/visits")
async def create_visit(data: VisitIn, user: dict = Depends(require_roles("admin", "doctor", "nurse"))):
    doc = data.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["visit_date"] = doc.get("visit_date") or iso(now_utc())
    doc["created_at"] = iso(now_utc())
    if not doc.get("doctor_id"):
        doc["doctor_id"] = user["id"]
    await db.visits.insert_one(doc)
    await audit(user, "create", "visit", doc["id"])
    doc.pop("_id", None)
    return doc

@api.delete("/visits/{vid}")
async def delete_visit(vid: str, user: dict = Depends(require_roles("admin", "doctor"))):
    res = await db.visits.delete_one({"id": vid})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="غير موجود")
    await audit(user, "delete", "visit", vid)
    return {"deleted": True}

# ---------- Appointments ----------
@api.get("/appointments")
async def list_appointments(
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    patient_id: Optional[str] = None,
    user: dict = Depends(get_current_user),
):
    filt: dict = {}
    if patient_id:
        filt["patient_id"] = patient_id
    if date_from or date_to:
        filt["appointment_date"] = {}
        if date_from:
            filt["appointment_date"]["$gte"] = date_from
        if date_to:
            filt["appointment_date"]["$lte"] = date_to
    rows = await db.appointments.find(filt, {"_id": 0}).sort("appointment_date", 1).to_list(1000)
    # enrich with patient names
    pids = list({r["patient_id"] for r in rows})
    pats = {}
    if pids:
        async for p in db.patients.find({"id": {"$in": pids}}, {"_id": 0, "id": 1, "name": 1}):
            pats[p["id"]] = p["name"]
    for r in rows:
        r["patient_name"] = pats.get(r["patient_id"], "")
    return rows

@api.post("/appointments")
async def create_appointment(data: AppointmentIn, user: dict = Depends(require_roles("admin", "doctor", "receptionist"))):
    doc = data.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["created_at"] = iso(now_utc())
    await db.appointments.insert_one(doc)
    await audit(user, "create", "appointment", doc["id"])
    doc.pop("_id", None)
    return doc

@api.put("/appointments/{aid}")
async def update_appointment(aid: str, data: AppointmentIn, user: dict = Depends(require_roles("admin", "doctor", "receptionist"))):
    res = await db.appointments.update_one({"id": aid}, {"$set": data.model_dump()})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="غير موجود")
    await audit(user, "update", "appointment", aid)
    return await db.appointments.find_one({"id": aid}, {"_id": 0})

@api.delete("/appointments/{aid}")
async def delete_appointment(aid: str, user: dict = Depends(require_roles("admin", "doctor", "receptionist"))):
    res = await db.appointments.delete_one({"id": aid})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="غير موجود")
    await audit(user, "delete", "appointment", aid)
    return {"deleted": True}

# ---------- Medications ----------
@api.get("/medications")
async def list_medications(q: str = "", user: dict = Depends(get_current_user)):
    filt: dict = {}
    if q:
        filt["name"] = {"$regex": q, "$options": "i"}
    rows = await db.medications.find(filt, {"_id": 0}).sort("name", 1).to_list(1000)
    return rows

@api.post("/medications")
async def create_medication(data: MedicationIn, user: dict = Depends(require_roles("admin", "doctor"))):
    doc = data.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["created_at"] = iso(now_utc())
    await db.medications.insert_one(doc)
    await audit(user, "create", "medication", doc["id"])
    doc.pop("_id", None)
    return doc

@api.put("/medications/{mid}")
async def update_medication(mid: str, data: MedicationIn, user: dict = Depends(require_roles("admin", "doctor"))):
    res = await db.medications.update_one({"id": mid}, {"$set": data.model_dump()})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="غير موجود")
    await audit(user, "update", "medication", mid)
    return await db.medications.find_one({"id": mid}, {"_id": 0})

@api.delete("/medications/{mid}")
async def delete_medication(mid: str, user: dict = Depends(require_roles("admin", "doctor"))):
    res = await db.medications.delete_one({"id": mid})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="غير موجود")
    await audit(user, "delete", "medication", mid)
    return {"deleted": True}

@api.post("/medications/check-conflicts")
async def check_conflicts(payload: dict, user: dict = Depends(get_current_user)):
    names = [n.strip().lower() for n in payload.get("medications", []) if n.strip()]
    rows = await db.medications.find({}, {"_id": 0}).to_list(2000)
    index = {r["name"].lower(): r for r in rows}
    conflicts = []
    for i, a in enumerate(names):
        ra = index.get(a)
        if not ra:
            continue
        conf_list = [x.lower() for x in (ra.get("conflicts_with") or [])]
        for b in names[i + 1:]:
            if b in conf_list:
                conflicts.append({"a": a, "b": b, "reason": ra.get("notes", "تعارض دوائي محتمل")})
    return {"conflicts": conflicts}

# ---------- Billing / Invoices ----------
def _calc_totals(items, discount=0, tax=0):
    subtotal = sum((it["quantity"] * it["unit_price"]) for it in items)
    total = subtotal - (discount or 0) + (tax or 0)
    return round(subtotal, 2), round(total, 2)

@api.get("/invoices")
async def list_invoices(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    status: Optional[str] = None,
    user: dict = Depends(get_current_user),
):
    filt: dict = {}
    if status:
        filt["status"] = status
    total = await db.invoices.count_documents(filt)
    skip = (page - 1) * limit
    rows = await db.invoices.find(filt, {"_id": 0}).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    pids = list({r["patient_id"] for r in rows})
    pats = {}
    if pids:
        async for p in db.patients.find({"id": {"$in": pids}}, {"_id": 0, "id": 1, "name": 1}):
            pats[p["id"]] = p["name"]
    for r in rows:
        r["patient_name"] = pats.get(r["patient_id"], "")
    return {"total": total, "page": page, "limit": limit, "items": rows}

@api.post("/invoices")
async def create_invoice(data: InvoiceIn, user: dict = Depends(require_roles("admin", "receptionist"))):
    items = [it.model_dump() for it in data.items]
    subtotal, total = _calc_totals(items, data.discount, data.tax)
    # Invoice number
    count = await db.invoices.count_documents({})
    doc = {
        "id": str(uuid.uuid4()),
        "invoice_number": f"INV-{count + 1:05d}",
        "patient_id": data.patient_id,
        "items": items,
        "discount": data.discount or 0,
        "tax": data.tax or 0,
        "subtotal": subtotal,
        "total": total,
        "paid_amount": 0,
        "status": data.status or "unpaid",
        "notes": data.notes or "",
        "created_at": iso(now_utc()),
        "created_by": user["id"],
    }
    await db.invoices.insert_one(doc)
    await audit(user, "create", "invoice", doc["id"], doc["invoice_number"])
    doc.pop("_id", None)
    return doc

@api.post("/invoices/{iid}/pay")
async def pay_invoice(iid: str, payload: dict, user: dict = Depends(require_roles("admin", "receptionist"))):
    amount = float(payload.get("amount", 0))
    inv = await db.invoices.find_one({"id": iid}, {"_id": 0})
    if not inv:
        raise HTTPException(status_code=404, detail="غير موجود")
    new_paid = (inv.get("paid_amount") or 0) + amount
    status = "paid" if new_paid >= inv["total"] else ("partial" if new_paid > 0 else "unpaid")
    await db.invoices.update_one({"id": iid}, {"$set": {"paid_amount": new_paid, "status": status}})
    await audit(user, "pay", "invoice", iid, f"amount={amount}")
    return await db.invoices.find_one({"id": iid}, {"_id": 0})

@api.delete("/invoices/{iid}")
async def delete_invoice(iid: str, user: dict = Depends(require_roles("admin"))):
    res = await db.invoices.delete_one({"id": iid})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="غير موجود")
    await audit(user, "delete", "invoice", iid)
    return {"deleted": True}

@api.get("/invoices/{iid}/pdf")
async def invoice_pdf(iid: str, user: dict = Depends(get_current_user)):
    inv = await db.invoices.find_one({"id": iid}, {"_id": 0})
    if not inv:
        raise HTTPException(status_code=404, detail="غير موجود")
    patient = await db.patients.find_one({"id": inv["patient_id"]}, {"_id": 0}) or {}
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    w, h = A4
    c.setFillColor(colors.HexColor("#2C5545"))
    c.rect(0, h - 30 * mm, w, 30 * mm, fill=1, stroke=0)
    c.setFillColor(colors.white)
    c.setFont("Helvetica-Bold", 22)
    c.drawString(20 * mm, h - 20 * mm, "INVOICE / Facture")
    c.setFont("Helvetica", 11)
    c.drawRightString(w - 20 * mm, h - 20 * mm, inv["invoice_number"])
    c.setFillColor(colors.black)
    y = h - 45 * mm
    c.setFont("Helvetica-Bold", 12)
    c.drawString(20 * mm, y, "Patient:")
    c.setFont("Helvetica", 11)
    c.drawString(45 * mm, y, patient.get("name", ""))
    y -= 7 * mm
    c.drawString(20 * mm, y, f"Phone: {patient.get('phone','')}")
    c.drawRightString(w - 20 * mm, y, f"Date: {inv['created_at'][:10]}")
    y -= 12 * mm
    # Items table header
    c.setFillColor(colors.HexColor("#FAF9F6"))
    c.rect(20 * mm, y - 2 * mm, w - 40 * mm, 8 * mm, fill=1, stroke=0)
    c.setFillColor(colors.black)
    c.setFont("Helvetica-Bold", 10)
    c.drawString(22 * mm, y + 1 * mm, "Description")
    c.drawString(110 * mm, y + 1 * mm, "Qty")
    c.drawString(130 * mm, y + 1 * mm, "Price")
    c.drawString(160 * mm, y + 1 * mm, "Total")
    y -= 10 * mm
    c.setFont("Helvetica", 10)
    for it in inv["items"]:
        c.drawString(22 * mm, y, str(it["description"])[:50])
        c.drawString(110 * mm, y, str(it["quantity"]))
        c.drawString(130 * mm, y, f"{it['unit_price']:.2f}")
        c.drawString(160 * mm, y, f"{it['quantity'] * it['unit_price']:.2f}")
        y -= 7 * mm
    y -= 5 * mm
    c.line(20 * mm, y, w - 20 * mm, y)
    y -= 8 * mm
    c.setFont("Helvetica", 11)
    c.drawRightString(160 * mm, y, "Subtotal:")
    c.drawRightString(w - 22 * mm, y, f"{inv['subtotal']:,.0f} IQD")
    y -= 6 * mm
    c.drawRightString(160 * mm, y, "Discount:")
    c.drawRightString(w - 22 * mm, y, f"{inv['discount']:,.0f} IQD")
    y -= 6 * mm
    c.drawRightString(160 * mm, y, "Tax:")
    c.drawRightString(w - 22 * mm, y, f"{inv['tax']:,.0f} IQD")
    y -= 8 * mm
    c.setFont("Helvetica-Bold", 13)
    c.setFillColor(colors.HexColor("#2C5545"))
    c.drawRightString(160 * mm, y, "TOTAL:")
    c.drawRightString(w - 22 * mm, y, f"{inv['total']:,.0f} IQD")
    c.setFillColor(colors.black)
    y -= 15 * mm
    c.setFont("Helvetica-Oblique", 9)
    c.drawString(20 * mm, y, f"Status: {inv['status'].upper()}  |  Paid: {inv.get('paid_amount',0):.2f}")
    c.setFont("Helvetica", 8)
    c.setFillColor(colors.HexColor("#5B6B65"))
    c.drawCentredString(w / 2, 15 * mm, "Thank you for choosing our clinic")
    c.showPage()
    c.save()
    buf.seek(0)
    return StreamingResponse(buf, media_type="application/pdf",
                             headers={"Content-Disposition": f"attachment; filename=invoice-{inv['invoice_number']}.pdf"})

# ---------- File uploads ----------
@api.post("/patients/{pid}/files")
async def upload_file(pid: str, file: UploadFile = File(...), user: dict = Depends(require_roles("admin", "doctor", "nurse"))):
    p = await db.patients.find_one({"id": pid})
    if not p:
        raise HTTPException(status_code=404, detail="غير موجود")
    fid = str(uuid.uuid4())
    ext = (file.filename or "").split(".")[-1][:10]
    fname = f"{fid}.{ext}" if ext else fid
    dest = UPLOAD_DIR / fname
    data = await file.read()
    dest.write_bytes(data)
    meta = {
        "id": fid,
        "original_name": file.filename,
        "path": fname,
        "size": len(data),
        "content_type": file.content_type,
        "uploaded_at": iso(now_utc()),
        "uploaded_by": user["id"],
    }
    await db.patients.update_one({"id": pid}, {"$push": {"files": meta}})
    await audit(user, "upload", "file", fid, file.filename or "")
    return meta

@api.get("/files/{fname}")
async def get_file(fname: str, user: dict = Depends(get_current_user)):
    path = UPLOAD_DIR / fname
    if not path.exists():
        raise HTTPException(status_code=404, detail="غير موجود")
    return FileResponse(str(path))

# ---------- Dashboard / Reports ----------
@api.get("/dashboard/stats")
async def dashboard_stats(user: dict = Depends(get_current_user)):
    today = now_utc().date().isoformat()
    start = today + "T00:00:00"
    end = today + "T23:59:59"
    total_patients = await db.patients.count_documents({})
    critical_patients = await db.patients.count_documents({"is_critical": True})
    today_appointments = await db.appointments.count_documents({
        "appointment_date": {"$gte": start, "$lte": end}
    })
    unpaid_invoices = await db.invoices.count_documents({"status": {"$in": ["unpaid", "partial"]}})
    # revenue today
    pipeline = [
        {"$match": {"status": {"$in": ["paid", "partial"]}}},
        {"$group": {"_id": None, "revenue": {"$sum": "$paid_amount"}}},
    ]
    rev = await db.invoices.aggregate(pipeline).to_list(1)
    revenue = rev[0]["revenue"] if rev else 0
    # recent patients
    recent = await db.patients.find({}, {"_id": 0}).sort("created_at", -1).limit(5).to_list(5)
    return {
        "total_patients": total_patients,
        "critical_patients": critical_patients,
        "today_appointments": today_appointments,
        "unpaid_invoices": unpaid_invoices,
        "total_revenue": revenue,
        "recent_patients": recent,
    }

@api.get("/reports/monthly")
async def monthly_report(months: int = 6, user: dict = Depends(get_current_user)):
    # visits per month and revenue per month (last N months)
    now = now_utc()
    buckets = []
    for i in range(months - 1, -1, -1):
        mo = (now.replace(day=1) - timedelta(days=30 * i)).strftime("%Y-%m")
        buckets.append(mo)
    out = []
    for mo in buckets:
        v = await db.visits.count_documents({"visit_date": {"$regex": f"^{mo}"}})
        p = await db.patients.count_documents({"created_at": {"$regex": f"^{mo}"}})
        pipeline = [
            {"$match": {"created_at": {"$regex": f"^{mo}"}}},
            {"$group": {"_id": None, "rev": {"$sum": "$paid_amount"}}},
        ]
        rev = await db.invoices.aggregate(pipeline).to_list(1)
        out.append({"month": mo, "visits": v, "patients": p, "revenue": rev[0]["rev"] if rev else 0})
    return out

@api.get("/reports/diseases")
async def disease_report(user: dict = Depends(get_current_user)):
    pipeline = [
        {"$match": {"disease_type": {"$ne": ""}}},
        {"$group": {"_id": "$disease_type", "count": {"$sum": 1}}},
    ]
    rows = await db.patients.aggregate(pipeline).to_list(50)
    return [{"disease": r["_id"] or "other", "count": r["count"]} for r in rows]

@api.get("/reports/export-excel")
async def export_excel(user: dict = Depends(require_roles("admin", "doctor"))):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Patients"
    ws.append(["Name", "Age", "Gender", "Phone", "Disease", "Stage", "Critical", "Created"])
    async for p in db.patients.find({}, {"_id": 0}):
        ws.append([p.get("name"), p.get("age"), p.get("gender"), p.get("phone"),
                   p.get("disease_type"), p.get("disease_stage"),
                   "Yes" if p.get("is_critical") else "No", p.get("created_at", "")[:10]])
    ws2 = wb.create_sheet("Invoices")
    ws2.append(["Number", "Patient", "Subtotal", "Total", "Paid", "Status", "Date"])
    async for inv in db.invoices.find({}, {"_id": 0}):
        patient = await db.patients.find_one({"id": inv["patient_id"]}, {"_id": 0, "name": 1}) or {}
        ws2.append([inv.get("invoice_number"), patient.get("name", ""), inv.get("subtotal", 0),
                    inv.get("total", 0), inv.get("paid_amount", 0), inv.get("status"),
                    inv.get("created_at", "")[:10]])
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(buf,
                             media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                             headers={"Content-Disposition": "attachment; filename=clinic-report.xlsx"})

# ---------- Audit logs ----------
@api.get("/audit-logs")
async def list_audit_logs(limit: int = 100, user: dict = Depends(require_roles("admin"))):
    rows = await db.audit_logs.find({}, {"_id": 0}).sort("created_at", -1).limit(limit).to_list(limit)
    return rows

# ---------- Settings ----------
@api.get("/settings")
async def get_settings(user: dict = Depends(get_current_user)):
    s = await db.settings.find_one({"id": "global"}, {"_id": 0}) or {
        "id": "global",
        "clinic_name": "عيادتي",
        "currency": "SAR",
        "telegram_bot_token": "",
        "telegram_chat_id": "",
    }
    # set default currency on first access if missing
    if not s.get("currency"):
        s["currency"] = "IQD"
    # don't expose full token except for admin
    if user["role"] != "admin":
        s["telegram_bot_token"] = "***" if s.get("telegram_bot_token") else ""
    return s

@api.put("/settings")
async def update_settings(data: SettingsIn, user: dict = Depends(require_roles("admin"))):
    upd = {k: v for k, v in data.model_dump().items() if v is not None}
    upd["updated_at"] = iso(now_utc())
    await db.settings.update_one({"id": "global"}, {"$set": upd}, upsert=True)
    await audit(user, "update", "settings", "global")
    return await db.settings.find_one({"id": "global"}, {"_id": 0})

# ---------- Telegram ----------
async def _tg_send(token: str, chat_id: str, text: str) -> dict:
    if not token or not chat_id:
        return {"ok": False, "error": "telegram_not_configured"}
    url = f"https://api.telegram.org/bot{token}/sendMessage"
    async with httpx.AsyncClient(timeout=10) as cx:
        r = await cx.post(url, json={"chat_id": chat_id, "text": text, "parse_mode": "HTML"})
        return r.json()

async def _build_daily_summary(target_date: Optional[str] = None) -> str:
    d = target_date or now_utc().date().isoformat()
    start = d + "T00:00:00"
    end = d + "T23:59:59"
    new_patients = await db.patients.count_documents({"created_at": {"$gte": start, "$lte": end}})
    appts = await db.appointments.count_documents({"appointment_date": {"$gte": start, "$lte": end}})
    critical = await db.patients.count_documents({"is_critical": True})
    pipe = [
        {"$match": {"created_at": {"$gte": start, "$lte": end}}},
        {"$group": {"_id": None, "rev": {"$sum": "$paid_amount"}}},
    ]
    rev = await db.invoices.aggregate(pipe).to_list(1)
    revenue = rev[0]["rev"] if rev else 0
    return (
        f"<b>📊 تقرير يوم {d}</b>\n"
        f"👥 مرضى جدد: <b>{new_patients}</b>\n"
        f"📅 مواعيد: <b>{appts}</b>\n"
        f"⚠️ حالات حرجة: <b>{critical}</b>\n"
        f"💰 الإيرادات: <b>{revenue:.2f}</b>"
    )

@api.post("/telegram/send-daily")
async def send_daily(user: dict = Depends(require_roles("admin"))):
    s = await db.settings.find_one({"id": "global"}, {"_id": 0}) or {}
    summary = await _build_daily_summary()
    r = await _tg_send(s.get("telegram_bot_token", ""), s.get("telegram_chat_id", ""), summary)
    return {"sent": bool(r.get("ok")), "summary": summary, "response": r}

@api.post("/telegram/test")
async def telegram_test(user: dict = Depends(require_roles("admin"))):
    s = await db.settings.find_one({"id": "global"}, {"_id": 0}) or {}
    r = await _tg_send(s.get("telegram_bot_token", ""), s.get("telegram_chat_id", ""),
                       "✅ اختبار اتصال البوت من نظام العيادة")
    return {"sent": bool(r.get("ok")), "response": r}

@api.post("/telegram/webhook")
async def telegram_webhook(payload: dict):
    """Handle Telegram bot commands: /today /date YYYY-MM-DD /patient NAME"""
    s = await db.settings.find_one({"id": "global"}, {"_id": 0}) or {}
    token = s.get("telegram_bot_token", "")
    msg = payload.get("message") or {}
    text = (msg.get("text") or "").strip()
    chat_id = str((msg.get("chat") or {}).get("id") or s.get("telegram_chat_id") or "")
    if not text.startswith("/") or not token or not chat_id:
        return {"ok": True}
    if text.startswith("/today"):
        summary = await _build_daily_summary()
        await _tg_send(token, chat_id, summary)
    elif text.startswith("/date"):
        parts = text.split()
        if len(parts) >= 2:
            summary = await _build_daily_summary(parts[1])
            await _tg_send(token, chat_id, summary)
        else:
            await _tg_send(token, chat_id, "استخدم: /date YYYY-MM-DD")
    elif text.startswith("/patient"):
        name = text.replace("/patient", "").strip()
        if not name:
            await _tg_send(token, chat_id, "استخدم: /patient NAME")
        else:
            p = await db.patients.find_one({"name": {"$regex": name, "$options": "i"}}, {"_id": 0})
            if not p:
                await _tg_send(token, chat_id, f"لا يوجد مريض باسم {name}")
            else:
                text_out = (
                    f"<b>👤 {p.get('name')}</b>\n"
                    f"العمر: {p.get('age','-')}\n"
                    f"الهاتف: {p.get('phone','-')}\n"
                    f"المرض: {p.get('disease_type','-')} / {p.get('disease_stage','-')}\n"
                    f"حرج: {'نعم' if p.get('is_critical') else 'لا'}"
                )
                await _tg_send(token, chat_id, text_out)
    return {"ok": True}

# ---------- Health ----------
@api.get("/")
async def health():
    return {"status": "ok", "service": "clinic-api"}

# ---------- Startup ----------
@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.patients.create_index("name")
    await db.appointments.create_index("appointment_date")
    await db.visits.create_index("patient_id")
    # Seed admin
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@clinic.com").lower()
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin")
    existing = await db.users.find_one({"email": admin_email})
    if not existing:
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "email": admin_email,
            "password_hash": hash_password(admin_password),
            "name": "Admin",
            "role": "admin",
            "created_at": iso(now_utc()),
        })
        logging.info(f"Seeded admin {admin_email}")
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one({"email": admin_email}, {"$set": {"password_hash": hash_password(admin_password)}})
        logging.info(f"Reset admin password for {admin_email}")
    # Seed a few sample roles for testing (password = "admin" for all)
    for (em, nm, rl) in [
        ("doctor@clinic.com", "د. مصعب", "doctor"),
        ("reception@clinic.com", "استقبال", "receptionist"),
        ("nurse@clinic.com", "ممرضة", "nurse"),
    ]:
        existing_u = await db.users.find_one({"email": em})
        if not existing_u:
            await db.users.insert_one({
                "id": str(uuid.uuid4()),
                "email": em,
                "password_hash": hash_password("admin"),
                "name": nm,
                "role": rl,
                "created_at": iso(now_utc()),
            })
        elif not verify_password("admin", existing_u["password_hash"]):
            # Reset seeded demo user password to "admin" on first boot after this change
            await db.users.update_one({"email": em}, {"$set": {"password_hash": hash_password("admin")}})
    # Seed default medications if empty
    if await db.medications.count_documents({}) == 0:
        defaults = [
            {"name": "Aspirin", "category": "analgesic", "conflicts_with": ["Warfarin"], "notes": "Bleeding risk"},
            {"name": "Warfarin", "category": "anticoagulant", "conflicts_with": ["Aspirin", "Ibuprofen"], "notes": "Bleeding risk"},
            {"name": "Ibuprofen", "category": "nsaid", "conflicts_with": ["Warfarin"], "notes": ""},
            {"name": "Metformin", "category": "antidiabetic", "conflicts_with": [], "notes": ""},
            {"name": "Amlodipine", "category": "antihypertensive", "conflicts_with": [], "notes": ""},
        ]
        for d in defaults:
            d["id"] = str(uuid.uuid4())
            d["dosage"] = ""
            d["stock"] = 100
            d["created_at"] = iso(now_utc())
        await db.medications.insert_many(defaults)

app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown():
    client.close()
