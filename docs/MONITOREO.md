# Monitor de disponibilidad

El flujo [`monitor.yml`](../.github/workflows/monitor.yml) revisa cada 15 minutos que la app
publicada esté en línea:

- **API:** pide `GET /health` y espera un 200 con `"status": "ok"`. Ese endpoint también comprueba
  la conexión con la base de datos, así que una base caída cuenta como caída.
- **Web:** pide la página principal y espera un 200.

Antes de dar un servicio por caído lo intenta 3 veces, con 10 segundos entre intentos, para no
avisar por un fallo pasajero.

## Cómo avisa

| Situación                    | Qué hace el monitor                                                         |
| ---------------------------- | --------------------------------------------------------------------------- |
| La app se cae                | Abre un issue **"La app no responde"** con la etiqueta `caida` y el detalle |
| Sigue caída en otra revisión | No repite el aviso mientras el issue siga abierto                           |
| La app vuelve a responder    | Comenta la hora en que volvió y cierra el issue                             |

GitHub envía un correo por cada issue nuevo a quienes **siguen** el repositorio
(botón **Watch** → _All Activity_, o _Custom_ con _Issues_ marcado). Cada integrante debe activarlo
para recibir el aviso. Además, cuando la revisión falla el flujo termina en rojo y GitHub avisa a la
persona que modificó el flujo por última vez.

## Activarlo (lo hace el dueño del repo)

1. Publica la app y anota sus direcciones, por ejemplo `https://hotel-bahia-api.onrender.com` y
   `https://hotel-bahia.vercel.app`.
2. En GitHub: **Settings → Secrets and variables → Actions → Variables → New repository
   variable**, crea:
   - `MONITOR_API_URL`: dirección base de la API, sin `/health` al final.
   - `MONITOR_WEB_URL`: dirección de la página web.
3. En **Actions → Monitor de disponibilidad → Run workflow** córrelo una vez a mano para comprobar
   que sale en verde.

Si las variables no existen, el flujo termina sin revisar nada y muestra un aviso explicando qué
falta. Se puede definir solo una de las dos.

## Probarlo en tu computador

Con la app corriendo en local:

```bash
node .github/scripts/check-uptime.mjs http://localhost:3000 http://localhost:4200
```

Para simular una caída, apaga el backend y vuelve a correrlo: el script imprime `CAÍDO` y termina
con código 1.

## Límites a tener en cuenta

- GitHub puede retrasar las ejecuciones programadas unos minutos cuando tiene mucha carga.
- Si el repositorio pasa 60 días sin actividad, GitHub desactiva los flujos programados; se vuelven
  a activar desde la pestaña **Actions**.
- Algunos servicios gratuitos de hosting apagan la app cuando no recibe visitas; la primera
  revisión la despierta, y los reintentos evitan que eso cuente como caída.
