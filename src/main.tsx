import { lazy, StrictMode, Suspense } from "react"
import { createRoot } from "react-dom/client"
import { startFavicon } from "./favicon"
import { Landing } from "./landing/Landing"

// La entrada del sitio es el landing: el plano del predio, quién está y cómo escribir.
// El recorrido anterior sigue en el repo, sin enlazar: ?classic (y ?debug / ?mapdebug=1).
const query = new URLSearchParams(window.location.search)
const classic = query.has("classic") || query.has("debug") || query.has("mapdebug")
const Classic = lazy(() => import("./Classic"))

startFavicon()

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {classic ? (
      <Suspense fallback={null}>
        <Classic />
      </Suspense>
    ) : (
      <Landing />
    )}
  </StrictMode>,
)
