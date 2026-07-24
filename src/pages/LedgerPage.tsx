import { useState, useMemo } from 'react';
import { useCompta } from '@/contexts/ComptaContext';
import type { Entry } from '@/types/compta';
import { formatMoney, calcBalance, openingBalance, entryMonthKey, monthKeyLabel } from '@/lib/finance';
import { exportMonthCSV } from '@/lib/exportUtils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Plus, Ban, Trash2, Download, ChevronDown, ChevronUp, BookmarkCheck, Pencil } from 'lucide-react';
import { toast } from 'sonner';

type FormState = { date: string; description: string; type: 'income' | 'expense'; amount: string };

function entryToForm(e: Entry): FormState {
  return { date: e.date, description: e.description, type: e.type, amount: String(e.amount) };
}

function EntryFormFields({
  form,
  setForm,
  templates,
}: {
  form: FormState;
  setForm: (f: FormState) => void;
  templates: string[];
}) {
  return (
    <div className="space-y-4 pt-2">
      {templates.length > 0 && (
        <div>
          <Label className="text-sm mb-1.5 block">Modèles mémorisés</Label>
          <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
            {templates.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setForm({ ...form, description: t })}
                className="text-xs px-2 py-1 rounded border border-border hover:bg-muted transition-colors text-left"
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      )}
      <Separator />
      <div className="space-y-1.5">
        <Label htmlFor="eDate" className="text-sm">Date</Label>
        <Input id="eDate" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="eDesc" className="text-sm">Description</Label>
        <Input
          id="eDesc"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="Libellé de l'opération"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-sm">Type</Label>
          <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v as 'income' | 'expense' })}>
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="income">Recette</SelectItem>
              <SelectItem value="expense">Dépense</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="eAmount" className="text-sm">Montant (FCFA)</Label>
          <Input
            id="eAmount"
            type="number"
            min="0"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            placeholder="0"
          />
        </div>
      </div>
    </div>
  );
}

export default function LedgerPage() {
  const { activeOrg, activeMonthKey, addEntry, updateEntry, cancelEntry, deleteEntry, dispatch } = useCompta();

  const [addOpen, setAddOpen] = useState(false);
  const [editEntry, setEditEntry] = useState<Entry | null>(null);
  const [newTemplate, setNewTemplate] = useState('');
  const [sortAsc, setSortAsc] = useState(true);

  const emptyForm = (): FormState => ({
    date: activeMonthKey ? `${activeMonthKey}-01` : new Date().toISOString().slice(0, 10),
    description: '',
    type: 'income',
    amount: '',
  });

  const [addForm, setAddForm] = useState<FormState>(emptyForm);
  const [editForm, setEditForm] = useState<FormState>(emptyForm);

  const entries = useMemo(() => {
    if (!activeOrg || !activeMonthKey) return [];
    return activeOrg.entries
      .filter((e) => entryMonthKey(e) === activeMonthKey)
      .sort((a, b) => (sortAsc ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)));
  }, [activeOrg, activeMonthKey, sortAsc]);

  const { income, expense, balance } = useMemo(() => {
    if (!activeOrg || !activeMonthKey) return { income: 0, expense: 0, balance: 0 };
    return calcBalance(activeOrg.entries.filter((e) => entryMonthKey(e) === activeMonthKey));
  }, [activeOrg, activeMonthKey]);

  const opening = useMemo(() => {
    if (!activeOrg || !activeMonthKey) return 0;
    return openingBalance(activeOrg.entries, activeMonthKey);
  }, [activeOrg, activeMonthKey]);

  function validateForm(f: FormState): number | null {
    const amount = parseFloat(f.amount);
    if (!f.date || !f.description.trim() || Number.isNaN(amount) || amount <= 0) return null;
    return amount;
  }

  function handleAddEntry() {
    const amount = validateForm(addForm);
    if (amount === null) { toast.error('Veuillez remplir tous les champs correctement'); return; }
    addEntry({ date: addForm.date, description: addForm.description.trim(), type: addForm.type, amount });
    setAddForm(emptyForm());
    setAddOpen(false);
    toast.success('Écriture ajoutée');
  }

  function openEditDialog(e: Entry) {
    setEditEntry(e);
    setEditForm(entryToForm(e));
  }

  function handleUpdateEntry() {
    if (!editEntry) return;
    const amount = validateForm(editForm);
    if (amount === null) { toast.error('Veuillez remplir tous les champs correctement'); return; }
    updateEntry({ ...editEntry, date: editForm.date, description: editForm.description.trim(), type: editForm.type, amount });
    setEditEntry(null);
    toast.success('Écriture modifiée');
  }

  function handleAddTemplate() {
    if (!newTemplate.trim() || !activeOrg) return;
    dispatch({ type: 'ADD_TEMPLATE', orgId: activeOrg.id, template: newTemplate.trim() });
    setNewTemplate('');
    toast.success('Modèle ajouté');
  }

  if (!activeOrg || !activeMonthKey) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <p className="text-muted-foreground text-sm">Sélectionnez un mois dans la barre latérale.</p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="px-6 py-6 max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">{activeOrg.profile.name}</p>
            <h1 className="text-xl font-semibold mt-0.5">{monthKeyLabel(activeMonthKey)}</h1>
            {activeOrg.profile.bankAccount && (
              <p className="text-xs text-muted-foreground mt-0.5">{activeOrg.profile.bankAccount}</p>
            )}
          </div>
          <div className="flex gap-2 flex-wrap shrink-0">
            <Button variant="outline" size="sm" onClick={() => exportMonthCSV(activeOrg, activeMonthKey)}>
              <Download className="h-4 w-4 mr-1.5" />
              CSV
            </Button>

            {/* Add dialog */}
            <Dialog open={addOpen} onOpenChange={(o) => { setAddOpen(o); if (o) setAddForm(emptyForm()); }}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="h-4 w-4 mr-1.5" />
                  Nouvelle écriture
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
                <DialogHeader>
                  <DialogTitle>Ajouter une écriture</DialogTitle>
                </DialogHeader>
                <EntryFormFields form={addForm} setForm={setAddForm} templates={activeOrg.templates} />
                <Button className="w-full mt-2" onClick={handleAddEntry}>Enregistrer</Button>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Edit dialog — controlled externally, no Trigger */}
        <Dialog open={editEntry !== null} onOpenChange={(o) => { if (!o) setEditEntry(null); }}>
          <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
            <DialogHeader>
              <DialogTitle>Modifier l'écriture</DialogTitle>
            </DialogHeader>
            <EntryFormFields form={editForm} setForm={setEditForm} templates={activeOrg.templates} />
            <Button className="w-full mt-2" onClick={handleUpdateEntry}>Enregistrer les modifications</Button>
          </DialogContent>
        </Dialog>

        {/* Balance summary */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Solde ouverture', value: opening, pos: false, neg: false },
            { label: 'Recettes', value: income, pos: true, neg: false },
            { label: 'Dépenses', value: expense, pos: false, neg: true },
            { label: 'Solde clôture', value: opening + balance, pos: false, neg: false },
          ].map((item) => (
            <Card key={item.label} className="shadow-none border-border">
              <CardContent className="pt-4 pb-4">
                <p className="text-xs text-muted-foreground">{item.label}</p>
                <p className={`text-base font-semibold mt-1 ${item.pos ? 'amount-income' : item.neg ? 'amount-expense' : ''}`}>
                  {formatMoney(item.value)}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Ledger table */}
        <Card className="shadow-none border-border">
          <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-base font-medium">Écritures</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs text-muted-foreground"
              onClick={() => setSortAsc(!sortAsc)}
            >
              {sortAsc ? <ChevronUp className="h-3 w-3 mr-1" /> : <ChevronDown className="h-3 w-3 mr-1" />}
              Date
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {entries.length === 0 ? (
              <p className="px-5 py-8 text-sm text-muted-foreground text-center">Aucune écriture pour ce mois.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px]">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="px-5 py-2.5 text-left text-xs font-medium text-muted-foreground whitespace-nowrap">Date</th>
                      <th className="px-3 py-2.5 text-left text-xs font-medium text-muted-foreground whitespace-nowrap">Description</th>
                      <th className="px-3 py-2.5 text-right text-xs font-medium text-muted-foreground whitespace-nowrap">Montant</th>
                      <th className="px-5 py-2.5 text-right text-xs font-medium text-muted-foreground whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((e) => (
                      <tr
                        key={e.id}
                        className={`border-b border-border last:border-0 hover:bg-muted/30 transition-colors ${e.cancelled ? 'opacity-50' : ''}`}
                      >
                        <td className="px-5 py-3 text-sm whitespace-nowrap text-muted-foreground">{e.date}</td>
                        <td className={`px-3 py-3 text-sm ${e.cancelled ? 'entry-cancelled' : ''}`}>
                          <span className="break-words">{e.description}</span>
                        </td>
                        <td className={`px-3 py-3 text-sm font-medium text-right whitespace-nowrap ${e.cancelled ? 'line-through opacity-50' : e.type === 'income' ? 'amount-income' : 'amount-expense'}`}>
                          {e.type === 'income' ? '+' : '-'}{formatMoney(e.amount)}
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-end gap-1">
                            {/* Edit */}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-muted-foreground hover:text-foreground"
                              title="Modifier"
                              onClick={() => openEditDialog(e)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            {/* Cancel / Restore */}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-muted-foreground hover:text-warning"
                              title={e.cancelled ? 'Réactiver' : 'Annuler'}
                              onClick={() => cancelEntry(e.id)}
                            >
                              <Ban className="h-3.5 w-3.5" />
                            </Button>
                            {/* Delete */}
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" title="Supprimer">
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-sm">
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Supprimer cette écriture ?</AlertDialogTitle>
                                  <AlertDialogDescription>Cette action est irréversible.</AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Annuler</AlertDialogCancel>
                                  <AlertDialogAction
                                    className="bg-destructive text-destructive-foreground"
                                    onClick={() => deleteEntry(e.id)}
                                  >
                                    Supprimer
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Templates */}
        <Card className="shadow-none border-border">
          <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-base font-medium">Activités mémorisées</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {activeOrg.templates.map((t) => (
                <div key={t} className="flex items-center gap-1 text-xs px-2 py-1 rounded border border-border bg-muted/30">
                  <span>{t}</span>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'REMOVE_TEMPLATE', orgId: activeOrg.id, template: t })}
                    className="text-muted-foreground hover:text-destructive ml-1"
                  >×</button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                value={newTemplate}
                onChange={(e) => setNewTemplate(e.target.value)}
                placeholder="Nouveau modèle de libellé"
                className="h-8 text-sm flex-1"
                onKeyDown={(e) => e.key === 'Enter' && handleAddTemplate()}
              />
              <Button variant="outline" size="sm" onClick={handleAddTemplate} disabled={!newTemplate.trim()}>
                <BookmarkCheck className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
