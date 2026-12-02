# Referencia arquitectónica

Colocar aquí el plano maestro del sitio:

```
labor-master-plan.png
```

Es la referencia maestra de **relaciones espaciales** para calibrar
`src/data/map.ts` y las huellas de edificios en `src/data/spaces.ts`.

No se reproduce su estilo gráfico, cotas ni panel de resumen.

Esta carpeta está **fuera de `public/`** a propósito: son planos de origen
(con cotas, medidas y un panel de resumen que ya no describe lo que se ofrece)
y no deben publicarse en el sitio. El modo `?mapdebug=1` los dibuja sobre el
juego solo en desarrollo (`npm run dev`).
