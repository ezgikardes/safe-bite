import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";

export default function Layout() {
  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      {/* The bottom padding keeps the end of the page above the phone menu. */}
      <div className="flex min-w-0 flex-1 flex-col pb-[calc(3.5rem+1px+env(safe-area-inset-bottom))] md:pb-0">
        <main className="flex-1 p-6">
          <Outlet />
        </main>
        <footer className="border-t border-border bg-surface px-6 py-4">
          <p className="text-sm text-text-secondary leading-relaxed">
            SafeBites is a self-tracking tool and is not a substitute for
            professional medical advice, diagnosis, or treatment. Always consult
            a qualified healthcare provider or registered dietitian about your
            individual dietary needs.
          </p>
        </footer>
      </div>
    </div>
  );
}
