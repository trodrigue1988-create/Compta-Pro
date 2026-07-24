import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { Menu } from 'lucide-react';
import Sidebar from './Sidebar';
import PwaInstallButton from '@/components/common/PwaInstallButton';

interface LayoutProps {
  children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen w-full bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 border-r border-border bg-sidebar">
        <Sidebar />
      </aside>

      {/* Mobile sidebar via Sheet */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden fixed top-3 left-3 z-50"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="p-0 w-64 bg-sidebar">
          <Sidebar onNavClick={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      {/* Main content */}
      <div className="flex-1 min-w-0 overflow-x-hidden flex flex-col">
        {/* Top navigation tabs */}
        <header className="border-b border-border bg-background/90">
          <div className="max-w-5xl mx-auto px-6 py-3 flex items-center gap-6">
            <nav className="flex items-center gap-4">
              <NavLink to="/" className={({ isActive }) => `text-sm font-medium ${isActive ? 'text-foreground' : 'text-muted-foreground'}`} end>
                Tableau de bord
              </NavLink>
              <NavLink to="/registre" className={({ isActive }) => `text-sm font-medium ${isActive ? 'text-foreground' : 'text-muted-foreground'}`}>
                Registre
              </NavLink>
              <NavLink to="/rapprochement" className={({ isActive }) => `text-sm font-medium ${isActive ? 'text-foreground' : 'text-muted-foreground'}`}>
                Rapprochement
              </NavLink>
              <NavLink to="/organisme" className={({ isActive }) => `text-sm font-medium ${isActive ? 'text-foreground' : 'text-muted-foreground'}`}>
                Organisme
              </NavLink>
            </nav>
          </div>
        </header>

        {children}
      </div>
      <PwaInstallButton />
    </div>
  );
}
