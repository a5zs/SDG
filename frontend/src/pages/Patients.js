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
import { Switch } from "../components/ui/switch";
import { Plus, Search, Trash2, Eye, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

const empty = {
  name: "", age: "", gender: "male", phone: "", address: "", blood_type: "",
  disease_type: "", disease_stage: "", medical_history: "", allergies: "",
  medications: [], notes: "", is_critical: false, health_status: "",
};

export default function Patients() {
  const { t } = useLang();
  const { user, formatApiError } = useAuth();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0 });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [medsInput, setMedsInput] = useState("");

  const canEdit = ["admin", "doctor", "receptionist"].includes(user?.role);
  const canDelete = ["admin", "doctor"].includes(user?.role);

  const load = async () => {
    const { data } = await api.get("/patients", { params: { q, page, limit: 20 } });
    setData(data);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [page]);

  const submit = async () => {
    try {
      const payload = {
        ...form,
        age: form.age ? Number(form.age) : null,
        medications: medsInput.split(",").map((x) => x.trim()).filter(Boolean),
      };
      await api.post("/patients", payload);
      toast.success(t("success"));
      setOpen(false); setForm(empty); setMedsInput("");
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
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="bg-brand hover:bg-brand-hover text-white" data-testid="add-patient-btn">
                <Plus size={16} className="me-1" /> {t("add_patient")}
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
              <DialogHeader><DialogTitle>{t("add_patient")}</DialogTitle></DialogHeader>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label>{t("name")}</Label>
                  <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="patient-name-input" />
                </div>
                <div>
                  <Label>{t("age")}</Label>
                  <Input type="number" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} data-testid="patient-age-input" />
                </div>
                <div>
                  <Label>{t("gender")}</Label>
                  <Select value={form.gender} onValueChange={(v) => setForm({ ...form, gender: v })}>
                    <SelectTrigger data-testid="patient-gender-select"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="male">{t("male")}</SelectItem>
                      <SelectItem value="female">{t("female")}</SelectItem>
                      <SelectItem value="other">{t("other")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>{t("phone")}</Label>
                  <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} data-testid="patient-phone-input" />
                </div>
                <div className="md:col-span-2">
                  <Label>{t("address")}</Label>
                  <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                </div>
                <div>
                  <Label>{t("blood_type")}</Label>
                  <Select value={form.blood_type} onValueChange={(v) => setForm({ ...form, blood_type: v })}>
                    <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                    <SelectContent>
                      {["A+","A-","B+","B-","AB+","AB-","O+","O-"].map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>{t("disease_type")}</Label>
                  <Select value={form.disease_type} onValueChange={(v) => setForm({ ...form, disease_type: v })}>
                    <SelectTrigger data-testid="patient-disease-select"><SelectValue placeholder="—" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cancer">{t("cancer")}</SelectItem>
                      <SelectItem value="diabetes">{t("diabetes")}</SelectItem>
                      <SelectItem value="hypertension">{t("hypertension")}</SelectItem>
                      <SelectItem value="other">{t("other")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>{t("stage")}</Label>
                  <Input value={form.disease_stage} onChange={(e) => setForm({ ...form, disease_stage: e.target.value })} />
                </div>
                <div className="md:col-span-2">
                  <Label>{t("medical_history")}</Label>
                  <Textarea value={form.medical_history} onChange={(e) => setForm({ ...form, medical_history: e.target.value })} />
                </div>
                <div className="md:col-span-2">
                  <Label>{t("allergies")}</Label>
                  <Input value={form.allergies} onChange={(e) => setForm({ ...form, allergies: e.target.value })} />
                </div>
                <div className="md:col-span-2">
                  <Label>{t("medications_list")} (comma separated)</Label>
                  <Input value={medsInput} onChange={(e) => setMedsInput(e.target.value)} />
                </div>
                <div className="md:col-span-2">
                  <Label>{t("notes")}</Label>
                  <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                </div>
                <div className="flex items-center gap-3 md:col-span-2">
                  <Switch checked={form.is_critical} onCheckedChange={(v) => setForm({ ...form, is_critical: v })} data-testid="patient-critical-switch" />
                  <span className="text-sm text-ink">{t("critical_case")}</span>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>{t("cancel")}</Button>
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
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && load()}
              placeholder={t("search")}
              className="ps-9"
              data-testid="patient-search-input"
            />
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
              {data.items.map((p) => (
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
                  <TableCell>{p.disease_type ? t(p.disease_type) || p.disease_type : "—"}</TableCell>
                  <TableCell>
                    {p.is_critical ? (
                      <Badge className="bg-critical/10 text-critical border-0 gap-1">
                        <AlertTriangle size={12} /> {t("critical_case")}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="border-sand text-ink-soft">—</Badge>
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
              ))}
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
