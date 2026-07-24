import { useState, useMemo, useCallback } from 'react';
import { useCompta } from '@/contexts/ComptaContext';
import type { BankMovement, BankStatement, ReconciliationMatch } from '@/types/compta';
import { formatMoney, entryMonthKey, monthKeyLabel } from '@/lib/finance';
import { reconcile, parseBankText } from '@/lib/reconciliation';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from '@/components/ui/tooltip';
import { Upload, FileText, CheckCircle2, AlertCircle, Circle, RefreshCw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';

type ParsedLine = {
  date: string;
  description: string;
  type: 'income' | 'expense';
  amount: number;
};

function MatchBadge({ level, confidence }: { level: ReconciliationMatch['level']; confidence: number }) {
  const styles: Record<string, string> = {
    high: 'match-high',
    medium: 'match-medium',
    low: 'text-muted-foreground',
    none: 'text-muted-foreground',
  };
  const icons = {
    high: <CheckCircle2 className="h-3.5 w-3.5" />,
    medium: <AlertCircle className="h-3.5 w-3.5" />,
    low: <Circle className="h-3.5 w-3.5" />,
    none: <Circle className="h-3.5 w-3.5 opacity-30" />,
  };
  const labels = { high: 'Élevée', medium: 'Moyenne', low: 'Faible', none: 'Aucune' };

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className={`flex items-center gap-1 text-xs font-medium ${styles[level]}`}>
            {icons[level]}
            {confidence}%
          </span>
        </TooltipTrigger>
        <TooltipContent>
          <p className="text-xs">Confiance : {labels[level]}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export default function ReconciliationPage() {
  const { activeOrg, activeMonthKey, dispatch } = useCompta();

  const [bankText, setBankText] = useState('');
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);

  // Last validated action to allow undo: store the removed movement and the entry id that was toggled
  const [lastValidated, setLastValidated] = useState<null | { movement: BankMovement; entryId: string }>(null);

  const statement = activeMonthKey ? activeOrg?.bankStatements[activeMonthKey] : null;
  const movements: BankMovement[] = statement?.movements ?? [];

  const monthEntries = useMemo(() => {
    if (!activeOrg || !activeMonthKey) return [];
    return activeOrg.entries.filter((e) => entryMonthKey(e) === activeMonthKey && !e.cancelled);
  }, [activeOrg, activeMonthKey]);

  const matches: ReconciliationMatch[] = useMemo(() => reconcile(movements, monthEntries), [movements, monthEntries]);

  const matchedCount = matches.filter((m) => m.entryId !== null).length;
  const unmatchedCount = movements.length - matchedCount;

  // ── File parsing ─────────────────────────────────────────────────────────────

  async function parseFile(file: File): Promise<ParsedLine[]> {
    const name = file.name.toLowerCase();

    // Excel / CSV
    if (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.csv')) {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1 }) as unknown[][];
      // Convert to text and parse
      const text = rows.map((r) => (r as unknown[]).join(' ')).join('\n');
      return parseBankText(text);
    }

    // Word / text
    if (name.endsWith('.docx') || name.endsWith('.doc') || name.endsWith('.txt')) {
      const text = await file.text().catch(() => '');
      return parseBankText(text);
    }

    // PDF or image — read as text (binary content, extract numbers)
    if (name.endsWith('.pdf') || /\.(png|jpg|jpeg|gif|bmp|webp)$/.test(name)) {
      // Try plain text extraction (works for text-based PDFs)
      const text = await file.text().catch(() => '');
      const lines = parseBankText(text);
      if (lines.length > 0) return lines;
      toast.warning('Extraction PDF/image limitée. Collez le texte manuellement si besoin.');
      return [];
    }

    // Fallback: try as text
    const text = await file.text().catch(() => '');
    return parseBankText(text);
  }

  async function handleFiles(files: FileList | File[]) {
    if (!activeOrg || !activeMonthKey) return;
    setProcessing(true);
    try {
      const all: ParsedLine[] = [];
      for (const file of Array.from(files)) {
        const lines = await parseFile(file);
        all.push(...lines);
      }
      if (all.length === 0) {
        toast.error('Aucune donnée extraite du fichier. Essayez de coller le texte.');
        setProcessing(false);
        return;
      }
      applyParsedLines(all);
      toast.success(`${all.length} mouvement(s) importé(s)`);
    } catch (err) {
      toast.error('Erreur lors de la lecture du fichier');
    }
    setProcessing(false);
  }

  function handleTextImport() {
    if (!bankText.trim()) { toast.error('Collez le texte du relevé'); return; }
    const lines = parseBankText(bankText);
    if (lines.length === 0) { toast.error('Aucun mouvement détecté dans le texte'); return; }
    applyParsedLines(lines);
    setBankText('');
    toast.success(`${lines.length} mouvement(s) importé(s)`);
  }

  function applyParsedLines(lines: ParsedLine[]) {
    if (!activeOrg || !activeMonthKey) return;
    const newMovements: BankMovement[] = lines.map((l) => ({
      id: crypto.randomUUID(),
      date: l.date,
      description: l.description,
      type: l.type,
      amount: l.amount,
    }));
    const newStatement: BankStatement = {
      accountNumber: activeOrg.profile.bankAccount,
      accountMatch: true,
      importedAt: new Date().toISOString(),
      movements: [...movements, ...newMovements],
    };
    dispatch({ type: 'SET_BANK_STATEMENT', orgId: activeOrg.id, monthKey: activeMonthKey, statement: newStatement });
  }

  function clearMovements() {
    if (!activeOrg || !activeMonthKey) return;
    dispatch({
      type: 'SET_BANK_STATEMENT',
      orgId: activeOrg.id,
      monthKey: activeMonthKey,
      statement: { accountNumber: activeOrg.profile.bankAccount, accountMatch: null, importedAt: '', movements: [] },
    });
    toast.info('Relevé effacé');
  }

    // Undo last validation: re-add the movement and toggle entry back
    function undoLast() {
      if (!activeOrg || !activeMonthKey || !lastValidated) return;
      try {
        // toggle the entry back (CANCEL_ENTRY toggles)
        dispatch({ type: 'CANCEL_ENTRY', orgId: activeOrg.id, entryId: lastValidated.entryId });
        // re-add removed movement to the statement (prepend)
        const s = statement ?? { accountNumber: activeOrg.profile.bankAccount, accountMatch: null, importedAt: '', movements: [] };
        const newStatement = { ...s, movements: [lastValidated.movement, ...s.movements] };
        dispatch({ type: 'SET_BANK_STATEMENT', orgId: activeOrg.id, monthKey: activeMonthKey, statement: newStatement });
        setLastValidated(null);
        toast.success('Validation annulée');
      } catch (err) {
        toast.error('Impossible d\'annuler');
      }
    }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files.length > 0) handleFiles(e.dataTransfer.files);
  }

  if (!activeOrg || !activeMonthKey) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <p className="text-muted-foreground text-sm">Sélectionnez un mois dans la barre latérale.</p>
      </div>
    );
  }

  const matchPercent = movements.length > 0 ? Math.round((matchedCount / movements.length) * 100) : 0;

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="px-6 py-6 max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">{activeOrg.profile.name}</p>
            <h1 className="text-xl font-semibold mt-0.5">Rapprochement — {monthKeyLabel(activeMonthKey)}</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Importez un relevé bancaire (PDF, Excel, Image, Word ou texte). L'application rapproche les montants, puis affine par description.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {lastValidated && (
              <Button size="sm" variant="ghost" onClick={undoLast} className="text-xs h-7">
                Annuler dernière validation
              </Button>
            )}
          </div>
        </div>

        {/* Import zone */}
        <Card className="shadow-none border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-medium">Importer un relevé</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Drop zone */}
            <div
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              className={`border border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer ${
                dragging ? 'border-primary bg-muted/30' : 'border-border hover:border-primary/50 hover:bg-muted/10'
              }`}
              onClick={() => document.getElementById('bankFileInput')?.click()}
            >
              <Upload className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm font-medium">Glissez un fichier ici ou cliquez pour parcourir</p>
              <p className="text-xs text-muted-foreground mt-1">PDF, Excel (.xlsx/.xls), CSV, Word (.docx), Image (PNG, JPG)</p>
              {processing && <p className="text-xs text-primary mt-2 animate-pulse">Analyse en cours…</p>}
              <input
                id="bankFileInput"
                type="file"
                className="hidden"
                accept=".pdf,.xlsx,.xls,.csv,.docx,.doc,.txt,.png,.jpg,.jpeg,.gif,.bmp,.webp"
                multiple
                onChange={(e) => e.target.files && handleFiles(e.target.files)}
              />
            </div>

            <Separator className="my-1" />

            {/* Manual text paste */}
            <div className="space-y-2">
              <p className="text-sm font-medium">Ou collez le texte extrait</p>
              <Textarea
                value={bankText}
                onChange={(e) => setBankText(e.target.value)}
                placeholder="Collez ici le texte copié de votre relevé bancaire (PDF texte, email, etc.)…"
                rows={5}
                className="text-sm font-mono"
              />
              <Button variant="outline" size="sm" onClick={handleTextImport} disabled={!bankText.trim()}>
                <FileText className="h-4 w-4 mr-1.5" />
                Analyser le texte
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Results */}
        {movements.length > 0 && (
          <>
            {/* Summary */}
            <div className="grid grid-cols-3 gap-3">
              <Card className="shadow-none border-border">
                <CardContent className="pt-4 pb-4">
                  <p className="text-xs text-muted-foreground">Mouvements</p>
                  <p className="text-xl font-semibold mt-1">{movements.length}</p>
                </CardContent>
              </Card>
              <Card className="shadow-none border-border">
                <CardContent className="pt-4 pb-4">
                  <p className="text-xs text-muted-foreground">Rapprochés</p>
                  <p className="text-xl font-semibold mt-1 match-high">{matchedCount}</p>
                </CardContent>
              </Card>
              <Card className="shadow-none border-border">
                <CardContent className="pt-4 pb-4">
                  <p className="text-xs text-muted-foreground">Non rapprochés</p>
                  <p className="text-xl font-semibold mt-1 amount-expense">{unmatchedCount}</p>
                </CardContent>
              </Card>
            </div>

            <div className="flex items-center gap-3">
              <Progress value={matchPercent} className="flex-1 h-1.5" />
              <span className="text-sm text-muted-foreground shrink-0">{matchPercent}%</span>
              <Button variant="ghost" size="sm" className="text-xs text-destructive h-7" onClick={clearMovements}>
                <Trash2 className="h-3.5 w-3.5 mr-1" />
                Effacer
              </Button>
            </div>

            {/* Reconciliation table */}
            <Card className="shadow-none border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-medium">Détail du rapprochement</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px]">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="px-5 py-2.5 text-left text-xs font-medium text-muted-foreground whitespace-nowrap">Date relevé</th>
                        <th className="px-3 py-2.5 text-left text-xs font-medium text-muted-foreground whitespace-nowrap">Description relevé</th>
                        <th className="px-3 py-2.5 text-right text-xs font-medium text-muted-foreground whitespace-nowrap">Montant</th>
                        <th className="px-3 py-2.5 text-left text-xs font-medium text-muted-foreground whitespace-nowrap">Écriture correspondante</th>
                        <th className="px-5 py-2.5 text-center text-xs font-medium text-muted-foreground whitespace-nowrap">Confiance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {movements.map((mov) => {
                        const match = matches.find((m) => m.bankMovementId === mov.id);
                        const matchedEntry = match?.entryId ? monthEntries.find((e) => e.id === match.entryId) : null;
                        return (
                          <tr key={mov.id} className="border-b border-border last:border-0 hover:bg-muted/20 transition-colors">
                            <td className="px-5 py-3 text-sm whitespace-nowrap text-muted-foreground">{mov.date}</td>
                            <td className="px-3 py-3 text-sm max-w-[200px]">
                              <span className="truncate block" title={mov.description}>{mov.description}</span>
                            </td>
                            <td className={`px-3 py-3 text-sm font-medium text-right whitespace-nowrap ${mov.type === 'income' ? 'amount-income' : 'amount-expense'}`}>
                              {mov.type === 'income' ? '+' : '-'}{formatMoney(mov.amount)}
                            </td>
                            <td className="px-3 py-3 text-sm max-w-[220px]">
                              {matchedEntry ? (
                                <div className="flex items-center justify-between gap-2">
                                  <span className="truncate block text-foreground" title={matchedEntry.description}>
                                    {matchedEntry.description}
                                  </span>
                                  <div className="flex items-center gap-2">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="text-xs h-7"
                                      onClick={async () => {
                                        // Validate: mark the entry as cancelled (consumed) and remove the bank movement
                                        if (!activeOrg || !activeMonthKey || !statement) return;
                                        try {
                                          // mark entry cancelled so it's no longer eligible
                                          dispatch({ type: 'CANCEL_ENTRY', orgId: activeOrg.id, entryId: matchedEntry.id });
                                          // remove movement from statement
                                          const newStatement = { ...statement, movements: statement.movements.filter((mm) => mm.id !== mov.id) };
                                          dispatch({ type: 'SET_BANK_STATEMENT', orgId: activeOrg.id, monthKey: activeMonthKey, statement: newStatement });

                                          // save for undo
                                          setLastValidated({ movement: mov, entryId: matchedEntry.id });

                                          toast.success('Mouvement validé — Annuler disponible');
                                        } catch (err) {
                                          toast.error('Impossible de valider');
                                        }
                                      }}
                                    >
                                      Valider
                                    </Button>
                                  </div>
                                </div>
                              ) : (
                                <span className="text-muted-foreground text-xs italic">Non rapproché</span>
                              )}
                            </td>
                            <td className="px-5 py-3 text-center">
                              {match ? (
                                <MatchBadge level={match.level} confidence={match.confidence} />
                              ) : (
                                <span className="text-xs text-muted-foreground">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </>
        )}

        {movements.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <RefreshCw className="h-10 w-10 text-muted-foreground/30 mb-3" />
            <p className="text-sm text-muted-foreground">Aucun relevé importé pour ce mois.</p>
            <p className="text-xs text-muted-foreground mt-1">Importez un fichier ou collez le texte ci-dessus.</p>
          </div>
        )}
      </div>
    </div>
  );
}
