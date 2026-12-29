import { useEffect } from "react"
import App from "./App"
import "./styles/experience.css"
import "./styles/game.css"

/**
 * El recorrido anterior (Phaser): intro, selector de personaje, misión y minijuegos.
 * Ya no es la entrada del sitio ni está enlazado; se conserva completo y se abre con
 * `?classic` (o con sus modos de prueba `?debug` / `?mapdebug=1`). Sus hojas de estilo
 * solo se cargan aquí.
 */
export default function Classic() {
  useEffect(() => {
    // el juego bloquea el zoom del navegador (pellizco = zoom de cámara); el landing no
    const viewport = document.querySelector('meta[name="viewport"]')
    const was = viewport?.getAttribute("content") ?? ""
    viewport?.setAttribute("content", "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover")
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#141315")
    return () => viewport?.setAttribute("content", was)
  }, [])
  return <App />
}
