# EduPro · Aula Virtual Universitaria (Frontend)

Frontend en **React + Vite** para el aula virtual EduPro. No necesita backend:
la carpeta `src/api` simula la API REST y la base de datos PostgreSQL del
script DDL (mismas tablas y columnas), guardando los cambios en el
`localStorage` del navegador.

## Ejecutar

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # compila a dist/
```

## Usuarios de demostración

Contraseña para todos: `edupro123` (también hay botones de acceso rápido en el login).

| Rol          | Correo                          |
|--------------|---------------------------------|
| ADMIN        | admin@edupro.edu.pe             |
| COORDINADOR  | coordinacion@edupro.edu.pe      |
| DOCENTE      | cmendoza@edupro.edu.pe          |
| DOCENTE      | lfernandez@edupro.edu.pe        |
| ESTUDIANTE   | ana.gutierrez@edupro.edu.pe     |
| ESTUDIANTE   | bruno.castillo@edupro.edu.pe    |

Para volver a los datos iniciales: **Mi perfil → Restablecer datos**.

## Estructura

```
src/
  api/
    seed.js    Datos semilla: una clave por tabla del DDL
    db.js      Motor simulado: UNIQUE, FK (CASCADE / SET NULL / RESTRICT),
               DEFAULTs, updated_at automático (triggers) y auditoría
    index.js   "Endpoints" (auth, usuarios, academico, cursos, matriculas,
               contenido, tareas, entregas, evaluaciones, anuncios, foros,
               sesiones, asistencias, notificaciones, vistas, dashboard, sistema)
  context/     Sesión (AuthContext) y notificaciones toast
  components/  Layout, tarjetas y componentes de UI
  pages/       Páginas por rol, aula del curso (pages/curso) y administración (pages/admin)
```

### Conectar el backend real

Cada función de `src/api/index.js` documenta el endpoint que imita
(p. ej. `GET /api/cursos/:id/tareas`). Para usar tu API real, reemplaza el
cuerpo de esas funciones por llamadas `fetch`/`axios` que devuelvan el mismo
formato; las páginas no necesitan cambios.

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
