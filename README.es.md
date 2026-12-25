# SailTrim

Asistente IA de trimado de velas: convierte el tipo de barco, la fuerza y el ángulo del viento, el estado del mar y la experiencia de la tripulación en un plan de trimado concreto —qué vela subir, cómo regularla y por qué— en lenguaje marinero real.

[Demo en vivo](https://sail-trim.vercel.app/) · [English](README.md) · [Licencia MIT](LICENSE)

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Tests](https://img.shields.io/badge/tests-318%20passing-brightgreen)
![CI](https://github.com/CesarMed06/SailTrim/actions/workflows/ci.yml/badge.svg)
![React](https://img.shields.io/badge/React-19-61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6)
![Vite](https://img.shields.io/badge/Vite-8-646CFF)
![Tailwind](https://img.shields.io/badge/Tailwind-3-38BDF8)

![Portada de SailTrim](screenshots/es/1.png)

---

## Qué es

SailTrim traduce una situación de navegación —tipo de barco, fuerza y ángulo del viento, estado del mar y nivel del navegante— en un plan de trimado estructurado: mayor, foque, cunningham, pajarín, traveller, backstay y rizos, cada uno con su ajuste y el motivo. Incluye además un chat con el patrón, un modo diagnóstico para problemas de trimado y la posibilidad de alimentarse con datos reales del barco.

Está pensado para quien está aprendiendo o quiere contrastar su criterio a bordo, no para sustituir al patrón, al manual del barco ni a las condiciones que hay delante.

## Capturas

| Ángulo de viento | Plan de trimado | Chat con el patrón |
|:---:|:---:|:---:|
| ![Rosa de los vientos colocada a 45 grados](screenshots/es/2.png) | ![Plan de trimado de ejemplo con la tabla de ajustes clave](screenshots/es/3.png) | ![Chat con el patrón respondiendo cuándo tomar el primer rizo](screenshots/es/4.png) |

| Simulador de viento | Bitácora | Perfil del barco |
|:---:|:---:|:---:|
| ![Simulador de viento con lecturas en vivo y la gráfica del historial](screenshots/es/5.png) | ![Bitácora de trimado con planes guardados y notas](screenshots/es/7.png) | ![Formulario del perfil del barco relleno](screenshots/es/6.png) |

![Conexión NMEA 0183 y Signal K con instrumentos en vivo y la gráfica del historial de viento](screenshots/es/8.png)

## Funcionalidades

- Rosa de los vientos interactiva con ratón, táctil y teclado (flechas, Inicio/Fin).
- Recomendaciones de trimado estructuradas: mayor, foque/genoa, cunningham, pajarín, traveller, backstay y rizos.
- Ajustes clave en un plan JSON estructurado, en una tabla compacta y copiados junto al plan.
- Modo diagnóstico: se describe un síntoma y la IA identifica la causa probable y la solución.
- Chat con historial, tonos de respuesta, imágenes adjuntas y pantalla completa.
- Lectura de datos reales mediante WebSocket: NMEA 0183 (`$WIMWV`, `$IIMWV`, `$WIVWT`) y Signal K.
- Simulador de viento para probar la app sin instrumentos.
- Gráfica del historial de viento para el simulador y los datos en vivo: velocidad y dirección con media, máxima y duración.
- Plan de ejemplo sin clave: «Analizar trimado» devuelve un ejemplo etiquetado en lugar de llamar a Gemini.
- Bitácora de trimado: guarda cada plan con las condiciones y tus propias notas, todo en el navegador.
- Compartir un plan de trimado por enlace: el plan y sus condiciones viajan en el hash de la URL, sin servidor. El último plan queda disponible sin conexión.
- Perfil del barco: modelo, aparejo, casco, dimensiones, zona, mes y tripulación.
- Interfaz en español e inglés.
- PWA instalable con funcionamiento offline para las herramientas locales.
- La clave de Gemini y las conversaciones permanecen en el navegador.

## Arquitectura

La aplicación es un frontend estático. No hay servidor propio ni base de datos.

```
Navegador
├── TrimContext            fuente de datos: manual / demo / en vivo
├── LogbookProvider        planes de trimado guardados (localStorage)
├── useBoatProfile         perfil del barco (localStorage)
├── useChatHistory         conversaciones (localStorage)
├── useNmeaConnection      WebSocket → parser NMEA 0183 y Signal K
├── useWindSimulation      generador de viento sintético
├── useWindHistory         muestras de viento por segundo para la gráfica
└── lib/gemini + lib/chat  construcción de prompts y llamada a Gemini
        │
        └── generativelanguage.googleapis.com
```

### Flujo de datos

1. El usuario elige condiciones manuales o conecta una fuente (simulador o instrumentos).
2. `getEffectiveConditions` normaliza la situación a un modelo común.
3. Sin clave de Gemini, «Analizar trimado» muestra un plan de ejemplo local y termina aquí.
4. Con clave, se construye el prompt con las condiciones y el perfil del barco.
5. Se llama a Gemini con una cascada de modelos: si un modelo no está disponible o se alcanza el límite de peticiones, se prueba el siguiente.
6. La respuesta se procesa (markdown, el bloque JSON de ajustes, sugerencias, glosario) y se muestra.

### Decisiones técnicas

- **Cero backend (BYOK).** Cada usuario aporta su propia clave de Gemini, así el proyecto no necesita financiar consultas ni mantener un servidor. La contrapartida es que la clave vive en el navegador y es responsabilidad del usuario.
- **Cascada de modelos.** Ante `404` (modelo no disponible) o `429` (límite de peticiones) se reintenta con el siguiente modelo en lugar de fallar al primer intento.
- **Parseo en el cliente.** NMEA y Signal K se interpretan en el navegador; el navegador solo puede recibir datos por WebSocket, no acceder directamente a un puerto serie.
- **localStorage.** Suficiente para ajustes y conversaciones de un portfolio; un producto real usaría IndexedDB.

## Stack

| Capa | Tecnología |
| --- | --- |
| UI | React 19 + TypeScript |
| Build | Vite 8 |
| Estilos | Tailwind CSS 3 |
| IA | Gemini, llamada directa desde el cliente |
| i18n | i18next + react-i18next |
| SEO | react-helmet-async, sitemap, robots.txt, JSON-LD |
| PWA | vite-plugin-pwa |
| Tests | Vitest + Testing Library + jsdom |
| Lint | oxlint |

## Empezar en local

Requisitos: Node.js 20.19+ o 22.12+ (requisito de Vite 8) y npm.

```bash
git clone https://github.com/CesarMed06/SailTrim.git
cd SailTrim
npm install
npm run dev
```

Scripts disponibles:

```bash
npm run dev         # servidor de desarrollo
npm run build       # typecheck + build de producción
npm run preview     # sirve el build
npm test            # ejecuta la suite de tests
npm run typecheck   # solo comprobación de tipos
npm run lint        # oxlint
npm run nmea:mock   # servidor NMEA / Signal K de prueba en local
```

## Clave de Gemini

SailTrim usa la API de Gemini con la clave del propio usuario.

1. Entra en [Google AI Studio](https://aistudio.google.com/apikey) y crea una clave.
2. En la app, abre «Configurar clave» y pégala.

La clave se guarda solo en el navegador y se envía directamente a Google. Puedes borrarla en cualquier momento desde el mismo panel.

Sin clave, «Analizar trimado» muestra un plan de ejemplo con condiciones típicas, claramente etiquetado, para poder juzgar el resultado antes de darse de alta en nada.

## Probar la conexión NMEA en local

La app lee viento en vivo de un WebSocket que habla NMEA 0183 o Signal K. Para probarlo sin instrumentos:

1. Arranca el servidor de prueba: `npm run nmea:mock`. Escucha en `ws://127.0.0.1:3000/signalk/v1/stream` y envía una actualización de viento cada segundo.
2. Arranca la app con `npm run dev` y abre la dirección local (http://localhost:5173).
3. En «Conexión NMEA / Signal K», pega `ws://127.0.0.1:3000/signalk/v1/stream` y pulsa «Conectar».

Cada actualización lleva una frase `$IIMWV` y un delta de Signal K con el mismo viento, así que se mueven el feed, los instrumentos y la gráfica del historial de viento. El script no tiene dependencias. Opciones: `--port`, `--host 0.0.0.0` (para acceder desde otro dispositivo), `--interval`, `--quiet`, `--help`.

La web desplegada usa HTTPS y el navegador bloquea `ws://`: usa el servidor de desarrollo en local o un extremo `wss://`.

## Tests

```bash
npm test
```

Los 318 tests cubren el parser NMEA y Signal K (unidades, checksum, estado A/V, radianes), el servidor NMEA de prueba en local, utilidades de chat, manejo de imágenes, hooks de persistencia y estado de conexión, y componentes de UI como la rosa de los vientos, la gráfica de viento, el perfil del barco, los selectores de condiciones y el chat.

## Despliegue

Cualquier hosting estático sirve. En Vercel:

1. Importa el repositorio.
2. Build command: `npm run build`. Output: `dist`.
3. No se necesitan variables de entorno.

## Estructura

```
src/
├── components/       UI y tests de componentes
├── context/          estado global de trimado
├── hooks/            perfiles, historial de chat, conexión y simulación
├── lib/              parsers, prompts, imágenes y utilidades
├── i18n/             es.json / en.json
├── data/             glosario náutico y plan de ejemplo
└── types/            tipos compartidos
scripts/
└── nmea-mock-server.mjs   servidor WebSocket NMEA / Signal K de prueba en local
```

## Limitaciones conocidas

- La IA necesita conexión a internet.
- Por seguridad del navegador, solo se puede conectar a los instrumentos por WebSocket (normalmente con un servidor Signal K); no hay acceso directo al puerto serie.
- En una página HTTPS, `ws://` queda bloqueado: hay que usar `wss://` o ejecutar la app en local.
- La clave de Gemini se guarda en `localStorage` y queda bajo responsabilidad del usuario.
- Es una herramienta educativa: no sustituye el criterio del patrón, los manuales del barco ni las condiciones reales.

## Licencia

MIT. Ver [LICENSE](LICENSE).
