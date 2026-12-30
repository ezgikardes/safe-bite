import { NavLink } from "react-router-dom";
import { Home, AlertTriangle, ScanLine } from "lucide-react";

const navItems = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/scan", label: "Scan", icon: ScanLine, end: false },
  { to: "/my-triggers", label: "My Triggers", icon: AlertTriangle, end: false },
];

export default function Sidebar() {
  return (
    <>
      <aside className="hidden w-56 shrink-0 flex-col border-r border-border bg-surface md:flex">
        <div className="px-5 py-5">
          <span className="text-xl font-bold text-primary">SafeBites</span>
          <p className="text-xs text-text-muted mt-0.5">
            Your reflux & gastritis buddy
          </p>
        </div>

        <nav className="flex-1 px-3 py-2 space-y-0.5">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-primary-light text-primary"
                    : "text-text-secondary hover:bg-background hover:text-text"
                }`
              }>
              <Icon className="size-4 shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Phone screens: the same pages in a fixed bottom menu. */}
      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-3 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
        {navItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex h-14 flex-col items-center justify-center gap-1 whitespace-nowrap text-[11px] font-medium ${
                isActive ? "text-primary" : "text-text-secondary"
              }`
            }>
            <Icon className="size-5 shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>
    </>
  );
}
