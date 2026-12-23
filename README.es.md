# apptoria-skills

[English](README.md) | **Español**

La fábrica de ApptorIA convertida en skills de Claude Code. En vez de un orquestador que llama a la API por su cuenta, el mismo proceso corre dentro de tu conversación de Claude Code (terminal o pestaña Code de Claude Desktop), con tu suscripción y contigo aprobando los pasos importantes.

## Qué incluye

| Skill | Etapa | Qué hace |
|---|---|---|
| `/apptoria` | Coordinador | Recibe el pedido y recorre las etapas en orden. Es la única que necesitas llamar. |
| `/apptoria-intake` | 1. Entrada | Analiza el pedido, consulta el brain y pregunta solo lo que cambia lo que se construye. Escribe `request.md`. |
| `/apptoria-plan` | 2. Plan | Divide el trabajo en pasos pequeños con criterios de terminado. Tú apruebas. Escribe `plan.md`. |
| `/apptoria-build` | 3. Construcción | Construye un paso, con tests primero, siguiendo el stack y las convenciones del brain. Hace commit. |
| `/apptoria-verify` | 4. Verificación | Corre lint, tipos, tests y build, y pide una revisión independiente. Si algo falla, vuelve a construcción. |
| `/apptoria-review` | Revisor | Revisa el cambio en un subagente con contexto limpio: no ve cómo se escribió el código. Revisa cada formulario línea por línea (valores por defecto, líneas repetidas, opciones deshabilitadas). |
| `/apptoria-browser` | 5. Revisión en navegador | Abre la app en una pestaña real de tu PC y la usa como una persona: clics, formularios, rechazar y corregir, varias líneas, capturas a 360 px y escritorio, errores de consola. Si no hay navegador disponible, se detiene y espera tu aviso. |
| `/apptoria-preview` | 6. Preview | Levanta la app en tu equipo, te dice qué probar y guarda tus comentarios. |
| `/apptoria-brain` | 7. Brain | Crea el `brain/` del proyecto y registra decisiones y lecciones al cerrar cada tarea. |

## Un agente especializado por etapa

Las etapas que requieren criterio no corren en tu conversación principal: cada una corre en su propio subagente, con un rol definido, un modelo fijo y contexto limpio. El agente arranca sabiendo solo lo que tiene que hacer, lee su archivo de entrada en `.apptoria/`, escribe su archivo de salida y devuelve un informe corto. `/apptoria` es el coordinador: es el único que habla contigo y pasa el trabajo de un agente al siguiente por archivos, no por memoria de la conversación.

| Etapa | Agente | Modelo | Recibe | Entrega |
|---|---|---|---|---|
| 1. Entrada | `apptoria-analyst` | Fable | el pedido, `brain/` | `request.md` y las preguntas para ti |
| 2. Plan | `apptoria-planner` | Fable | `request.md`, `brain/` | `plan.md` en borrador |
| 3. Construcción | `apptoria-builder` | Sonnet | `plan.md`, `brain/` | código, tests y commit |
| 4. Revisión | `apptoria-reviewer` | Opus | `plan.md`, `brain/`, el diff | hallazgos con severidad |
| 5. Navegador | `apptoria-browser-tester` | Opus | `plan.md`, la app corriendo | `browser.md` y capturas |

Lo que sigue en la conversación principal, con el modelo que tengas en la sesión: los comandos de verificación (lint, tipos, tests, build), la preview y el brain, porque son comandos simples o hablan contigo.

Detalles que conviene saber:

- Un subagente no puede hacerte preguntas. El analista devuelve las preguntas ya redactadas y el coordinador te las muestra tal cual; tu respuesta vuelve al analista palabra por palabra. Lo mismo con el plan: el planificador lo deja en borrador y solo tu respuesta lo aprueba.
- El modelo de cada agente está en su archivo, en `agents/apptoria-*.md` (campo `model`). Para cambiarlo, edita ese campo y vuelve a instalar.
- Si los agentes no están instalados, `/apptoria` usa un agente genérico con el mismo modelo y te avisa.
- El agente del navegador usa las herramientas de navegador de tu sesión. Si no las recibe, el coordinador hace la revisión en la conversación principal antes de pedirte nada.

Además:

- `agents/`: la definición de los cinco agentes (rol y modelo).
- `skills/apptoria/rules.md`: las reglas de la fábrica, definidas una sola vez (seguridad, áreas sensibles, estándares, camino ligero, rondas de arreglo, skills externas, límites de gasto). Las skills de etapa apuntan ahí en vez de repetirlas.
- `skills/apptoria/scripts/guard.mjs`: un hook de seguridad opcional y chico, que frena la forma habitual de un error (leer archivos con secretos, `git push --force`, push a `main`, saltarse los hooks de commit, borrar la carpeta entera). Es una segunda red, no una barrera.
- `skills/apptoria-browser/scripts/smoke.mjs`: ayudante sin pantalla (Playwright) que saca capturas a 360 y 1280 px y mide desborde, campos sin etiqueta, contraste y errores de consola. Complementa la pestaña real, no la reemplaza.
- `skills/apptoria-brain/templates/brain/`: la plantilla del brain de un proyecto.
- `skills/apptoria-brain/stacks/`: perfiles de stack (`web` para apps web, `other` para API, herramienta de línea de comandos, script o cualquier otra cosa).

La fábrica no asume que todo es una app web. El plan dice si el producto tiene pantallas y dónde viven sus datos. Sin pantallas, la revisión en navegador no aplica y la preview son los comandos o peticiones exactos para probarlo. Con login, varios usuarios o base de datos real, la base de datos es un área sensible que apruebas en el plan, y los tests y la preview nunca tocan tus datos reales.

## Skills externas opcionales

Si tienes otras skills instaladas en Claude Code, la fábrica las llama en el punto donde ayudan. No copia su texto y no las necesita: si una no está instalada, la etapa corre igual que antes, sin preguntarte nada.

| Skill externa | Dónde se usa | Cuándo |
|---|---|---|
| `frontend-design` | Plan | Cuando un paso crea una pantalla o cambia cómo se ve, incluido un rediseño de pantallas que ya existen (el plan lo marca con `Look: changes` y entonces su uso es obligatorio si está instalada; el resultado queda en el plan como dirección de diseño y el constructor la sigue sin volver a llamarla). El plan anota la dirección visual; `brain/ui.md` manda si ya existe. |
| `superdesign` | Parada del plan | Pantallas nuevas sin estilo decidido, o cuando pides un rediseño. Te ofrece ver dos o tres variantes antes de construir, en la misma parada del plan. Solo corre si dices que sí, porque usa un servicio externo. |
| `simplify` | Construcción | Al final de cada paso, con los tests en verde y antes del commit. Luego se vuelven a correr las verificaciones. |
| `security-review` | Verificación | Segunda opinión cuando el paso toca login, acceso, datos personales, pagos o secretos. |
| `code-review` | Verificación | Segunda opinión en pasos con áreas sensibles y en el último paso de una tarea normal. Esfuerzo medio, sin aplicar cambios ni publicar comentarios. |
| `vercel:deploy`, `vercel:verification` | Preview | Solo si pides con palabras una dirección real. Despliegue de preview con datos ficticios, nunca producción. |
| Auditorías SEO y GEO | Cierre | Solo en sitios web públicos. Hasta dos auditorías, como consejo en el mensaje de cierre. Nunca bloquean. |

Reglas que no cambian: el revisor propio y la revisión en navegador corren siempre, los hallazgos de una segunda opinión los arregla el constructor, ninguna skill externa agrega una parada ni cambia el alcance, y nada sale de tu PC sin que lo apruebes. Cada uso queda en `log.md` como `helper <skill>: ...`. El detalle está en `skills/apptoria/rules.md`, sección "Optional helper skills".

## Requisitos

- Claude Code (terminal o Claude Desktop, pestaña Code).
- Git en el proyecto, recomendado: cada tarea va en su propia rama.
- Node 18 o superior, para el hook de seguridad y el ayudante de capturas.
- Para la revisión en navegador: la extensión Claude in Chrome activa, o la app Claude Desktop abierta (usa su navegador integrado). En la terminal, inicia con `claude --chrome`, o escribe `/chrome` dentro de la sesión para conectarlo sin reiniciar (ahí mismo puedes dejarlo activado por defecto). Para las capturas y medidas automáticas el perfil web agrega `playwright-core` como dependencia de desarrollo: no descarga ningún navegador y usa el Chrome o Edge que ya tienes.
- Acceso a los modelos Fable, Sonnet y Opus en tu plan, que son los que usan los agentes.

## Instalación

Primero trae el repositorio a tu PC:

```powershell
git clone https://github.com/codxel/apptoria-skills.git
cd apptoria-skills
```

Luego elige una de dos formas.

**Para todos tus proyectos** (carpeta personal):

```powershell
.\install.ps1
```

Copia las skills a `%USERPROFILE%\.claude\skills` y los agentes a `%USERPROFILE%\.claude\agents`.

**Para un solo proyecto:**

```powershell
.\install.ps1 -Project C:\ruta\a\mi-proyecto
```

Copia las skills a `mi-proyecto\.claude\skills` y los agentes a `mi-proyecto\.claude\agents`.

También puedes copiar a mano las carpetas que están dentro de `skills\` a cualquiera de esos dos destinos. Deben quedar así: `.claude\skills\apptoria\SKILL.md`, `.claude\skills\apptoria-intake\SKILL.md`, y las demás igual. Copia las nueve juntas, porque se llaman entre sí, y copia también los archivos de `agents\` a `.claude\agents\`.

En macOS o Linux usa `./install.sh` (sin argumentos para la carpeta personal, o con la ruta del proyecto).

Si PowerShell no deja ejecutar el script, usa: `powershell -ExecutionPolicy Bypass -File .\install.ps1`.

Después de instalar, abre una sesión nueva de Claude Code. Escribe `/` y deberías ver `apptoria` en la lista, y en `/agents` los cinco agentes `apptoria-*`. El instalador solo reemplaza los agentes `apptoria-*.md`; no toca otros agentes que tengas.

### Actualizar

```powershell
git pull
.\install.ps1
```

El instalador reemplaza las nueve carpetas de skills y los cinco agentes de la fábrica, así que un cambio hecho a mano en la copia instalada se pierde: hazlo en este repositorio.

## Uso

Abre Claude Code en la carpeta del proyecto (puede estar vacía) y escribe:

```
/apptoria una app para registrar pedidos de una distribuidora, con lista de pedidos y estado de entrega
```

Lo que pasa después:

0. **Antes de empezar:** revisa si hay un navegador conectado. Si no lo hay, te lo dice en una línea (escribe `/chrome`, o inicia la próxima sesión con `claude --chrome`) y sigue; no espera al final para avisarte.
1. **Primera vez en el proyecto:** crea `.apptoria/` (se agrega a `.gitignore`), inicia git, crea `brain/` con el perfil que corresponde al pedido e instala el hook de seguridad. No se detiene por esto: te lo muestra en una línea junto a las preguntas y lo cambias con una palabra.
2. **Entrada:** te hace solo las preguntas que cambian lo que se construye, con opciones y una recomendada. Lo barato de cambiar (moneda, zona horaria, formato de fecha) va como valor por defecto y aparece en el plan.
3. **Plan:** te muestra los pasos, los valores por defecto y qué formularios se van a recorrer en el navegador. Respondes aprobar, cambiar algo o cancelar.
4. **Construcción y verificación:** paso por paso. Si la verificación falla dos veces en el mismo paso, se detiene y te pregunta en vez de seguir gastando.
5. **Revisión en navegador:** al terminar el último paso abre una pestaña real en tu PC y usa la app. Lo que encuentra vuelve a construcción. **Si tu PC no está conectada o no hay navegador disponible, se detiene y espera tu aviso**; no se salta la revisión.
6. **Cierre, en una sola parada:** levanta la preview y te envía un solo mensaje con qué probar, las entradas que propone para el brain y la pregunta del merge. Respondes las tres cosas juntas, por ejemplo "todo sí". Nunca hace push sin que lo pidas.

Una tarea normal tiene tres paradas: preguntas, plan y cierre.

### Cuando falta el navegador

Si en la revisión en navegador no encuentra una pestaña que pueda manejar, te avisa y espera. Primero te sugiere conectarlo sin perder la sesión: escribe `/chrome` y elige conectar o reconectar la extensión. Solo si eso no funciona hace falta cerrar, iniciar con `claude --chrome` y escribir `/apptoria continue`. Respondes una de tres cosas, en cualquier idioma:

| Respuesta | Qué pasa |
|---|---|
| `ready` | Ya conectaste la PC (Claude in Chrome o Claude Desktop). Vuelve a buscar el navegador y hace la revisión. |
| `no browser` | Aceptas seguir sin la pestaña real. Corre solo las capturas automáticas y deja anotado que tú lo decidiste. |
| `I'll test it` | Te deja la lista de recorridos para que los hagas tú en la preview. |

### Dónde queda el producto

Las skills trabajan siempre sobre los archivos de la carpeta del proyecto en tu PC (por ejemplo `C:\proyectos\mi-app`). No construyen en otro lado para entregarte un zip: lo que ves en la carpeta es el producto, con su git, su `brain/` y su `.apptoria/`. Si la sesión corre en la nube, trabaja a través del acceso a tu carpeta; si no puede llegar a ella, se detiene y te lo pide.

Los datos que guarda una app de negocio (clientes, pedidos) también quedan en un archivo local dentro del proyecto (`data/`), así que no se pierden al reiniciar.

Otros comandos:

| Comando | Para qué |
|---|---|
| `/apptoria continue` | Retoma la tarea abierta donde quedó (sirve en una sesión nueva). |
| `/apptoria status` | Dice en qué etapa está la tarea y qué espera de ti. |
| `/apptoria-brain init web` | Solo crear el brain de un proyecto. |
| `/apptoria-brain decision usamos SQLite hasta tener 100 clientes` | Registrar una decisión directamente. |
| `/apptoria-review` | Pedir una revisión independiente de la rama de la tarea. |
| `/apptoria-browser` | Recorrer la app en una pestaña real cuando quieras. |
| `/apptoria-preview start` | Levantar el preview cuando quieras. |

Cada etapa también funciona sola si quieres ir a mano: `/apptoria-intake`, `/apptoria-plan`, `/apptoria-build S2`, `/apptoria-verify`.

## Qué queda en tu proyecto

```
mi-proyecto/
  brain/                      memoria del producto, va en git
    product.md  architecture.md  conventions.md  security.md  ui.md  glossary.md
    decisions/0001-stack.md
    lessons/
  .apptoria/                   rastro de la fábrica, fuera de git
    state.json                tarea y etapa actual
    tasks/001-lista-pedidos/
      request.md              pedido, puntos, preguntas y respuestas
      plan.md                 pasos, criterios, aprobación
      review.md               verificación y hallazgos
      browser.md              recorridos en el navegador y hallazgos
      browser/                capturas a 360 px y escritorio
      preview.md              qué probar
      log.md                  bitácora de etapas, con hora en cada línea
  .claude/hooks/apptoria-guard.mjs   solo si instalaste el hook
```

## El hook de seguridad

Es opcional y se instala por proyecto. `/apptoria` lo instala la primera vez (te avisa y puedes decir que no), o puedes hacerlo a mano:

```powershell
node "$env:USERPROFILE\.claude\skills\apptoria\scripts\setup-guard.mjs" C:\ruta\a\mi-proyecto
```

El instalador hace dos cosas en `.claude\settings.json` del proyecto, y empiezan a funcionar en la siguiente sesión:

1. **Reglas de permisos de Claude Code** (`permissions.deny` y `permissions.ask`). Las revisa Claude Code mismo, también dentro de comandos compuestos. Cada regla de comandos está dos veces, para Bash y para PowerShell, porque una regla `Bash(...)` no dice nada sobre PowerShell. Bloquean leer `.env` y llaves, `git push --force` y `git commit --no-verify`; preguntan antes de `git push`, `git reset --hard`, `git clean` y editar `brain/security.md`. El instalador nunca borra una regla que hayas escrito tú.
2. **El hook** (`.claude\hooks\apptoria-guard.mjs`, unas 220 líneas). Cubre lo que las reglas no expresan bien: cualquier archivo con nombre de secreto en cualquier carpeta (deja pasar `.env.example`), push a `main` o `master`, borrados recursivos de la carpeta entera, de `.git`, de tu carpeta personal o de rutas con `..` (`rm -rf ./*`, `Remove-Item -Recurse -Force *`, `rd /s`), `git commit -n`, `git add -A` y `git add .` (la fábrica agrega los archivos por nombre), descargar algo para ejecutarlo directo, instalaciones globales, `npm dlx`, `npm publish` y un `npx` que descargaría un paquete que no está en el proyecto. Un `npx` de una herramienta ya instalada en `node_modules\.bin` pasa sin preguntar, igual que `npx --no-install`.

Ambos se aplican también a lo que hacen los subagentes. Cada pregunta y cada bloqueo del hook queda en `.apptoria/guard.log` con hora, comando y motivo; si una corrida se siente lenta, ese archivo dice qué la detuvo. Si actualizas las skills, `/apptoria` refresca la copia del proyecto la próxima vez que corra.

Para quitarlo, borra la entrada de `PreToolUse` y las reglas en `.claude\settings.json`.

### Qué no hace

Es una red para el error habitual, no una barrera de seguridad. El hook lee las palabras del comando y no interpreta la sintaxis de la terminal: un comando escondido dentro de `sh -c "..."`, un texto que se envía a una terminal con `echo ... | bash`, un heredoc o un script que abre el archivo por su cuenta no los ve. Es a propósito: intentar interpretar todas las formas de una terminal agranda el hook y aun así deja huecos.

Tampoco frena un borrado recursivo de una carpeta normal del proyecto (`Remove-Item -Recurse -Force dist`), porque es parte del trabajo diario, ni el de una ruta absoluta en otra parte del disco que no sea tu carpeta personal ni contenga el proyecto.

Lo que protege de verdad el proyecto:

- No tener secretos reales en la carpeta del proyecto. Las previews y los tests usan datos ficticios y no leen `.env`.
- Que el push lo decidas tú. La fábrica hace el merge en local y no publica nada.
- El modo de permisos de tu sesión de Claude Code.
- Aislamiento real, si lo necesitas: el sandbox de Claude Code solo funciona en macOS, Linux y WSL2, no en Windows nativo. En Windows eso significa correr Claude Code dentro de WSL2, un contenedor o una máquina virtual.

### Si Claude Code pregunta por cada archivo

Eso no viene del hook: es el modo de permisos normal de Claude Code. Una tarea escribe decenas de archivos, así que conviene cambiar a "aceptar ediciones" con Shift+Tab al empezar. Las skills nunca cambian ese modo por ti.

## Cambiar algo

Las pruebas del guard y de su instalador corren con Node, sin instalar nada:

```
node --test tests/*.test.mjs
```

GitHub Actions las corre en Windows y Linux en cada push a `main` y en cada pull request, junto con una instalación de prueba.

Cada skill es un archivo `SKILL.md` de texto y cada agente un archivo en `agents/`. Edita la copia de esta carpeta y vuelve a correr el instalador. Las skills están escritas solo en inglés, para que no haya dos copias de las reglas, y Claude te habla en el idioma en que le escribas. Si cambias el README, cambia también su versión en el otro idioma; la versión en inglés es la principal.

## Licencia

Todavía sin licencia: todos los derechos reservados. Puedes leer el código aquí, pero no hay permiso para reutilizarlo ni redistribuirlo.
