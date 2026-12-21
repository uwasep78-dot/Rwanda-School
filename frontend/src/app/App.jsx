import { Routes, Route } from "react-router-dom";
import ProtectedRoute from "../components/ProtectedRoute";
import HomePage from "../pages/HomePage";
import HowItWorksPage from "../pages/HowItWorksPage";
import AboutPage from "../pages/AboutPage";
import RoleSelectionPage from "../pages/RoleSelectionPage";
import LoginPage from "../pages/LoginPage";
import ForgotPasswordPage from "../pages/ForgotPasswordPage";
import RegisterPage from "../pages/RegisterPage";
import OpportunitiesPage from "../pages/OpportunitiesPage";
import StudentDashboard from "../dashboards/student/StudentDashboard";
import CompanyDashboard from "../dashboards/company/CompanyDashboard";
import AdminDashboard from "../dashboards/admin/AdminDashboard";
import NotFoundPage from "../pages/NotFoundPage";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/how-it-works" element={<HowItWorksPage />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/choose-path" element={<RoleSelectionPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/register/company" element={<RegisterPage initialRole="company" />} />
      <Route path="/register" element={<RegisterPage initialRole="student" />} />
      <Route path="/opportunities" element={<OpportunitiesPage />} />
      <Route path="/student" element={<ProtectedRoute roles={["STUDENT"]}><StudentDashboard /></ProtectedRoute>} />
      <Route path="/company" element={<ProtectedRoute roles={["COMPANY_SUPERVISOR"]}><CompanyDashboard /></ProtectedRoute>} />
      <Route path="/admin" element={<ProtectedRoute roles={["PLATFORM_ADMIN", "ADMIN"]}><AdminDashboard /></ProtectedRoute>} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
