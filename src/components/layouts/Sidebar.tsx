import { useState } from 'react';
import { useCompta } from '@/contexts/ComptaContext';
import { monthKeyLabel, exerciseMonthKeys } from '@/lib/finance';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Plus, Archive, BookOpen } from 'lucide-react';
import { toast } from 'sonner';

interface SidebarProps {
  onNavClick?: () => void;
}

export default function Sidebar({ onNavClick }: SidebarProps) {
  const { state, activeOrg, activeExercise, exerciseMonths, dispatch, addExercise, setActiveExercise } = useCompta();
  const selectedMonth = state.selectedMonth;

  const [newOrgName, setNewOrgName] = useState('');
  const [orgDialogOpen, setOrgDialogOpen] = useState(false);

  const [exStart, setExStart] = useState('');
  const [exEnd, setExEnd] = useState('');
  const [exLabel, setExLabel] = useState('');
  const [exDialogOpen, setExDialogOpen] = useState(false);

  function handleAddOrg() {
    if (!newOrgName.trim()) return;
    dispatch({ type: 'ADD_ORG', name: newOrgName.trim() });
    setNewOrgName('');
    setOrgDialogOpen(false);
    toast.success(`Organisme « ${newOrgName.trim()} » créé`);
  }

  function handleAddExercise() {
    if (!exStart || !exEnd) { toast.error('Veuillez renseigner les dates de début et de fin'); return; }
    if (exStart >= exEnd) { toast.error('La date de fin doit être postérieure à la date de début'); return; }
    const label = exLabel.trim() || `${exStart.slice(0, 7)} → ${exEnd.slice(0, 7)}`;
    addExercise(exStart, exEnd, label);
    setExStart(''); setExEnd(''); setExLabel('');
    setExDialogOpen(false);
    toast.success('Exercice créé');
    onNavClick?.();
  }

  function handleArchiveExercise(exerciseId: string) {
    if (!activeOrg) return;
    dispatch({ type: 'ARCHIVE_EXERCISE', orgId: activeOrg.id, exerciseId });
    toast.success('Exercice archivé');
  }

  const archivedExercises = activeOrg?.exercises.filter((ex) => ex.archived) ?? [];
  const activeExercises = activeOrg?.exercises.filter((ex) => !ex.archived) ?? [];

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Brand */}
      <div className="px-5 py-5 flex items-center gap-3">
        <div className="w-8 h-8 rounded bg-primary flex items-center justify-center shrink-0">
          <span className="text-primary-foreground text-xs font-bold">CP</span>
        </div>
        <div className="min-w-0">
          <p className="font-semibold text-sm text-sidebar-foreground leading-none">Compta Pro</p>
          <p className="text-xs text-muted-foreground mt-0.5">Multi-organismes</p>
        </div>
      </div>

      <Separator />

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
        {/* Organisme selector */}
        <section>
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Organisme</p>
          <Select
            value={state.activeOrgId}
            onValueChange={(id) => { dispatch({ type: 'SET_ACTIVE_ORG', id }); onNavClick?.(); }}
          >
            <SelectTrigger className="w-full h-8 text-sm">
              <SelectValue placeholder="Choisir un organisme" />
            </SelectTrigger>
            <SelectContent>
              {state.organisms.map((org) => (
                <SelectItem key={org.id} value={org.id}>{org.profile.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {activeOrg && (
            <p className="text-xs text-muted-foreground mt-1.5 truncate">
              {activeOrg.profile.bankAccount || 'Compte non renseigné'}
            </p>
          )}

          {/* Add org dialog */}
          <Dialog open={orgDialogOpen} onOpenChange={setOrgDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="ghost" size="sm" className="w-full mt-2 justify-start text-xs text-muted-foreground h-7">
                <Plus className="h-3 w-3 mr-1.5" />
                Nouvel organisme
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-sm">
              <DialogHeader>
                <DialogTitle>Créer un organisme</DialogTitle>
              </DialogHeader>
              <div className="space-y-3 pt-2">
                <div>
                  <Label htmlFor="orgName" className="text-sm">Nom de l'organisme</Label>
                  <Input
                    id="orgName"
                    value={newOrgName}
                    onChange={(e) => setNewOrgName(e.target.value)}
                    placeholder="Ex : HAC BMS"
                    className="mt-1.5"
                    onKeyDown={(e) => e.key === 'Enter' && handleAddOrg()}
                  />
                </div>
                <Button className="w-full" onClick={handleAddOrg} disabled={!newOrgName.trim()}>Créer</Button>
              </div>
            </DialogContent>
          </Dialog>
        </section>

        <Separator />

        {/* Exercise selector */}
        <section>
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Exercice</p>

          {activeExercises.length > 0 && (
            <div className="space-y-1 mb-2">
              {activeExercises.map((ex) => (
                <div
                  key={ex.id}
                  className={`flex items-center justify-between rounded px-2 py-1.5 cursor-pointer transition-colors ${
                    ex.id === activeOrg?.activeExerciseId
                      ? 'bg-sidebar-accent text-sidebar-foreground'
                      : 'hover:bg-sidebar-accent/50 text-muted-foreground'
                  }`}
                  onClick={() => { setActiveExercise(ex.id); onNavClick?.(); }}
                >
                  <span className="text-xs font-medium truncate">{ex.label}</span>
                  {ex.id === activeOrg?.activeExerciseId && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-5 w-5 shrink-0 ml-1 text-muted-foreground hover:text-destructive"
                      onClick={(e) => { e.stopPropagation(); handleArchiveExercise(ex.id); }}
                      title="Archiver"
                    >
                      <Archive className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}

          {archivedExercises.length > 0 && (
            <div className="space-y-1 mb-2">
              <p className="text-xs text-muted-foreground px-2 mb-1">Archivés</p>
              {archivedExercises.map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center gap-1.5 px-2 py-1 opacity-50 cursor-pointer hover:opacity-70 transition-opacity"
                  onClick={() => { setActiveExercise(ex.id); onNavClick?.(); }}
                >
                  <Archive className="h-3 w-3 shrink-0" />
                  <span className="text-xs truncate">{ex.label}</span>
                </div>
              ))}
            </div>
          )}

          {/* New exercise dialog */}
          <Dialog open={exDialogOpen} onOpenChange={setExDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="ghost" size="sm" className="w-full justify-start text-xs text-muted-foreground h-7">
                <Plus className="h-3 w-3 mr-1.5" />
                Nouvel exercice
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-sm">
              <DialogHeader>
                <DialogTitle>Créer un exercice</DialogTitle>
              </DialogHeader>
              <div className="space-y-3 pt-2">
                <div>
                  <Label htmlFor="exLabel" className="text-sm">Libellé (optionnel)</Label>
                  <Input id="exLabel" value={exLabel} onChange={(e) => setExLabel(e.target.value)} placeholder="Ex : Exercice 2026-2027" className="mt-1.5" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="exStart" className="text-sm">Date de début</Label>
                    <Input id="exStart" type="date" value={exStart} onChange={(e) => setExStart(e.target.value)} className="mt-1.5" />
                  </div>
                  <div>
                    <Label htmlFor="exEnd" className="text-sm">Date de fin</Label>
                    <Input id="exEnd" type="date" value={exEnd} onChange={(e) => setExEnd(e.target.value)} className="mt-1.5" />
                  </div>
                </div>
                <Button className="w-full" onClick={handleAddExercise}>Créer l'exercice</Button>
              </div>
            </DialogContent>
          </Dialog>
        </section>

        <Separator />

        {/* Month navigation */}
        {exerciseMonths.length > 0 && (
          <section>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Mois</p>
            <div className="space-y-0.5">
              {exerciseMonths.map((mk, i) => (
                <button
                  key={mk}
                  type="button"
                  onClick={() => { dispatch({ type: 'SET_SELECTED_MONTH', index: i }); onNavClick?.(); }}
                  className={`w-full text-left px-2 py-1.5 rounded text-sm transition-colors ${
                    i === selectedMonth
                      ? 'bg-sidebar-accent font-medium text-sidebar-foreground'
                      : 'text-muted-foreground hover:bg-sidebar-accent/50'
                  }`}
                >
                  {monthKeyLabel(mk)}
                </button>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-3 border-t border-sidebar-border">
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start text-xs text-muted-foreground h-7"
          onClick={() => { dispatch({ type: 'RESET_DEMO' }); toast.info('Données démo rechargées'); onNavClick?.(); }}
        >
          <BookOpen className="h-3 w-3 mr-1.5" />
          Recharger la démo
        </Button>
      </div>
    </div>
  );
}
