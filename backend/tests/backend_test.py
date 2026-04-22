"""Comprehensive backend tests for Clinic Management API."""
import os
import io
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://doctor-portal-47.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"


# ---------- Fixtures ----------
@pytest.fixture(scope="session")
def admin_token():
    r = requests.post(f"{API}/auth/login", json={"email": "admin@clinic.com", "password": "admin123"})
    assert r.status_code == 200, r.text
    data = r.json()
    assert "token" in data and data["user"]["role"] == "admin"
    # Verify cookie set
    assert "access_token" in r.cookies
    return data["token"]


@pytest.fixture(scope="session")
def doctor_token():
    r = requests.post(f"{API}/auth/login", json={"email": "doctor@clinic.com", "password": "doctor123"})
    assert r.status_code == 200, r.text
    return r.json()["token"]


@pytest.fixture(scope="session")
def reception_token():
    r = requests.post(f"{API}/auth/login", json={"email": "reception@clinic.com", "password": "reception123"})
    assert r.status_code == 200, r.text
    return r.json()["token"]


def _h(tok):
    return {"Authorization": f"Bearer {tok}"}


# ---------- Auth ----------
class TestAuth:
    def test_login_invalid(self):
        r = requests.post(f"{API}/auth/login", json={"email": "admin@clinic.com", "password": "wrong"})
        assert r.status_code == 401

    def test_me(self, admin_token):
        r = requests.get(f"{API}/auth/me", headers=_h(admin_token))
        assert r.status_code == 200
        assert r.json()["email"] == "admin@clinic.com"
        assert "_id" not in r.json()
        assert "password_hash" not in r.json()

    def test_unauth(self):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code == 401


# ---------- RBAC ----------
class TestRBAC:
    def test_doctor_cannot_create_user(self, doctor_token):
        r = requests.post(f"{API}/users", headers=_h(doctor_token),
                          json={"email": "x@x.com", "password": "p", "name": "N", "role": "nurse"})
        assert r.status_code == 403

    def test_admin_can_create_user(self, admin_token):
        email = f"TEST_user_{os.urandom(3).hex()}@clinic.com"
        r = requests.post(f"{API}/users", headers=_h(admin_token),
                          json={"email": email, "password": "pass1234", "name": "TestU", "role": "nurse"})
        assert r.status_code == 200, r.text
        uid = r.json()["id"]
        # cleanup
        requests.delete(f"{API}/users/{uid}", headers=_h(admin_token))


# ---------- Patients ----------
class TestPatients:
    @pytest.fixture(scope="class")
    def patient_id(self, admin_token):
        payload = {
            "name": "TEST_Ahmed",
            "age": 45, "gender": "male", "phone": "0501111111",
            "blood_type": "A+", "disease_type": "diabetes", "disease_stage": "II",
            "is_critical": True, "medications": ["Aspirin", "Warfarin"]
        }
        r = requests.post(f"{API}/patients", headers=_h(admin_token), json=payload)
        assert r.status_code == 200, r.text
        d = r.json()
        assert "_id" not in d
        assert d["name"] == "TEST_Ahmed"
        yield d["id"]
        requests.delete(f"{API}/patients/{d['id']}", headers=_h(admin_token))

    def test_list_search(self, admin_token, patient_id):
        r = requests.get(f"{API}/patients", headers=_h(admin_token), params={"q": "TEST_Ahmed"})
        assert r.status_code == 200
        body = r.json()
        assert body["total"] >= 1
        assert any(p["id"] == patient_id for p in body["items"])
        for p in body["items"]:
            assert "_id" not in p

    def test_get_patient(self, admin_token, patient_id):
        r = requests.get(f"{API}/patients/{patient_id}", headers=_h(admin_token))
        assert r.status_code == 200
        assert r.json()["id"] == patient_id

    def test_update_patient(self, admin_token, patient_id):
        r = requests.put(f"{API}/patients/{patient_id}", headers=_h(admin_token),
                         json={"name": "TEST_Ahmed", "age": 46, "phone": "0502222222"})
        assert r.status_code == 200
        assert r.json()["age"] == 46
        # verify persistence
        g = requests.get(f"{API}/patients/{patient_id}", headers=_h(admin_token))
        assert g.json()["age"] == 46

    def test_file_upload(self, admin_token, patient_id):
        files = {"file": ("test.txt", io.BytesIO(b"hello world"), "text/plain")}
        r = requests.post(f"{API}/patients/{patient_id}/files", headers=_h(admin_token), files=files)
        assert r.status_code == 200, r.text
        meta = r.json()
        assert meta["original_name"] == "test.txt"
        # verify in patient
        g = requests.get(f"{API}/patients/{patient_id}", headers=_h(admin_token))
        assert any(f["id"] == meta["id"] for f in g.json().get("files", []))


# ---------- Visits ----------
class TestVisits:
    def test_visit_flow(self, admin_token, doctor_token):
        # create patient
        pr = requests.post(f"{API}/patients", headers=_h(admin_token),
                           json={"name": "TEST_VisitP"})
        pid = pr.json()["id"]
        try:
            r = requests.post(f"{API}/visits", headers=_h(doctor_token),
                              json={"patient_id": pid, "symptoms": "fever",
                                    "diagnosis": "flu", "treatment": "rest"})
            assert r.status_code == 200, r.text
            visit = r.json()
            assert visit["doctor_id"]  # auto-set
            lst = requests.get(f"{API}/patients/{pid}/visits", headers=_h(admin_token))
            assert lst.status_code == 200
            assert any(v["id"] == visit["id"] for v in lst.json())
        finally:
            requests.delete(f"{API}/patients/{pid}", headers=_h(admin_token))


# ---------- Appointments ----------
class TestAppointments:
    def test_appt_flow(self, admin_token):
        pr = requests.post(f"{API}/patients", headers=_h(admin_token), json={"name": "TEST_ApptP"})
        pid = pr.json()["id"]
        try:
            d = "2026-01-15T10:00:00"
            r = requests.post(f"{API}/appointments", headers=_h(admin_token),
                              json={"patient_id": pid, "appointment_date": d, "reason": "checkup"})
            assert r.status_code == 200, r.text
            aid = r.json()["id"]
            # filter by date
            lst = requests.get(f"{API}/appointments", headers=_h(admin_token),
                               params={"date_from": "2026-01-01T00:00:00", "date_to": "2026-01-31T23:59:59"})
            assert lst.status_code == 200
            items = lst.json()
            found = [a for a in items if a["id"] == aid]
            assert found and found[0]["patient_name"] == "TEST_ApptP"
            # delete
            d_ = requests.delete(f"{API}/appointments/{aid}", headers=_h(admin_token))
            assert d_.status_code == 200
        finally:
            requests.delete(f"{API}/patients/{pid}", headers=_h(admin_token))


# ---------- Medications ----------
class TestMedications:
    def test_list_seeded(self, admin_token):
        r = requests.get(f"{API}/medications", headers=_h(admin_token))
        assert r.status_code == 200
        names = [m["name"] for m in r.json()]
        assert "Aspirin" in names and "Warfarin" in names

    def test_conflict_detection(self, admin_token):
        r = requests.post(f"{API}/medications/check-conflicts", headers=_h(admin_token),
                          json={"medications": ["Aspirin", "Warfarin"]})
        assert r.status_code == 200, r.text
        conflicts = r.json()["conflicts"]
        assert any(
            (c["a"] == "aspirin" and c["b"] == "warfarin") or
            (c["a"] == "warfarin" and c["b"] == "aspirin")
            for c in conflicts
        )

    def test_create_medication(self, admin_token):
        r = requests.post(f"{API}/medications", headers=_h(admin_token),
                          json={"name": "TEST_Drug", "dosage": "500mg"})
        assert r.status_code == 200
        mid = r.json()["id"]
        requests.delete(f"{API}/medications/{mid}", headers=_h(admin_token))


# ---------- Invoices ----------
class TestInvoices:
    def test_invoice_full_flow(self, admin_token):
        pr = requests.post(f"{API}/patients", headers=_h(admin_token), json={"name": "TEST_InvP"})
        pid = pr.json()["id"]
        try:
            inv_payload = {
                "patient_id": pid,
                "items": [
                    {"description": "Consultation", "quantity": 1, "unit_price": 100},
                    {"description": "Lab Test", "quantity": 2, "unit_price": 50},
                ],
                "discount": 10, "tax": 5
            }
            r = requests.post(f"{API}/invoices", headers=_h(admin_token), json=inv_payload)
            assert r.status_code == 200, r.text
            inv = r.json()
            assert inv["subtotal"] == 200.0
            assert inv["total"] == 195.0  # 200-10+5
            assert inv["invoice_number"].startswith("INV-")
            iid = inv["id"]

            # partial pay
            p1 = requests.post(f"{API}/invoices/{iid}/pay", headers=_h(admin_token), json={"amount": 100})
            assert p1.json()["status"] == "partial"
            # full pay
            p2 = requests.post(f"{API}/invoices/{iid}/pay", headers=_h(admin_token), json={"amount": 95})
            assert p2.json()["status"] == "paid"
            assert p2.json()["paid_amount"] == 195.0

            # PDF
            pdf = requests.get(f"{API}/invoices/{iid}/pdf", headers=_h(admin_token))
            assert pdf.status_code == 200
            assert pdf.headers["content-type"] == "application/pdf"
            assert pdf.content.startswith(b"%PDF")

            requests.delete(f"{API}/invoices/{iid}", headers=_h(admin_token))
        finally:
            requests.delete(f"{API}/patients/{pid}", headers=_h(admin_token))


# ---------- Dashboard / Reports ----------
class TestReports:
    def test_dashboard(self, admin_token):
        r = requests.get(f"{API}/dashboard/stats", headers=_h(admin_token))
        assert r.status_code == 200
        d = r.json()
        for k in ["total_patients", "critical_patients", "today_appointments",
                  "unpaid_invoices", "total_revenue", "recent_patients"]:
            assert k in d
        for p in d["recent_patients"]:
            assert "_id" not in p

    def test_monthly(self, admin_token):
        r = requests.get(f"{API}/reports/monthly", headers=_h(admin_token), params={"months": 3})
        assert r.status_code == 200
        rows = r.json()
        assert len(rows) == 3
        for row in rows:
            assert "month" in row and "visits" in row and "patients" in row and "revenue" in row

    def test_diseases(self, admin_token):
        r = requests.get(f"{API}/reports/diseases", headers=_h(admin_token))
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_excel(self, admin_token):
        r = requests.get(f"{API}/reports/export-excel", headers=_h(admin_token))
        assert r.status_code == 200
        assert "spreadsheetml" in r.headers["content-type"]
        assert r.content[:2] == b"PK"  # xlsx is zip


# ---------- Settings & Telegram ----------
class TestSettings:
    def test_get_settings(self, admin_token):
        r = requests.get(f"{API}/settings", headers=_h(admin_token))
        assert r.status_code == 200

    def test_update_settings(self, admin_token):
        r = requests.put(f"{API}/settings", headers=_h(admin_token),
                         json={"clinic_name": "TEST Clinic", "currency": "USD"})
        assert r.status_code == 200
        assert r.json()["clinic_name"] == "TEST Clinic"

    def test_telegram_test_not_configured(self, admin_token):
        # clear tokens then test
        requests.put(f"{API}/settings", headers=_h(admin_token),
                     json={"telegram_bot_token": "", "telegram_chat_id": ""})
        r = requests.post(f"{API}/telegram/test", headers=_h(admin_token))
        assert r.status_code == 200
        assert r.json()["sent"] is False
