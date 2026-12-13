import React, { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  ChevronDown,
  GitBranch,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Workflow,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/workflows', label: 'Workflows', icon: GitBranch },
  { to: '/executions', label: 'Executions', icon: Activity },
  { to: '/templates', label: 'Templates', icon: Layers },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function getPageTitle(pathname) {
  const match = NAV_ITEMS.find((item) =>
    item.end ? pathname === item.to : pathname.startsWith(item.to)
  );
  return match ? match.label : 'Overview';
}

function SidebarContent({ onNavigate }) {
  return (
    <div className="flex h-full flex-col bg-surface">
      {/* Workspace Brand Header */}
      <div className="flex h-12 items-center gap-2.5 border-b border-border px-4">
        <div className="flex h-6 w-6 items-center justify-center rounded bg-accent text-white">
          <Workflow className="h-3.5 w-3.5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold leading-tight text-ink">FlowForge</p>
          <p className="truncate text-[11px] leading-tight text-ink-secondary">Automation</p>
        </div>
      </div>

      {/* Primary Navigation */}
      <nav className="flex-1 space-y-0.5 px-2.5 py-3" aria-label="Primary Navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] transition-colors',
                  isActive
                    ? 'bg-accent-subtle font-medium text-accent'
                    : 'font-medium text-ink-secondary hover:bg-canvas hover:text-ink'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={cn('h-4 w-4 shrink-0', isActive ? 'text-accent' : 'text-ink-secondary')}
                  />
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Subtle Footer */}
      <div className="border-t border-border px-4 py-3">
        <p className="text-[11px] font-medium text-ink-secondary">FlowForge v1.0</p>
        <p className="text-[11px] text-ink-muted">MERN Automation Engine</p>
      </div>
    </div>
  );
}

export function AppShell() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const isBuilderRoute = location.pathname.startsWith('/workflows/');
  const pageTitle = isBuilderRoute ? 'Workflow Builder' : getPageTitle(location.pathname);
  const initials = (user?.name || 'U')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Desktop Persistent Left Sidebar */}
      <aside className="hidden w-56 shrink-0 border-r border-border bg-surface lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-[#20242C]/35"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-60 border-r border-border bg-surface shadow-popover">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-3 rounded p-1 text-ink-secondary hover:bg-canvas hover:text-ink"
              aria-label="Close navigation menu"
            >
              <X className="h-4 w-4" />
            </button>
            <SidebarContent onNavigate={() => setMobileMenuOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-border bg-surface px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <div className="flex items-center gap-2 text-[13px]">
              <span className="text-ink-secondary">FlowForge</span>
              <span className="text-ink-muted">/</span>
              <h1 className="font-semibold text-ink">{pageTitle}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-2 rounded-md border border-border bg-surface px-2 py-1 text-[13px] font-medium text-ink transition-colors hover:bg-canvas focus:outline-none focus:ring-2 focus:ring-accent/20"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded bg-accent-subtle text-[11px] font-semibold text-accent">
                    {initials}
                  </span>
                  <span className="hidden max-w-[140px] truncate sm:inline">{user?.name}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-ink-secondary" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuLabel className="font-normal">
                  <p className="truncate text-[13px] font-medium text-ink">{user?.name}</p>
                  <p className="truncate text-xs text-ink-secondary">{user?.email}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => navigate('/settings')}>
                  <Settings className="h-3.5 w-3.5 text-ink-secondary" />
                  <span>Workspace settings</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem destructive onSelect={handleLogout}>
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Main Content Area */}
        <main className={isBuilderRoute ? 'flex-1 overflow-hidden' : 'flex-1 p-4 sm:p-6'}>
          {isBuilderRoute ? (
            <Outlet />
          ) : (
            <div className="mx-auto max-w-6xl">
              <Outlet />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
