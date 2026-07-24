import { useState } from 'react';
import { useCompta } from '@/contexts/ComptaContext';
import type { OrgProfile } from '@/types/compta';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Building2, Trash2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { exerciseMonthKeys, monthKeyLabel } from '@/lib/finance';

export default function OrgPage() {
  const { activeOrg, state, dispatch } = useCompta();

  const [profile, setProfile] = useState<OrgProfile>(
    activeOrg?.profile ?? { name: '', companyId: '', bankName: '', bankAccount: '', phone: '', email: '', address: '' },
  );

  // Keep local form in sync when org changes
  const orgId = activeOrg?.id;
  useState(() => {
    if (activeOrg) setProfile(activeOrg.profile);
  });

  function handleSave() {
    if (!activeOrg) return;
    dispatch({ type: 'UPDATE_ORG_PROFILE', id: activeOrg.id, profile });
    toast.success('Fiche organisme enregistrée');
  }

  function handleDelete() {
    if (!activeOrg) return;
    dispatch({ type: 'DELETE_ORG', id: activeOrg.id });
    toast.success('Organisme supprimé');
  }

  if (!activeOrg) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <p className="text-muted-foreground text-sm">Aucun organisme sélectionné.</p>
      </div>
    );
  }

  const allExercises = activeOrg.exercises;

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="px-6 py-6 max-w-3xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Building2 className="h-5 w-5 text-muted-foreground shrink-0" />
            <div className="min-w-0">
              <h1 className="text-xl font-semibold truncate">{activeOrg.profile.name}</h1>
              <p className="text-sm text-muted-foreground mt-0.5">Fiche organisme</p>
            </div>
          </div>
          <div className="flex gap-2 shrink-0">
            <Button size="sm" onClick={handleSave}>
              <Save className="h-4 w-4 mr-1.5" />
              Enregistrer
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
                <AlertDialogHeader>
                  <AlertDialogTitle>Supprimer l'organisme ?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Toutes les données de « {activeOrg.profile.name} » seront définitivement supprimées. Cette action est irréversible.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Annuler</AlertDialogCancel>
                  <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={handleDelete}>
                    Supprimer
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>

        <Separator />

        {/* Profile form */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base font-medium">Coordonnées</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="name" className="text-sm">Nom organisme <span className="text-destructive">*</span></Label>
                <Input id="name" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} placeholder="Ex : HAC BMS" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="companyId" className="text-sm">Identifiant fiscal / RCCM</Label>
                <Input id="companyId" value={profile.companyId} onChange={(e) => setProfile({ ...profile, companyId: e.target.value })} placeholder="Référence administrative" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bankName" className="text-sm">Banque</Label>
                <Input id="bankName" value={profile.bankName} onChange={(e) => setProfile({ ...profile, bankName: e.target.value })} placeholder="Ex : BMS" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bankAccount" className="text-sm">Numéro de compte</Label>
                <Input id="bankAccount" value={profile.bankAccount} onChange={(e) => setProfile({ ...profile, bankAccount: e.target.value })} placeholder="Ex : 01001 37775403004 96" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone" className="text-sm">Téléphone</Label>
                <Input id="phone" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} placeholder="Contact" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-sm">Email</Label>
                <Input id="email" type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} placeholder="contact@organisme.com" />
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="address" className="text-sm">Adresse</Label>
                <Input id="address" value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} placeholder="Adresse complète" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Exercises list */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base font-medium">Exercices comptables</CardTitle>
          </CardHeader>
          <CardContent>
            {allExercises.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun exercice créé.</p>
            ) : (
              <div className="space-y-2">
                {allExercises.map((ex) => {
                  const months = exerciseMonthKeys(ex);
                  return (
                    <div key={ex.id} className="flex items-center justify-between py-2.5 border-b border-border last:border-0">
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{ex.label}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {ex.startDate} → {ex.endDate} · {months.length} mois
                        </p>
                      </div>
                      <div className="shrink-0 ml-4">
                        {ex.archived ? (
                          <Badge variant="secondary" className="text-xs">Archivé</Badge>
                        ) : ex.id === activeOrg.activeExerciseId ? (
                          <Badge className="text-xs">Actif</Badge>
                        ) : (
                          <Badge variant="outline" className="text-xs">Inactif</Badge>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
