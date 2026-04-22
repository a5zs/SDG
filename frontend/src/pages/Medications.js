import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useLang } from "../context/LangContext";
import { useAuth } from "../context/AuthContext";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Badge } from "../components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "../components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { Plus, Trash2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

export default function Medications() {
  const { t } = useLang();
  const { user, formatApiError } = useAuth();
  const canEdit = ["admin", "doctor"].includes(user?.role);
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", dosage: "", category: "", stock: 0, conflicts_with: [], notes: "" });
  const [conflictsInput, setConflictsInput] = useState("");
  const [checkList, setCheckList] = useState("");
  const [conflicts, setConflicts] = useState([]);

  const load = async () => {
    const { data } = await api.get("/medications");
    setItems(data);
  };
  useEffect(() => { load(); }, []);

  const submit = async () => {
    try {
      await api.post("/medications", {
        ...form,
        stock: Number(form.stock) || 0,
        conflicts_with: conflictsInput.split(",").map((x) => x.trim()).filter(Boolean),
      });
      toast.success(t("success"));
      setOpen(false);
      setForm({ name: "", dosage: "", category: "", stock: 0, conflicts_with: [], notes: "" });
      setConflictsInput("");
      load();
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };

  const remove = async (id) => {
    try {
      await api.delete(`/medications/${id}`);
      toast.success(t("success"));
      load();
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };

  const runCheck = async () => {
    const meds = checkList.split(",").map((x) => x.trim()).filter(Boolean);
    const { data } = await api.post("/medications/check-conflicts", { medications: meds });
    setConflicts(data.conflicts);
    if (data.conflicts.length === 0) toast.success(t("no_conflicts"));
    else toast.error(`${data.conflicts.length} ${t("conflict_detected")}`);
  };

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="text-sm text-ink-soft font-medium">{t("medications")}</div>
          <h1 className="font-display text-3xl md:text-4xl font-bold text-ink mt-1">{t("medications")}</h1>
        </div>
        {canEdit && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="bg-brand hover:bg-brand-hover text-white" data-testid="add-medication-btn">
                <Plus size={16} className="me-1" /> {t("new_medication")}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{t("new_medication")}</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div><Label>{t("name")}</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="med-name-input" /></div>
                <div><Label>{t("dosage")}</Label><Input value={form.dosage} onChange={(e) => setForm({ ...form, dosage: e.target.value })} /></div>
                <div><Label>{t("category")}</Label><Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></div>
                <div><Label>{t("stock")}</Label><Input type="number" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} /></div>
                <div><Label>{t("conflicts_with")} (comma)</Label><Input value={conflictsInput} onChange={(e) => setConflictsInput(e.target.value)} /></div>
                <div><Label>{t("notes")}</Label><Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>{t("cancel")}</Button>
                <Button className="bg-brand text-white hover:bg-brand-hover" onClick={submit} data-testid="save-medication-btn">{t("save")}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </header>

      <Card className="p-6 border border-sand bg-white">
        <div className="flex items-center gap-2 mb-3">
          <AlertTriangle className="text-warn" size={18} />
          <h3 className="font-display text-lg font-semibold text-ink">{t("check_conflicts")}</h3>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Input placeholder="Aspirin, Warfarin" className="flex-1 min-w-[260px]" value={checkList} onChange={(e) => setCheckList(e.target.value)} data-testid="conflict-check-input" />
          <Button variant="outline" onClick={runCheck} data-testid="conflict-check-btn">{t("check_conflicts")}</Button>
        </div>
        {conflicts.length > 0 && (
          <div className="mt-3 space-y-1">
            {conflicts.map((c, i) => (
              <div key={i} className="bg-critical/10 text-critical px-3 py-2 rounded-lg text-sm">
                {c.a} ↔ {c.b} — {c.reason}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-4 border border-sand bg-white">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("name")}</TableHead>
                <TableHead>{t("category")}</TableHead>
                <TableHead>{t("dosage")}</TableHead>
                <TableHead>{t("stock")}</TableHead>
                <TableHead>{t("conflicts_with")}</TableHead>
                <TableHead className="text-end">{t("actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.length === 0 && <TableRow><TableCell colSpan={6} className="text-center py-6 text-ink-soft">{t("no_data")}</TableCell></TableRow>}
              {items.map((m) => (
                <TableRow key={m.id} className="hover:bg-cream/60">
                  <TableCell className="font-medium">{m.name}</TableCell>
                  <TableCell>{m.category || "—"}</TableCell>
                  <TableCell>{m.dosage || "—"}</TableCell>
                  <TableCell>{m.stock}</TableCell>
                  <TableCell>
                    <div className="flex gap-1 flex-wrap">
                      {(m.conflicts_with || []).map((c, i) => (
                        <Badge key={i} className="bg-critical/10 text-critical border-0">{c}</Badge>
                      ))}
                      {(!m.conflicts_with || m.conflicts_with.length === 0) && <span className="text-ink-soft text-sm">—</span>}
                    </div>
                  </TableCell>
                  <TableCell className="text-end">
                    {canEdit && (
                      <Button size="sm" variant="ghost" className="text-critical" onClick={() => remove(m.id)} data-testid={`delete-med-${m.id}`}>
                        <Trash2 size={14} />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
