import { BrowserRouter, Route, Routes } from 'react-router-dom'
import AppLayout from './components/AppLayout.jsx'
import HomePage from './pages/HomePage.jsx'
import BeekeeperPage from './pages/BeekeeperPage.jsx'
import LaboratoryPage from './pages/LaboratoryPage.jsx'
import ProcessorPage from './pages/ProcessorPage.jsx'
import DistributorPage from './pages/DistributorPage.jsx'
import RetailerPage from './pages/RetailerPage.jsx'
import AdminPage from './pages/AdminPage.jsx'
import TraceabilityPage from './pages/TraceabilityPage.jsx'
import PublicBatchPage from './pages/PublicBatchPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import './App.css'

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="beekeeper" element={<BeekeeperPage />} />
        <Route path="laboratory" element={<LaboratoryPage />} />
        <Route path="processor" element={<ProcessorPage />} />
        <Route path="distributor" element={<DistributorPage />} />
        <Route path="retailer" element={<RetailerPage />} />
        <Route path="admin" element={<AdminPage />} />
        <Route path="traceability" element={<TraceabilityPage />} />
        <Route path="lot/:id" element={<PublicBatchPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  return <BrowserRouter><AppRoutes /></BrowserRouter>
}
