import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import './index.css'
import Layout from './components/Layout'
import About from './pages/About'
import Check from './pages/Check'
import Home from './pages/Home'
import MapPage from './pages/MapPage'
import NotFound from './pages/NotFound'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="check" element={<Check />} />
          <Route path="map" element={<MapPage />} />
          <Route path="how-it-works" element={<About />} />
          <Route path="about" element={<Navigate to="/how-it-works" replace />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
