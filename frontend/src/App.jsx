import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext.jsx'
import { RequireAuth } from './auth/RequireAuth.jsx'
import { ChatLayout } from './components/ChatLayout.jsx'
import { AgentStudioPage } from './pages/AgentStudioPage.jsx'
import { AuthPage } from './pages/AuthPage.jsx'
import { LandingPage } from './pages/LandingPage.jsx'
import { SettingsPage } from './pages/SettingsPage.jsx'
import { ToolDetailPage } from './pages/ToolDetailPage.jsx'
import { ToolsPage } from './pages/ToolsPage.jsx'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route path="/app" element={<RequireAuth><ChatLayout /></RequireAuth>} />
          <Route path="/app/agents" element={<RequireAuth><AgentStudioPage /></RequireAuth>} />
          <Route path="/app/tools" element={<RequireAuth><ToolsPage /></RequireAuth>} />
          <Route path="/app/tools/:toolId" element={<RequireAuth><ToolDetailPage /></RequireAuth>} />
          <Route path="/app/settings" element={<RequireAuth><SettingsPage /></RequireAuth>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
