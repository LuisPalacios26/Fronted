# EduPro · Aula Virtual Universitaria (Frontend)

Frontend en **React + Vite** conectado a la API REST real:
https://backend-edupro.onrender.com/api/docs/

## Ejecutar

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # compila a dist/
```

## Conexión con el backend

- **Desarrollo:** `npm run dev` reenvía `/api` al backend mediante el proxy de Vite (sin problemas de CORS).
- **Producción:** usa `https://backend-edupro.onrender.com/api`. Puedes cambiarlo con `VITE_API_URL` (ver `.env.example`).
  El dominio donde se despliegue el front debe estar permitido en el CORS del backend.
- Autenticación JWT: el token se guarda en `localStorage` (`edupro_token`) y se envía como `Authorization: Bearer`.
- El servidor de Render puede tardar ~30-60 s en responder la primera vez (arranque en frío).

## Estructura

```
src/
  api/
    index.js   Cliente HTTP + un módulo por recurso (auth, usuarios, academico, cursos,
               matriculas, contenido, tareas, entregas, evaluaciones, anuncios, foros,
               sesiones, asistencias, notificaciones, vistas, dashboard, sistema).
               Adapta las respuestas del backend a lo que esperan las pantallas.
  context/     Sesión (AuthContext) y notificaciones toast
  components/  Layout, tarjetas y componentes de UI
  pages/       Páginas por rol, aula del curso (pages/curso) y administración (pages/admin)
```

## Funcionalidades

- **Estudiante:** panel, mis cursos, unirse con código, módulos y materiales con
  progreso, entrega de tareas (archivo/texto/enlace, entregas tardías), exámenes
  en línea con temporizador, autoguardado y calificación automática, foros con
  respuestas anidadas, clases en vivo, asistencia, calificaciones y agenda.
- **Docente:** gestión de módulos/materiales, tareas, calificación con
  retroalimentación, creación de evaluaciones (opción múltiple, V/F, respuesta
  corta), anuncios, foros, sesiones en vivo, toma de asistencia, matrículas,
  libro de notas exportable a CSV.
- **Coordinador / Admin:** facultades, carreras, periodos, asignaturas, cursos
  (`vw_cursos_resumen`), usuarios y roles, auditoría de cambios.
