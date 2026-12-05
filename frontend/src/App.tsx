import { useState } from "react";
import { AppShell, type NavSection } from "./components/AppShell";
import { DailyAvailabilityPage } from "./pages/DailyAvailabilityPage";
import { EventsPage } from "./pages/EventsPage";
import { StaffDirectoryPage } from "./pages/StaffDirectoryPage";
import { FilterProvider } from "./context/FilterContext";

export default function App() {
  const [section, setSection] = useState<NavSection>("availability");

  return (
    <FilterProvider>
      <AppShell activeSection={section} onNavigate={setSection}>
        {section === "availability" && <DailyAvailabilityPage />}
        {section === "events" && <EventsPage />}
        {section === "employees" && <StaffDirectoryPage />}
      </AppShell>
    </FilterProvider>
  );
}
