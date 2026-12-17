# Despliegue en CapRover — Manuel Lora · 60 Años

Este proyecto está configurado para ejecutarse en **un solo contenedor Docker** en CapRover con **PostgreSQL integrado dentro de la misma app** y **sin datos de prueba** (arranca con 0 invitados y únicamente los datos oficiales del evento de Manuel Lora).

## 1. Crear la aplicación en CapRover
1. En tu panel de CapRover crea una nueva app (por ejemplo `manuel-lora-60`).
2. En **App Configs → Persistent Directories**, agrega el volumen para que la base de datos integrada no se borre al actualizar la app:
   - **Path in App:** `/var/lib/postgresql/data`
   - **Label:** `manuel-lora-db`
3. Haz clic en **Save & Update**.

## 2. Configurar HTTPS y puerto (HTTP Settings)
1. **Container HTTP Port:** `80`
2. Activa **Enable HTTPS** y **Force HTTPS** *(necesario para la cámara del escáner QR en `/puerta` y cookies seguras)*.

## 3. Variables de entorno (opcionales)
La app funciona **sin necesidad de configurar variables** (PostgreSQL corre localmente dentro del contenedor y `SESSION_SECRET` se genera y guarda automáticamente en el volumen persistente).

Si deseas personalizar algo en **App Configs → Environmental Variables**:

| Variable | Descripción |
| --- | --- |
| `SESSION_SECRET` *(opcional)* | Clave secreta propia para firmar las sesiones del panel `/admin` |
| `DATABASE_URL` *(opcional)* | Solo si en el futuro deseas conectar una base de datos PostgreSQL externa |

## 4. Desplegar
El archivo `captain-definition` en la raíz apunta automáticamente al `Dockerfile`:
- **Desde GitHub / Git:** conecta el repositorio en **Deployment → Method 3**.
- **Con CapRover CLI:**
  ```bash
  caprover deploy
  ```

## 5. Primer acceso tras desplegar
- La lista de invitados iniciará **completamente vacía** (sin datos de prueba).
- Entra a `/admin` con el PIN inicial `602027` y cámbialo de inmediato en la pestaña **Ajustes**.
- Usa `/puerta` (o `/checkin`) en el celular de recepción para validar los códigos QR el día del evento.
