import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import './styles.css'
import Home from './pages/Home'
import Order from './pages/Order'
import Track from './pages/Track'
import Admin from './pages/Admin'
import { Contact, MyOrders, NotFound, Privacy, Terms } from './pages/Misc'
import { ToastHost } from './components/ui'

function ScrollTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => { if (!hash) window.scrollTo(0, 0) }, [pathname])
  return null
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <ScrollTop />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/order" element={<Order />} />
        <Route path="/track/:id" element={<Track />} />
        <Route path="/orders" element={<MyOrders />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      <ToastHost />
    </BrowserRouter>
  </StrictMode>
)
