import { Routes, Route, Navigate } from "react-router-dom";
import Navbar from "./Components/Navbar";
import Footer from "./Components/Footer";
import DashboardPage from "./Components/Dashboard/DashboardPage";
import CropDoctorPage from "./Components/CropDoctor/CropDoctorPage";
import CropAdvisorPage from "./Components/CropAdvisor/CropAdvisorPage";
import WeatherPage from "./Components/Weather/WeatherPage";
import SmartIrrigationPage from "./Components/SmartIrrigation/SmartIrrigationPage";
import MarketsPage from "./Components/Markets/MarketsPage";
import PestAndWeedPage from "./Components/PestAndWeed/PestAndWeedPage";
import CalendarPage from "./Components/Calendar/CalendarPage";
import FarmLogPage from "./Components/FarmLog/FarmLogPage";
import { FarmLogProvider } from "./context/FarmLogContext";
import "./i18n/i18n";

function App() {
  return (
    <FarmLogProvider>
      <div className="flex min-h-screen flex-col bg-[#f4f7f2]">
        <Navbar />
        <div className="flex-1">
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/cropDoctor" element={<CropDoctorPage />} />
            <Route path="/cropAdvisor" element={<CropAdvisorPage />} />
            <Route path="/weather" element={<WeatherPage />} />
            <Route path="/smartIrrigation" element={<SmartIrrigationPage />} />
            <Route path="/markets" element={<MarketsPage />} />
            <Route path="/pestAndWeed" element={<PestAndWeedPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/farmLog" element={<FarmLogPage />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </div>
        <Footer />
      </div>
    </FarmLogProvider>
  );
}

export default App;
