# Nexo Textil

Espacio de operaciones textiles para Luis Miguel. React y TanStack Start con una aplicación estática, datos locales y componentes de Doscientos UI.

## Ejecutar

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

La compilación autónoma queda en `dist-offline/Nexo-Textil.html`. Ábrela directamente en el navegador. El directorio `dist-vercel` contiene la publicación estática. Los cambios se guardan por navegador y origen. Las operaciones de OCR, ERP, mensajería, asistente y videovigilancia se representan con propuestas y registros locales.

## Recorridos para la presentación

1. **Comercial.** Abre Nordic Workwear, revisa sus cinco pedidos y autoriza una parte de PV-1048. Selecciona por separado el tratamiento del albarán. Cambia al perfil de almacén, libera la orden, comprueba el picking y expide. En Administración puedes revisar el albarán y emitir la factura.
2. **Producción.** Consulta las necesidades de Atlas y las variantes. Genera una orden, confirma el consumo y avanza el planner. Modifica la fecha de OF-3023 para ver las tareas comerciales que crea la demora.
3. **Recepción y calidad.** Abre RC-5061, registra 190 unidades de las 200 declaradas y acepta 185 tras el control. Confirma la entrada para ver el stock, el pedido de proveedor, la orden de fabricación y la incidencia vinculada.
4. **Administración.** En FP-5098 verifica el cotejo y valida la factura antes de contabilizarla. En Conciliación hay un movimiento con coincidencia y otro sin asociar. Puedes importar un CSV con Fecha, Concepto e Importe o una hoja Excel con las mismas columnas.
5. **Comunicaciones.** La solicitud de Nordic Workwear prepara un pedido que puedes revisar. La comunicación de Corte Vilar propone una nueva fecha. La reclamación de Hostelería Llevant enlaza el albarán con su sesión de picking.
