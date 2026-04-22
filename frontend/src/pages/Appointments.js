import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useLang } from "../context/LangContext";
import { useAuth } from "../context/AuthContext";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Badge } from "../components/ui/badge";
import { Calendar } from "../components/ui/calendar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "../components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Plus, Trash2, CalendarClock } from "lucide-react";
import { toast } from "sonner";

export default function Appointments() {
  const { t } = useLang();
  const { user, formatApiError } = useAuth();
  const canEdit = ["admin", "doctor", "receptionist"].includes(user?.role);
  const [date, setDate] = useState(new Date());
  const [items, setItems] = useState([]);
  const [patients, setPatients] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ patient_id: "", appointment_date: "", reason: "", status: "scheduled" });

  const load = async () => {
    const d = date.toISOString().slice(0, 10);
    const [a, p] = await Promise.all([
      api.get("/appointments", { params: { date_from: `${d}T00:00`, date_to: `${d}T23:59` } }),
      api.get("/patients", { params: { limit: 100 } }),
    ]);
    setItems(a.data);
    setPatients(p.data.items);
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [date]);

  const submit = async () => {
    try {
      await api.post("/appointments", form);
      toast.success(t("success"));
      setOpen(false);
      setForm({ patient_id: "", appointment_date: "", reason: "", status: "scheduled" });
      load();
    } catch (e) {
      toast.error(formatApiError(e.response?.data?.detail));
    }
  };

  const remove = async (id) => {
    try {
      await api.delete(`/appointments/${id}`);
      toast.success(t("success"));
      load();
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };

  const statusColor = {
    scheduled: "bg-brand/10 text-brand",
    completed: "bg-chart-4/20 text-chart-4",
    cancelled: "bg-ink-soft/10 text-ink-soft",
    missed: "bg-critical/10 text-critical",
  };

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="text-sm text-ink-soft font-medium">{t("appointments")}</div>
          <h1 className="font-display text-3xl md:text-4xl font-bold text-ink mt-1">{t("appointments")}</h1>
        </div>
        {canEdit && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="bg-brand hover:bg-brand-hover text-white" data-testid="add-appointment-btn">
                <Plus size={16} className="me-1" /> {t("new_appointment")}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{t("new_appointment")}</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div>
                  <Label>{t("patient")}</Label>
                  <Select value={form.patient_id} onValueChange={(v) => setForm({ ...form, patient_id: v })}>
                    <SelectTrigger data-testid="appointment-patient-select"><SelectValue placeholder="—" /></SelectTrigger>
                    <SelectContent>
                      {patients.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>{t("date")}</Label>
                  <Input type="datetime-local" value={form.appointment_date} onChange={(e) => setForm({ ...form, appointment_date: e.target.value })} data-testid="appointment-date-input" />
                </div>
                <div>
                  <Label>{t("reason")}</Label>
                  <Input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>{t("cancel")}</Button>
                <Button className="bg-brand hover:bg-brand-hover text-white" onClick={submit} data-testid="save-appointment-btn">{t("save")}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="p-4 border border-sand bg-white">
          <Calendar mode="single" selected={date} onSelect={(d) => d && setDate(d)} className="mx-auto" data-testid="appointments-calendar" />
        </Card>

        <Card className="p-6 border border-sand bg-white lg:col-span-2">
          <div className="flex items-center gap-2 mb-4">
            <CalendarClock className="text-brand" size={20} />
            <h3 className="font-display text-lg font-semibold text-ink">
              {date.toISOString().slice(0, 10)}
            </h3>
            <span className="text-ink-soft text-sm">({items.length})</span>
          </div>
          <div className="space-y-2">
            {items.length === 0 && <div className="text-ink-soft text-sm py-4">{t("no_data")}</div>}
            {items.map((a) => (
              <div key={a.id} className="flex items-center justify-between p-3 border border-sand rounded-lg hover:bg-cream/60" data-testid={`appointment-${a.id}`}>
                <div className="flex items-center gap-3">
                  <div className="text-sm font-mono font-semibold text-brand">{(a.appointment_date || "").slice(11, 16)}</div>
                  <div>
                    <div className="font-medium text-ink">{a.patient_name}</div>
                    <div className="text-xs text-ink-soft">{a.reason || "—"}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className={`${statusColor[a.status]} border-0`}>{t(a.status)}</Badge>
                  {canEdit && (
                    <Button size="sm" variant="ghost" className="text-critical" onClick={() => remove(a.id)} data-testid={`delete-appointment-${a.id}`}>
                      <Trash2 size={14} />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
