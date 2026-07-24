import { useMemo } from 'react';
import { useCompta } from '@/contexts/ComptaContext';
import { exerciseMonthKeys, monthKeyLabel, calcBalance, openingBalance, formatMoney } from '@/lib/finance';
import { exportAnnualExcel } from '@/lib/exportUtils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Download, TrendingUp, TrendingDown, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';

export default function DashboardPage() {
  const { activeOrg, activeExercise } = useCompta();

  const months = useMemo(() => {
    if (!activeExercise) return [];
    return exerciseMonthKeys(activeExercise);
  }, [activeExercise]);

  const monthData = useMemo(() => {
    if (!activeOrg) return [];
    return months.map((mk) => {
      const entries = activeOrg.entries.filter((e) => e.date.slice(0, 7) === mk);
      const opening = openingBalance(activeOrg.entries, mk);
      const { income, expense, balance } = calcBalance(entries);
      return {
        month: monthKeyLabel(mk).slice(0, 4), // abbreviated
        fullMonth: monthKeyLabel(mk),
        income,
        expense,
        closing: opening + balance,
      };
    });
  }, [activeOrg, months]);

  const totals = useMemo(() => {
    if (!activeOrg || months.length === 0) return { income: 0, expense: 0, balance: 0 };
    const entries = activeOrg.entries.filter((e) => {
      const mk = e.date.slice(0, 7);
      return months.includes(mk);
    });
    return calcBalance(entries);
  }, [activeOrg, months]);

  function handleExport() {
    if (!activeOrg) return;
    try {
      exportAnnualExcel(activeOrg);
      toast.success('Export Excel généré');
    } catch {
      toast.error("Erreur lors de l'export Excel");
    }
  }

  if (!activeOrg || !activeExercise) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <p className="text-muted-foreground text-sm">Aucun exercice actif.</p>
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
            <h1 className="text-xl font-semibold mt-0.5">{activeExercise.label}</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {activeExercise.startDate} → {activeExercise.endDate} · {months.length} mois
            </p>
          </div>
          <Button size="sm" onClick={handleExport}>
            <Download className="h-4 w-4 mr-1.5" />
            Export audit Excel
          </Button>
        </div>

        <Separator />

        {/* KPI cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="shadow-none border-border">
            <CardContent className="pt-5 pb-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Total recettes</p>
                  <p className="text-2xl font-semibold mt-1 amount-income">{formatMoney(totals.income)}</p>
                </div>
                <TrendingUp className="h-8 w-8 text-muted-foreground/20" />
              </div>
            </CardContent>
          </Card>
          <Card className="shadow-none border-border">
            <CardContent className="pt-5 pb-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Total dépenses</p>
                  <p className="text-2xl font-semibold mt-1 amount-expense">{formatMoney(totals.expense)}</p>
                </div>
                <TrendingDown className="h-8 w-8 text-muted-foreground/20" />
              </div>
            </CardContent>
          </Card>
          <Card className="shadow-none border-border">
            <CardContent className="pt-5 pb-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Solde net</p>
                  <p className={`text-2xl font-semibold mt-1 ${totals.balance >= 0 ? 'amount-income' : 'amount-expense'}`}>
                    {formatMoney(totals.balance)}
                  </p>
                </div>
                <Wallet className="h-8 w-8 text-muted-foreground/20" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Chart */}
        {monthData.length > 0 && (
          <Card className="shadow-none border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-medium">Évolution mensuelle</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="w-full min-w-0 overflow-hidden">
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={monthData} margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                    <Tooltip
                      formatter={(value: number, name: string) => [formatMoney(value), name === 'income' ? 'Recettes' : 'Dépenses']}
                      labelFormatter={(label) => label}
                      contentStyle={{ fontSize: 12, border: '1px solid hsl(var(--border))', borderRadius: 4 }}
                    />
                    <Legend layout="horizontal" wrapperStyle={{ paddingTop: 8, fontSize: 12 }} formatter={(v) => v === 'income' ? 'Recettes' : 'Dépenses'} />
                    <Bar dataKey="income" fill="hsl(var(--success))" radius={[2, 2, 0, 0]} maxBarSize={32} />
                    <Bar dataKey="expense" fill="hsl(var(--destructive))" radius={[2, 2, 0, 0]} maxBarSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Monthly table */}
        <Card className="shadow-none border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-medium">Résumé mensuel</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {monthData.length === 0 ? (
              <p className="px-5 py-8 text-sm text-muted-foreground text-center">Aucune donnée pour cet exercice.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[500px]">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="px-5 py-2.5 text-left text-xs font-medium text-muted-foreground whitespace-nowrap">Mois</th>
                      <th className="px-3 py-2.5 text-right text-xs font-medium text-muted-foreground whitespace-nowrap">Recettes</th>
                      <th className="px-3 py-2.5 text-right text-xs font-medium text-muted-foreground whitespace-nowrap">Dépenses</th>
                      <th className="px-5 py-2.5 text-right text-xs font-medium text-muted-foreground whitespace-nowrap">Solde clôture</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthData.map((row) => (
                      <tr key={row.fullMonth} className="border-b border-border last:border-0 hover:bg-muted/20 transition-colors">
                        <td className="px-5 py-3 text-sm">{row.fullMonth}</td>
                        <td className="px-3 py-3 text-sm text-right amount-income">{formatMoney(row.income)}</td>
                        <td className="px-3 py-3 text-sm text-right amount-expense">{formatMoney(row.expense)}</td>
                        <td className={`px-5 py-3 text-sm font-medium text-right ${row.closing >= 0 ? 'amount-income' : 'amount-expense'}`}>
                          {formatMoney(row.closing)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
