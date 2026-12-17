# Despliegue en CapRover — Manuel Lora · 60 Años

Este proyecto está adaptado para ejecutarse en un único contenedor Docker en **CapRover** (sirviendo la invitación React, el panel `/admin`, el escáner `/puerta` y la API `/api/*` en el puerto `80`).

## 1. Base de datos PostgreSQL en CapRover
1. En tu panel de CapRover ve a **One-Click Apps/Databases** e instala **PostgreSQL** (por ejemplo, `srv-captain--manuel-lora-db`).
2. Anota el usuario, contraseña, host interno (`srv-captain--<nombre-db>`) y nombre de la base de datos.

## 2. Crear la aplicación
1. En CapRover crea una nueva app (por ejemplo `manuel-lora-60`).
2. En **HTTP Settings**:
   - **Container HTTP Port:** `80`
   - Activa **Enable HTTPS** y **Force HTTPS** (necesario para que la cámara del escáner QR en `/puerta` y las cookies de sesión funcionen en celulares).

## 3. Variables de entorno (App Configs)
Agrega las siguientes variables en **App Configs → Environmental Variables**:

| Variable | Descripción | Ejemplo |
| --- | --- | --- |
| `DATABASE_URL` | Cadena de conexión PostgreSQL | `postgresql://postgres:TU_CLAVE@srv-captain--manuel-lora-db:5432/manuel_lora` |
| `SESSION_SECRET` | Clave secreta larga y aleatoria para firmar sesiones del panel | `una-clave-secreta-larga-y-aleatoria-32-chars` |
| `PORT` *(opcional)* | Puerto HTTP del contenedor (por defecto `80`) | `80` |
| `AUTO_DB_PUSH` *(opcional)* | Crea/actualiza las tablas automáticamente al iniciar (`true` por defecto) | `true` |

## 4. Desplegar
El archivo `captain-definition` en la raíz apunta automáticamente al `Dockerfile`. Puedes desplegar de cualquiera de estas formas:

- **Desde GitHub / Git (recomendado):** En **Deployment → Method 3**, conecta tu repositorio y rama principal.
- **Con CapRover CLI:**
  ```bash
  caprover deploy
  ```

## 5. Rutas principales tras el despliegue
- `/` — Invitación general bilingüe (ES / EN)
- `/i/<codigo>` — Invitación personalizada con RSVP y pase QR
- `/admin` — Panel de administración (PIN inicial: `602027`, cámbialo en **Ajustes**)
- `/puerta` (o `/checkin`) — Página independiente y rápida de registro de llegada en puerta
- `/api/healthz` — Healthcheck del servidor
