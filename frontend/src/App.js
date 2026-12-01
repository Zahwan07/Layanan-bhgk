import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import ClerkAuthProvider from "@/components/auth/ClerkAuthProvider";
import PublicLayout from "@/components/site/PublicLayout";
import { ThemeStyle } from "@/components/site/ThemeStyle";
import Landing from "@/pages/Landing";
import Guide from "@/pages/Guide";
import Contact from "@/pages/Contact";
import Privacy from "@/pages/Privacy";
import ApplyPage from "@/pages/ApplyPage";
import SuccessPage from "@/pages/SuccessPage";
import LetterPreviewPage from "@/pages/LetterPreviewPage";
import TrackPage from "@/pages/TrackPage";
import AdminLayout from "@/components/admin/AdminLayout";
import { SignInPage, SignUpPage } from "@/pages/admin/AuthPages";
import AdminDashboard from "@/pages/admin/AdminDashboard";
import AdminApplications from "@/pages/admin/AdminApplications";
import AdminApplicationDetail from "@/pages/admin/AdminApplicationDetail";
import AdminTemplates from "@/pages/admin/AdminTemplates";
import AdminWhatsApp from "@/pages/admin/AdminWhatsApp";
import AdminEmail from "@/pages/admin/AdminEmail";
import AdminSettings from "@/pages/admin/AdminSettings";
import AdminUsers from "@/pages/admin/AdminUsers";
import AdminActivity from "@/pages/admin/AdminActivity";
import AdminData from "@/pages/admin/AdminData";

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <ThemeStyle />
        <ClerkAuthProvider>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route path="/" element={<Landing />} />
              <Route path="/panduan" element={<Guide />} />
              <Route path="/kontak" element={<Contact />} />
              <Route path="/privasi" element={<Privacy />} />
              <Route path="/ajukan/:service" element={<ApplyPage />} />
              <Route path="/permohonan/berhasil" element={<SuccessPage />} />
              <Route path="/pratinjau-surat" element={<LetterPreviewPage />} />
              <Route path="/lacak" element={<TrackPage />} />
            </Route>
            <Route path="/sign-in/*" element={<SignInPage />} />
            <Route path="/sign-up/*" element={<SignUpPage />} />
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboard />} />
              <Route path="permohonan" element={<AdminApplications />} />
              <Route path="permohonan/:id" element={<AdminApplicationDetail />} />
              <Route path="template" element={<AdminTemplates />} />
              <Route path="whatsapp" element={<AdminWhatsApp />} />
              <Route path="email" element={<AdminEmail />} />
              <Route path="pengaturan" element={<AdminSettings />} />
              <Route path="akun" element={<AdminUsers />} />
              <Route path="riwayat" element={<AdminActivity />} />
              <Route path="data" element={<AdminData />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ClerkAuthProvider>
        <Toaster richColors position="top-right" />
      </BrowserRouter>
    </div>
  );
}

export default App;
