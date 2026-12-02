# Diseño

## Contexto

La PWA ya tiene `#/dashboard` (screener por cores, gráfica, terminal de órdenes) y `#/portafolio`. Faltaba una vista para mantener los datos persistidos y consultar el screener en sus 3 modos.

## Análisis de aplicaciones del mismo contexto (inciso A)

| Proceso | thinkorswim | IBKR Desktop / TWS | Webull | Robinhood | OptionStrat | Mejor en el proceso |
|---|---|---|---|---|---|---|
| Armar una estrategia multipata | Clic en bid/ask de la cadena o clic derecho → estrategia | Strategy Builder dentro de la cadena, etiqueta la estructura | Eliges el primer strike y ajusta las demás patas | Lista de estrategias con su gráfica | 50+ plantillas y patas personalizadas | OptionStrat (plantillas) |
| Ver pérdida/ganancia antes de enviar | Risk Profile con breakevens | Performance Profile y Scenario Analysis | Builder con resultado potencial | Gráfica P/L al vencimiento, máx. ganancia/pérdida | P/L por precio, IV y tiempo | thinkorswim |
| Comparar estrategias | Compara curvas de varias posiciones | Option Strategy Lab compara hasta 5 | No documentado | No | Optimizer ordena por retorno o probabilidad | OptionStrat / IBKR |
| Buscar empresas o estrategias | Escáneres generales | Escáneres de mercado | Screener de acciones | Limitado | Optimizer dado un precio objetivo | OptionStrat |
| Administrar posiciones | Monitor de posiciones | Portafolio con acciones por fila | Lista de posiciones | Lista simple | Guarda estrategias | IBKR |

Decisiones derivadas: pestañas por proceso (thinkorswim), tablas con acciones por fila y bajas en lote (IBKR), un solo selector de modos con métricas de pérdida/ganancia/breakeven por recomendación (OptionStrat/Robinhood) y confirmaciones antes de eliminar.

## Decisiones

1. **Endpoint único por parámetros.** `entity` y `ProcessType` se resuelven en un `Map<entidad, Map<proceso, manejador>>`. Un proceso no admitido responde 405 con la lista válida. GET solo admite lecturas. Alternativa descartada: rutas REST por entidad, que ya existen en v1 y se conservan para compatibilidad.
2. **Bitácora.** Se arma en cada petición y se cierra con OK/FAIL. Se guarda en la base indicada por `DBServer` (o la del token). Si la persistencia falla, la respuesta lo indica con `bitacoraPersisted: false` y la entrada queda en el arreglo en memoria; la operación no se revierte. La consulta de la bitácora no se registra a sí misma.
3. **Screener de 3 modos.** `BY_STRATEGY` es el mismo pipeline que `FREE` con la estrategia fijada (§4.3.2); `BY_TICKER` restringe el universo a un ticker y resuelve la confluencia una sola vez. Score de estrategia = 0.6·confluencia + 40·(0.4·protección + 0.3·eficiencia de costo + 0.3·riesgo). Nivel ALTA ≥ 70, MEDIA ≥ 40. El veto de viabilidad (MARGINAL/NO_VIABLE) aplica igual en los 3 modos y ningún modo ejecuta órdenes.
4. **Frontend MVC por eventos.** Modelo: `gestionReducer` (estado inmutable y acciones). Controlador: `GestionProvider` (eventos → API → dispatch → notificación). Vista: componentes de tabla y modal que solo disparan eventos.

## Riesgos

- La tabla Supabase de bitácora requiere la migración; mientras no exista, las entradas quedan solo en memoria.
- El Protective Put no tiene ganancia máxima finita; se informa como `null` ("Sin techo").
