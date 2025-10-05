import { Routes, Route } from "react-router-dom";
import Sites from "./pages/Sites.jsx";
import ArsoReport from "./pages/ArsoReport.jsx";
import BellaSwanReport from "./pages/BellaSwanReport.jsx";  // ← add this

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Sites />} />
      <Route path="/arsoreport" element={<ArsoReport />} />
      <Route path="/bellaswanreport" element={<BellaSwanReport />} />  {/* ← add this */}
    </Routes>
  );
}
