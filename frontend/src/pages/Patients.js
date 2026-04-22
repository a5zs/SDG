import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useLang } from "../context/LangContext";
import { useAuth } from "../context/AuthContext";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Badge } from "../components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "../components/ui/dialog";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { Plus, Search, Trash2, Eye, AlertTriangle, User, Stethoscope, Pill, FlaskConical } from "lucide-react";
import { toast } from "sonner";

export const DISEASE_CATEGORIES = [
  { value: "cancer", label_ar: "سرطان", label_en: "Cancer" },
  { value: "diabetes", label_ar: "سكري", label_en: "Diabetes" },
  { value: "hypertension", label_ar: "ضغط الدم", label_en: "Hypertension" },
  { value: "cardiac", label_ar: "أمراض قلبية", label_en: "Cardiac" },
  { value: "respiratory", label_ar: "أمراض تنفسية", label_en: "Respiratory" },
  { value: "kidney", label_ar: "أمراض الكلى", label_en: "Kidney" },
  { value: "liver", label_ar: "أمراض الكبد", label_en: "Liver" },
  { value: "neurological", label_ar: "أمراض عصبية", label_en: "Neurological" },
  { value: "gastro", label_ar: "أمراض الجهاز الهضمي", label_en: "Gastrointestinal" },
  { value: "thyroid", label_ar: "اضطرابات الغدة الدرقية", label_en: "Thyroid" },
  { value: "autoimmune", label_ar: "أمراض المناعة الذاتية", label_en: "Autoimmune" },
  { value: "infection", label_ar: "أمراض معدية", label_en: "Infectious" },
  { value: "dermatology", label_ar: "أمراض جلدية", label_en: "Dermatology" },
  { value: "orthopedic", label_ar: "عظام ومفاصل", label_en: "Orthopedic" },
  { value: "other", label_ar: "أخرى", label_en: "Other" },
];

export const CANCER_TYPES = [
  { value: "breast", label_ar: "سرطان الثدي", label_en: "Breast cancer" },
  { value: "lung", label_ar: "سرطان الرئة", label_en: "Lung cancer" },
  { value: "colon", label_ar: "سرطان القولون والمستقيم", label_en: "Colorectal cancer" },
  { value: "liver", label_ar: "سرطان الكبد", label_en: "Liver cancer" },
  { value: "stomach", label_ar: "سرطان المعدة", label_en: "Stomach cancer" },
  { value: "prostate", label_ar: "سرطان البروستاتا", label_en: "Prostate cancer" },
  { value: "bladder", label_ar: "سرطان المثانة", label_en: "Bladder cancer" },
  { value: "kidney", label_ar: "سرطان الكلى", label_en: "Kidney cancer" },
  { value: "pancreas", label_ar: "سرطان البنكرياس", label_en: "Pancreatic cancer" },
  { value: "leukemia", label_ar: "سرطان الدم (لوكيميا)", label_en: "Leukemia" },
  { value: "lymphoma", label_ar: "اللمفوما (الغدد اللمفاوية)", label_en: "Lymphoma" },
  { value: "melanoma", label_ar: "سرطان الجلد (ميلانوما)", label_en: "Skin cancer (Melanoma)" },
  { value: "brain", label_ar: "سرطان الدماغ", label_en: "Brain cancer" },
  { value: "thyroid", label_ar: "سرطان الغدة الدرقية", label_en: "Thyroid cancer" },
  { value: "ovarian", label_ar: "سرطان المبيض", label_en: "Ovarian cancer" },
  { value: "cervical", label_ar: "سرطان عنق الرحم", label_en: "Cervical cancer" },
  { value: "uterine", label_ar: "سرطان الرحم", label_en: "Uterine cancer" },
  { value: "testicular", label_ar: "سرطان الخصية", label_en: "Testicular cancer" },
  { value: "esophageal", label_ar: "سرطان المريء", label_en: "Esophageal cancer" },
  { value: "oral", label_ar: "سرطان الفم والحلق", label_en: "Oral/Throat cancer" },
  { value: "bone", label_ar: "سرطان العظام", label_en: "Bone cancer" },
  { value: "sarcoma", label_ar: "الساركوما (الأنسجة الرخوة)", label_en: "Soft tissue sarcoma" },
  { value: "other", label_ar: "أخرى", label_en: "Other" },
];

export const CHRONIC_CONDITIONS = [
  { value: "diabetes", label_ar: "سكري", emoji: "🍯" },
  { value: "hypertension", label_ar: "ضغط دم", emoji: "🩸" },
  { value: "cardiac", label_ar: "أمراض قلب", emoji: "❤️" },
  { value: "asthma", label_ar: "ربو", emoji: "🫁" },
  { value: "kidney", label_ar: "كلى", emoji: "🫘" },
  { value: "liver", label_ar: "كبد", emoji: "🧃" },
  { value: "allergy", label_ar: "حساسية", emoji: "🤧" },
  { value: "thyroid", label_ar: "الغدة الدرقية", emoji: "🦋" },
  { value: "none", label_ar: "لا يوجد", emoji: "✅" },
];

export const LAB_TESTS = [
  { value: "cbc", label_ar: "تعداد دم كامل", emoji: "🩸" },
  { value: "blood_sugar", label_ar: "سكر الدم", emoji: "🍬" },
  { value: "kidney", label_ar: "وظائف الكلى", emoji: "🫘" },
  { value: "liver", label_ar: "وظائف الكبد", emoji: "🧪" },
  { value: "lipid", label_ar: "دهون الدم", emoji: "🧈" },
  { value: "urine", label_ar: "تحليل بول", emoji: "💧" },
  { value: "thyroid", label_ar: "هرمونات الدرقية", emoji: "🦋" },
  { value: "xray", label_ar: "أشعة X", emoji: "🩻" },
  { value: "ultrasound", label_ar: "سونار", emoji: "🔊" },
  { value: "ecg", label_ar: "رسم قلب ECG", emoji: "💓" },
  { value: "mri", label_ar: "رنين مغناطيسي", emoji: "🧲" },
  { value: "ct", label_ar: "أشعة مقطعية CT", emoji: "📡" },
];

const empty = {
  name: "", age: "", gender: "male", phone: "", blood_type: "",
  disease_type: "", cancer_subtype: "", disease_stage: "",
  severity: "mild", current_status: "مستقر",
  disease_duration: "", temperature: "", main_symptoms: "",
  chronic_conditions: [], address: "",
  medical_history: "", allergies: "", medications: [],
  prescribed_medications: [{ name: "", dosage: "", frequency: "", duration: "", notes: "" }],
  lab_tests: [], follow_up_date: "", patient_instructions: "",
  notes: "", is_critical: false,
};

export default function Patients() {
  const { t, lang } = useLang();
  const { user, formatApiError } = useAuth();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0 });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);

  const canEdit = ["admin", "doctor", "receptionist"].includes(user?.role);
  const canDelete = ["admin", "doctor"].includes(user?.role);
  const dl = (o) => (lang === "ar" ? o.label_ar : o.label_en || o.label_ar);

  const load = async () => {
    const { data } = await api.get("/patients", { params: { q, page, limit: 20 } });
    setData(data);
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [page]);

  const toggleList = (field, value) => {
    const cur = form[field] || [];
    if (cur.includes(value)) setForm({ ...form, [field]: cur.filter((x) => x !== value) });
    else setForm({ ...form, [field]: [...cur, value] });
  };

  const updateMed = (idx, field, val) => {
    const meds = [...form.prescribed_medications];
    meds[idx] = { ...meds[idx], [field]: val };
    setForm({ ...form, prescribed_medications: meds });
  };
  const addMed = () => setForm({ ...form, prescribed_medications: [...form.prescribed_medications, { name: "", dosage: "", frequency: "", duration: "", notes: "" }] });
  const removeMed = (idx) => setForm({ ...form, prescribed_medications: form.prescribed_medications.filter((_, i) => i !== idx) });

  const resetForm = () => setForm(empty);

  const submit = async () => {
    try {
      if (!form.name.trim()) return toast.error(lang === "ar" ? "الاسم مطلوب" : "Name required");
      const payload = {
        ...form,
        age: form.age ? Number(form.age) : null,
        temperature: form.temperature ? Number(form.temperature) : null,
        prescribed_medications: form.prescribed_medications.filter((m) => m.name.trim()),
      };
      await api.post("/patients", payload);
      toast.success(t("success"));
      setOpen(false); resetForm();
      load();
    } catch (e) {
      toast.error(formatApiError(e.response?.data?.detail));
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete?")) return;
    try {
      await api.delete(`/patients/${id}`);
      toast.success(t("success"));
      load();
    } catch (e) {
      toast.error(formatApiError(e.response?.data?.detail));
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="text-sm text-ink-soft font-medium">{t("patients")}</div>
          <h1 className="font-display text-3xl md:text-4xl font-bold text-ink mt-1">
            {data.total} {t("patients")}
          </h1>
        </div>
        {canEdit && (
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm(); }}>
            <DialogTrigger asChild>
              <Button className="bg-brand hover:bg-brand-hover text-white" data-testid="add-patient-btn">
                <Plus size={16} className="me-1" /> {t("add_patient")}
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto p-0 gap-0">
              <DialogHeader className="p-6 pb-3 sticky top-0 bg-white z-10 border-b border-sand">
                <DialogTitle className="font-display text-2xl">{t("add_patient")}</DialogTitle>
              </DialogHeader>
              <div className="p-6 space-y-6">
                {/* Personal information */}
                <Section icon={User} title={t("personal_info")}>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Fld label={`${t("name")} *`}>
                      <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                             placeholder={lang === "ar" ? "مثال: أحمد محمد العلي" : "e.g., Ahmad Ali"}
                             data-testid="patient-name-input" />
                    </Fld>
                    <Fld label={`${t("age")} *`}>
                      <Input type="number" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })}
                             placeholder={lang === "ar" ? "بالسنوات" : "years"}
                             data-testid="patient-age-input" />
                    </Fld>
                    <Fld label={t("gender")}>
                      <div className="flex gap-2">
                        {["male", "female"].map((g) => (
                          <button
                            key={g}
                            type="button"
                            onClick={() => setForm({ ...form, gender: g })}
                            data-testid={`gender-${g}`}
                            className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium border transition ${
                              form.gender === g
                                ? "bg-brand text-white border-brand"
                                : "bg-white border-sand text-ink hover:bg-cream"
                            }`}
                          >
                            {g === "male" ? (lang === "ar" ? "👨 ذكر" : "👨 Male") : (lang === "ar" ? "👩 أنثى" : "👩 Female")}
                          </button>
                        ))}
                      </div>
                    </Fld>
                    <Fld label={t("phone")}>
                      <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
                             placeholder="+964 7XX XXX XXXX" />
                    </Fld>
                    <Fld label={t("blood_type")}>
                      <Select value={form.blood_type} onValueChange={(v) => setForm({ ...form, blood_type: v })}>
                        <SelectTrigger><SelectValue placeholder={lang === "ar" ? "— اختر —" : "— select —"} /></SelectTrigger>
                        <SelectContent>
                          {["A+","A-","B+","B-","AB+","AB-","O+","O-"].map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </Fld>
                    <Fld label={lang === "ar" ? "العنوان" : "Address"}>
                      <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                    </Fld>
                  </div>
                </Section>

                {/* Medical condition */}
                <Section icon={Stethoscope} title={t("disease_info")}>
                  <div className="space-y-4">
                    <Fld label={`${t("main_symptoms")} *`}>
                      <Textarea rows={2} value={form.main_symptoms}
                                onChange={(e) => setForm({ ...form, main_symptoms: e.target.value })}
                                placeholder={lang === "ar" ? "اكتب الأعراض الرئيسية..." : "Main symptoms..."}
                                data-testid="patient-symptoms-input" />
                    </Fld>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Fld label={t("disease_type")}>
                        <Select value={form.disease_type} onValueChange={(v) => setForm({ ...form, disease_type: v, cancer_subtype: v === "cancer" ? form.cancer_subtype : "" })}>
                          <SelectTrigger data-testid="patient-disease-select">
                            <SelectValue placeholder={lang === "ar" ? "— اختر نوع المرض —" : "— select disease —"} />
                          </SelectTrigger>
                          <SelectContent className="max-h-72">
                            {DISEASE_CATEGORIES.map((d) => (
                              <SelectItem key={d.value} value={d.value}>{dl(d)}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </Fld>
                      <Fld label={t("severity")}>
                        <div className="flex gap-2 flex-wrap">
                          {[
                            { v: "mild", c: "bg-emerald-50 text-emerald-700 border-emerald-300", dot: "bg-emerald-500" },
                            { v: "moderate", c: "bg-yellow-50 text-yellow-700 border-yellow-300", dot: "bg-yellow-500" },
                            { v: "severe", c: "bg-orange-50 text-orange-700 border-orange-300", dot: "bg-orange-500" },
                            { v: "critical", c: "bg-red-50 text-critical border-red-300", dot: "bg-red-500" },
                          ].map((s) => (
                            <button
                              key={s.v} type="button"
                              onClick={() => setForm({ ...form, severity: s.v, is_critical: s.v === "critical" })}
                              data-testid={`severity-${s.v}`}
                              className={`px-3 py-2 rounded-lg text-sm font-medium border transition flex items-center gap-2 ${
                                form.severity === s.v ? s.c : "border-sand text-ink-soft hover:bg-cream"
                              }`}
                            >
                              <span className={`w-2.5 h-2.5 rounded-full ${s.dot}`} />
                              {t(s.v)}
                            </button>
                          ))}
                        </div>
                      </Fld>
                    </div>

                    {form.disease_type === "cancer" && (
                      <Fld label={`${t("cancer_subtype")} *`}>
                        <Select value={form.cancer_subtype} onValueChange={(v) => setForm({ ...form, cancer_subtype: v })}>
                          <SelectTrigger data-testid="cancer-subtype-select">
                            <SelectValue placeholder={lang === "ar" ? "— اختر نوع السرطان —" : "— select cancer type —"} />
                          </SelectTrigger>
                          <SelectContent className="max-h-72">
                            {CANCER_TYPES.map((c) => <SelectItem key={c.value} value={c.value}>{dl(c)}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </Fld>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {form.disease_type === "cancer" && (
                        <Fld label={t("stage")}>
                          <Select value={form.disease_stage} onValueChange={(v) => setForm({ ...form, disease_stage: v })}>
                            <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                            <SelectContent>
                              {["I", "II", "III", "IV"].map((s) => <SelectItem key={s} value={s}>{lang === "ar" ? `المرحلة ${s}` : `Stage ${s}`}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </Fld>
                      )}
                      <Fld label={t("current_status")}>
                        <Input value={form.current_status} onChange={(e) => setForm({ ...form, current_status: e.target.value })}
                               placeholder={lang === "ar" ? "مستقر / يتحسن / يتدهور" : "Stable / Improving / Declining"} />
                      </Fld>
                      <Fld label={t("disease_duration")}>
                        <Input value={form.disease_duration} onChange={(e) => setForm({ ...form, disease_duration: e.target.value })}
                               placeholder={lang === "ar" ? "مثال: 3 أيام / مزمن" : "e.g., 3 days / chronic"} />
                      </Fld>
                      <Fld label={t("temperature")}>
                        <Input type="number" step="0.1" value={form.temperature}
                               onChange={(e) => setForm({ ...form, temperature: e.target.value })} placeholder="37.0" />
                      </Fld>
                    </div>

                    <Fld label={t("chronic_conditions")}>
                      <div className="flex gap-2 flex-wrap">
                        {CHRONIC_CONDITIONS.map((c) => {
                          const active = form.chronic_conditions.includes(c.value);
                          return (
                            <button
                              key={c.value} type="button"
                              onClick={() => toggleList("chronic_conditions", c.value)}
                              data-testid={`chronic-${c.value}`}
                              className={`px-3 py-1.5 rounded-full text-sm border transition flex items-center gap-1.5 ${
                                active ? "bg-brand text-white border-brand" : "bg-white border-sand text-ink hover:bg-cream"
                              }`}
                            >
                              <span>{c.emoji}</span>
                              <span>{c.label_ar}</span>
                            </button>
                          );
                        })}
                      </div>
                    </Fld>

                    <Fld label={lang === "ar" ? "الحساسية من الأدوية" : "Drug allergies"}>
                      <Input value={form.allergies} onChange={(e) => setForm({ ...form, allergies: e.target.value })}
                             placeholder={lang === "ar" ? "مثال: بنسلين، أسبرين..." : "e.g., Penicillin..."} />
                    </Fld>

                    <Fld label={t("medical_history")}>
                      <Textarea rows={2} value={form.medical_history} onChange={(e) => setForm({ ...form, medical_history: e.target.value })} />
                    </Fld>
                  </div>
                </Section>

                {/* Prescribed medications */}
                <Section icon={Pill} title={t("prescribed_meds")}>
                  <div className="border border-sand rounded-xl overflow-hidden">
                    <div className="grid grid-cols-12 bg-cream px-3 py-2 text-xs font-semibold text-ink-soft">
                      <div className="col-span-3">{t("med_name")}</div>
                      <div className="col-span-2">{t("dosage")}</div>
                      <div className="col-span-2">{t("frequency")}</div>
                      <div className="col-span-2">{t("duration")}</div>
                      <div className="col-span-2">{t("notes")}</div>
                      <div className="col-span-1"></div>
                    </div>
                    {form.prescribed_medications.map((m, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 px-3 py-2 border-t border-sand items-center">
                        <Input className="col-span-3" value={m.name} onChange={(e) => updateMed(idx, "name", e.target.value)}
                               placeholder={lang === "ar" ? "اسم الدواء" : "Drug name"} data-testid={`rx-name-${idx}`} />
                        <Input className="col-span-2" value={m.dosage} onChange={(e) => updateMed(idx, "dosage", e.target.value)} placeholder="500mg" />
                        <Input className="col-span-2" value={m.frequency} onChange={(e) => updateMed(idx, "frequency", e.target.value)}
                               placeholder={lang === "ar" ? "مرة يومياً" : "1x/day"} />
                        <Input className="col-span-2" value={m.duration} onChange={(e) => updateMed(idx, "duration", e.target.value)}
                               placeholder={lang === "ar" ? "7 أيام" : "7 days"} />
                        <Input className="col-span-2" value={m.notes} onChange={(e) => updateMed(idx, "notes", e.target.value)}
                               placeholder={lang === "ar" ? "بعد الأكل..." : "After meal..."} />
                        <Button type="button" size="sm" variant="ghost" className="col-span-1 text-critical" onClick={() => removeMed(idx)}>
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    ))}
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={addMed} className="mt-2" data-testid="add-med-btn">
                    <Plus size={14} className="me-1" /> {t("add_med")}
                  </Button>
                </Section>

                {/* Lab tests */}
                <Section icon={FlaskConical} title={t("lab_tests")}>
                  <div className="flex gap-2 flex-wrap">
                    {LAB_TESTS.map((l) => {
                      const active = form.lab_tests.includes(l.value);
                      return (
                        <button
                          key={l.value} type="button"
                          onClick={() => toggleList("lab_tests", l.value)}
                          data-testid={`lab-${l.value}`}
                          className={`px-3 py-1.5 rounded-full text-sm border transition flex items-center gap-1.5 ${
                            active ? "bg-brand text-white border-brand" : "bg-white border-sand text-ink hover:bg-cream"
                          }`}
                        >
                          <span>{l.emoji}</span>
                          <span>{l.label_ar}</span>
                        </button>
                      );
                    })}
                  </div>
                </Section>

                {/* Follow-up & instructions */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Fld label={t("follow_up_date")}>
                    <Input type="date" value={form.follow_up_date}
                           onChange={(e) => setForm({ ...form, follow_up_date: e.target.value })} />
                  </Fld>
                </div>
                <Fld label={t("patient_instructions")}>
                  <Textarea rows={3} value={form.patient_instructions}
                            onChange={(e) => setForm({ ...form, patient_instructions: e.target.value })}
                            placeholder={lang === "ar" ? "مثال: الراحة التامة، الإكثار من السوائل، تجنب الأطعمة الدسمة..." : "Rest, drink fluids..."} />
                </Fld>

                <Fld label={t("case_notes")}>
                  <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })}
                            placeholder={lang === "ar" ? "أي معلومات إضافية عن الحالة، ظروف خاصة..." : "Additional info..."} />
                </Fld>
              </div>
              <DialogFooter className="px-6 py-4 border-t border-sand sticky bottom-0 bg-white">
                <Button variant="outline" onClick={() => { setOpen(false); resetForm(); }}>{t("cancel")}</Button>
                <Button onClick={submit} className="bg-brand hover:bg-brand-hover text-white" data-testid="save-patient-btn">{t("save")}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </header>

      <Card className="p-4 border border-sand rounded-xl bg-white">
        <div className="flex items-center gap-2 mb-4">
          <div className="relative flex-1 max-w-md">
            <Search size={16} className="absolute top-2.5 start-3 text-ink-soft" />
            <Input value={q} onChange={(e) => setQ(e.target.value)}
                   onKeyDown={(e) => e.key === "Enter" && load()}
                   placeholder={t("search")} className="ps-9" data-testid="patient-search-input" />
          </div>
          <Button variant="outline" onClick={load} data-testid="search-btn">{t("search")}</Button>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("name")}</TableHead>
                <TableHead>{t("age")}</TableHead>
                <TableHead>{t("phone")}</TableHead>
                <TableHead>{t("disease_type")}</TableHead>
                <TableHead>{t("status")}</TableHead>
                <TableHead className="text-end">{t("actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.length === 0 && (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-ink-soft">{t("no_data")}</TableCell></TableRow>
              )}
              {data.items.map((p) => {
                const diseaseLabel = DISEASE_CATEGORIES.find((d) => d.value === p.disease_type);
                const cancerLabel = CANCER_TYPES.find((c) => c.value === p.cancer_subtype);
                return (
                  <TableRow key={p.id} className="hover:bg-cream/60">
                    <TableCell className="font-medium text-ink">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-brand/10 text-brand flex items-center justify-center text-sm font-semibold">
                          {p.name?.[0]}
                        </div>
                        {p.name}
                      </div>
                    </TableCell>
                    <TableCell>{p.age || "—"}</TableCell>
                    <TableCell>{p.phone || "—"}</TableCell>
                    <TableCell>
                      {diseaseLabel ? dl(diseaseLabel) : "—"}
                      {cancerLabel && <div className="text-xs text-ink-soft">{dl(cancerLabel)}</div>}
                    </TableCell>
                    <TableCell>
                      {p.is_critical ? (
                        <Badge className="bg-critical/10 text-critical border-0 gap-1">
                          <AlertTriangle size={12} /> {t("critical_case")}
                        </Badge>
                      ) : p.severity ? (
                        <Badge variant="outline" className="border-sand text-ink-soft">{t(p.severity)}</Badge>
                      ) : (
                        <span className="text-ink-soft">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-end">
                      <div className="flex items-center gap-1 justify-end">
                        <Link to={`/patients/${p.id}`}>
                          <Button size="sm" variant="ghost" data-testid={`view-patient-${p.id}`}><Eye size={14} /></Button>
                        </Link>
                        {canDelete && (
                          <Button size="sm" variant="ghost" className="text-critical" onClick={() => remove(p.id)} data-testid={`delete-patient-${p.id}`}>
                            <Trash2 size={14} />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        {data.total > 20 && (
          <div className="flex items-center justify-between mt-4">
            <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>‹</Button>
            <span className="text-sm text-ink-soft">Page {page}</span>
            <Button variant="outline" size="sm" disabled={page * 20 >= data.total} onClick={() => setPage(page + 1)}>›</Button>
          </div>
        )}
      </Card>
    </div>
  );
}

// Reusable section component with header bar
const Section = ({ icon: Icon, title, children }) => (
  <div className="rounded-xl overflow-hidden border border-sand">
    <div className="bg-brand text-white px-4 py-3 flex items-center gap-2">
      <Icon size={18} />
      <h3 className="font-display font-semibold">{title}</h3>
    </div>
    <div className="p-4 bg-white">{children}</div>
  </div>
);

const Fld = ({ label, children }) => (
  <div>
    <Label className="block mb-1.5 text-sm font-medium text-ink-soft">{label}</Label>
    {children}
  </div>
);
