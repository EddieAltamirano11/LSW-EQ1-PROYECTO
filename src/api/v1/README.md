# API v1 (versión histórica, congelada)

Esta carpeta conserva el código de la API v1 tal como estaba antes de migrar a v2
(etiqueta de git `v1-final`, commit `697cc87`). Se mantiene en el repositorio como
referencia de lo que fue la aplicación.

- **No se ejecuta.** El servidor no importa ningún archivo de `controllers/`, `models/`,
  `repositories/`, `routes/`, `services/` ni `validators/` de esta carpeta.
- **El único archivo activo es `index.js`:** hace que las solicitudes a `/api/v1/*` las
  atienda la implementación vigente de `/api/v2`, y agrega los encabezados
  `Deprecation`, `Sunset` (30 de junio de 2027) y `Link` con la ruta sucesora en v2.
- **El código vigente está en `src/api/v2`.** Cualquier cambio o capacidad nueva se hace ahí;
  estos archivos no se modifican.
