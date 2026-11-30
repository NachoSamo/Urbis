import { flushSync } from 'react-dom'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Console } from './console/Console'
import { Landing } from './Landing'
import { Impact } from './Impact'
import { LanguageProvider } from './i18n'
import './style.css'

const routes = ['#mapa', '#mapa/deteccion', '#impacto', '#simulacion']
const readPage = () => routes.includes(location.hash) ? location.hash : ''

function Site() {
  const [page, setPage] = useState(readPage)
  useEffect(() => {
    function navigate() {
      const next = readPage()
      if (next === page) return
      const update = () => {
        flushSync(() => setPage(next))
        const anchor = document.getElementById(location.hash.slice(1))
        if (anchor) anchor.scrollIntoView()
        else window.scrollTo(0, 0)
      }
      if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        document.startViewTransition(update)
      } else {
        update()
      }
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [page])

  if (page === '#impacto') return <Impact />
  if (page === '#simulacion') return <Console key="simulacion" view="flota" />
  if (page === '#mapa/deteccion') return <Console key="deteccion" view="mapa" demo />
  return page === '#mapa' ? <Console key="mapa" view="mapa" /> : <Landing />
}

createRoot(document.getElementById('root')!).render(<LanguageProvider><Site /></LanguageProvider>)
