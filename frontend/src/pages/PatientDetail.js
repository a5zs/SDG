import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, API_BASE } from "../lib/api";
import { useLang } from "../context/LangContext";
import { useAuth } from "../context/AuthContext";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { Badge } from "../components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "../components/ui/dialog";
import { ArrowLeft, ArrowRight, Plus, Upload, AlertTriangle, Stethoscope, FileText, Pill } from "lucide-react";
import { toast } from "sonner";
import { DISEASE_CATEGORIES, CANCER_TYPES, CHRONIC_CONDITIONS, LAB_TESTS } from "./Patients";

export default function PatientDetail() {
  const { id } = useParams();
  const { t, isRTL, lang } = useLang();
  const { user, formatApiError } = useAuth();
  const nav = useNavigate();
  const [patient, setPatient] = useState(null);
  const [visits, setVisits] = useState([]);
  const [openVisit, setOpenVisit] = useState(false);
  const [visit, setVisit] = useState({ symptoms: "", diagnosis: "", treatment: "", prescription: "" });
  const fileRef = useRef();

  const canAct = ["admin", "doctor", "nurse"].includes(user?.role);

  const load = async () => {
    const [p, v] = await Promise.all([
      api.get(`/patients/${id}`),
      api.get(`/patients/${id}/visits`),
    ]);
    setPatient(p.data);
    setVisits(v.data);
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);

  const saveVisit = async () => {
    try {
      await api.post("/visits", { patient_id: id, ...visit });
      toast.success(t("success"));
      setOpenVisit(false);
      setVisit({ symptoms: "", diagnosis: "", treatment: "", prescription: "" });
      load();
    } catch (e) {
      toast.error(formatApiError(e.response?.data?.detail));
    }
  };

  const upload = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const fd = new FormData();
      fd.append("file", f);
      await api.post(`/patients/${id}/files`, fd, { headers: { "Content-Type": "multipart/form-data" } });
      toast.success(t("success"));
      load();
    } catch (err) {
      toast.error(formatApiError(err.response?.data?.detail));
    }
  };

  if (!patient) return <div className="text-ink-soft">{t("loading")}</div>;

  const BackIcon = isRTL ? ArrowRight : ArrowLeft;

  return (
    <div className="space-y-6">
      <div>
        <button onClick={() => nav(-1)} className="inline-flex items-center gap-1 text-sm text-ink-soft hover:text-brand mb-3" data-testid="back-btn">
          <BackIcon size={14} /> {t("back")}
        </button>
        <div className="flex items-start gap-4 flex-wrap">
          <div className="w-16 h-16 rounded-2xl bg-brand text-white flex items-center justify-center font-display text-2xl font-bold">
            {patient.name?.[0]}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display text-3xl font-bold text-ink">{patient.name}</h1>
              {patient.is_critical && (
                <Badge className="bg-critical/10 text-critical border-0 gap-1">
                  <AlertTriangle size={12} /> {t("critical_case")}
                </Badge>
              )}
            </div>
            <div className="text-sm text-ink-soft mt-1 flex items-center gap-3 flex-wrap">
              {patient.age && <span>{patient.age} {t("age")}</span>}
              {patient.gender && <span>{t(patient.gender)}</span>}
              {patient.phone && <span>{patient.phone}</span>}
              {patient.blood_type && <Badge variant="outline" className="border-sand">{patient.blood_type}</Badge>}
            </div>
          </div>
        </div>
      </div>

      <Tabs defaultValue="profile">
        <TabsList className="bg-white border border-sand">
          <TabsTrigger value="profile" data-testid="tab-profile">{t("overview")}</TabsTrigger>
          <TabsTrigger value="visits" data-testid="tab-visits">{t("visits")}</TabsTrigger>
          <TabsTrigger value="files" data-testid="tab-files">{t("files")}</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="mt-4">
          <Card className="p-6 border border-sand bg-white">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Field label={t("disease_type")} value={(() => {
                const d = DISEASE_CATEGORIES.find((x) => x.value === patient.disease_type);
                return d ? (isRTL ? d.label_ar : d.label_en) : "—";
              })()} />
              {patient.disease_type === "cancer" && (
                <Field label={t("cancer_subtype")} value={(() => {
                  const c = CANCER_TYPES.find((x) => x.value === patient.cancer_subtype);
                  return c ? (isRTL ? c.label_ar : c.label_en) : "—";
                })()} />
              )}
              {patient.severity && <Field label={t("severity")} value={t(patient.severity)} />}
              {patient.disease_stage && <Field label={t("stage")} value={patient.disease_stage} />}
              {patient.current_status && <Field label={t("current_status")} value={patient.current_status} />}
              {patient.disease_duration && <Field label={t("disease_duration")} value={patient.disease_duration} />}
              {patient.temperature && <Field label={t("temperature")} value={`${patient.temperature}°C`} />}
              <Field label={t("address") || "العنوان"} value={patient.address || "—"} />
              <Field label={lang === "ar" ? "الحساسية من الأدوية" : "Drug allergies"} value={patient.allergies || "—"} />
              {patient.main_symptoms && <Field label={t("main_symptoms")} value={patient.main_symptoms} wide />}
              {(patient.chronic_conditions || []).length > 0 && (
                <div className="md:col-span-2">
                  <div className="text-xs font-medium uppercase tracking-wider text-ink-soft mb-2">{t("chronic_conditions")}</div>
                  <div className="flex gap-2 flex-wrap">
                    {patient.chronic_conditions.map((v) => {
                      const c = CHRONIC_CONDITIONS.find((x) => x.value === v);
                      return <Badge key={v} variant="outline" className="border-sand">{c?.emoji} {c?.label_ar || v}</Badge>;
                    })}
                  </div>
                </div>
              )}
              {(patient.lab_tests || []).length > 0 && (
                <div className="md:col-span-2">
                  <div className="text-xs font-medium uppercase tracking-wider text-ink-soft mb-2">{t("lab_tests")}</div>
                  <div className="flex gap-2 flex-wrap">
                    {patient.lab_tests.map((v) => {
                      const l = LAB_TESTS.find((x) => x.value === v);
                      return <Badge key={v} variant="outline" className="border-sand">{l?.emoji} {l?.label_ar || v}</Badge>;
                    })}
                  </div>
                </div>
              )}
              {(patient.prescribed_medications || []).length > 0 && (
                <div className="md:col-span-2">
                  <div className="text-xs font-medium uppercase tracking-wider text-ink-soft mb-2">{t("prescribed_meds")}</div>
                  <div className="border border-sand rounded-lg overflow-hidden">
                    <div className="grid grid-cols-12 bg-cream px-3 py-2 text-xs font-semibold text-ink-soft">
                      <div className="col-span-3">{t("med_name")}</div>
                      <div className="col-span-2">{t("dosage")}</div>
                      <div className="col-span-2">{t("frequency")}</div>
                      <div className="col-span-2">{t("duration")}</div>
                      <div className="col-span-3">{t("notes")}</div>
                    </div>
                    {patient.prescribed_medications.map((m, i) => (
                      <div key={i} className="grid grid-cols-12 px-3 py-2 border-t border-sand text-sm">
                        <div className="col-span-3 font-medium">{m.name}</div>
                        <div className="col-span-2">{m.dosage}</div>
                        <div className="col-span-2">{m.frequency}</div>
                        <div className="col-span-2">{m.duration}</div>
                        <div className="col-span-3 text-ink-soft">{m.notes}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {patient.follow_up_date && <Field label={t("follow_up_date")} value={patient.follow_up_date} />}
              {patient.patient_instructions && <Field label={t("patient_instructions")} value={patient.patient_instructions} wide />}
              <Field label={t("medical_history")} value={patient.medical_history || "—"} wide />
              <Field label={t("notes")} value={patient.notes || "—"} wide />
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="visits" className="mt-4 space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="font-display text-lg font-semibold text-ink">{t("visits")} ({visits.length})</h3>
            {canAct && (
              <Dialog open={openVisit} onOpenChange={setOpenVisit}>
                <DialogTrigger asChild>
                  <Button className="bg-brand text-white hover:bg-brand-hover" data-testid="add-visit-btn">
                    <Plus size={16} className="me-1" /> {t("new_visit")}
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>{t("new_visit")}</DialogTitle></DialogHeader>
                  <div className="space-y-3">
                    <div><Label>{t("symptoms")}</Label><Textarea value={visit.symptoms} onChange={(e) => setVisit({ ...visit, symptoms: e.target.value })} data-testid="visit-symptoms" /></div>
                    <div><Label>{t("diagnosis")}</Label><Textarea value={visit.diagnosis} onChange={(e) => setVisit({ ...visit, diagnosis: e.target.value })} data-testid="visit-diagnosis" /></div>
                    <div><Label>{t("treatment")}</Label><Textarea value={visit.treatment} onChange={(e) => setVisit({ ...visit, treatment: e.target.value })} /></div>
                    <div><Label>{t("prescription")}</Label><Textarea value={visit.prescription} onChange={(e) => setVisit({ ...visit, prescription: e.target.value })} /></div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setOpenVisit(false)}>{t("cancel")}</Button>
                    <Button className="bg-brand text-white hover:bg-brand-hover" onClick={saveVisit} data-testid="save-visit-btn">{t("save")}</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </div>

          <div className="relative ps-6 space-y-4 border-s-2 border-sand">
            {visits.length === 0 && <div className="text-ink-soft text-sm">{t("no_data")}</div>}
            {visits.map((v) => (
              <Card key={v.id} className="p-5 border border-sand bg-white relative">
                <div className="absolute -start-[30px] top-5 w-5 h-5 rounded-full bg-brand flex items-center justify-center text-white">
                  <Stethoscope size={12} />
                </div>
                <div className="text-xs text-ink-soft mb-2">{(v.visit_date || v.created_at || "").slice(0, 16).replace("T", " ")}</div>
                <Grid>
                  <Field label={t("symptoms")} value={v.symptoms || "—"} />
                  <Field label={t("diagnosis")} value={v.diagnosis || "—"} />
                  <Field label={t("treatment")} value={v.treatment || "—"} />
                  <Field label={t("prescription")} value={v.prescription || "—"} />
                </Grid>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="files" className="mt-4 space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="font-display text-lg font-semibold text-ink">{t("files")}</h3>
            {canAct && (
              <>
                <input type="file" ref={fileRef} onChange={upload} className="hidden" data-testid="file-input" />
                <Button className="bg-brand text-white hover:bg-brand-hover" onClick={() => fileRef.current?.click()} data-testid="upload-file-btn">
                  <Upload size={16} className="me-1" /> {t("upload_file")}
                </Button>
              </>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {(patient.files || []).length === 0 && <div className="text-ink-soft text-sm">{t("no_data")}</div>}
            {(patient.files || []).map((f) => (
              <a
                key={f.id}
                href={`${API_BASE}/files/${f.path}`}
                target="_blank"
                rel="noreferrer"
                className="border border-sand rounded-xl p-4 bg-white hover:shadow-md transition flex items-center gap-3"
                data-testid={`file-${f.id}`}
              >
                <div className="w-10 h-10 rounded-lg bg-brand/10 text-brand flex items-center justify-center">
                  <FileText size={18} />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-ink truncate">{f.original_name}</div>
                  <div className="text-xs text-ink-soft">{(f.size / 1024).toFixed(1)} KB</div>
                </div>
              </a>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

const Grid = ({ children }) => <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{children}</div>;
const Field = ({ label, value, wide }) => (
  <div className={wide ? "md:col-span-2" : ""}>
    <div className="text-xs font-medium uppercase tracking-wider text-ink-soft">{label}</div>
    <div className="text-ink mt-1 leading-relaxed whitespace-pre-wrap">{value}</div>
  </div>
);
