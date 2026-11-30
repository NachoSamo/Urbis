# Urbis

**Documento de marca · Juani · Propuesta para revisión**

## Nombre

**Urbis** toma su nombre del latín y remite a la ciudad. Cada avistamiento aporta evidencia para ubicar una incidencia y seguir su evolución.

**Descriptor:** Visión por computadora para el mantenimiento urbano.

## Logo

![Símbolo de Urbis](marca/logo.svg)

Dos fachadas con ventanas y una entrada forman una esquina de ciudad. El auto a la izquierda y el contenedor a la derecha están dibujados en tres cuartos. La cámara apunta al contenedor, marcado en lima.

**Logo del equipo (Hackaranda):** en la portada del deck, pegado debajo de Urbis, va «by Hackaranda» (y más abajo «Movilidad urbana sustentable») con el logo horizontal de la dirección *Minimal / tech*: copa de jacarandá en píxeles con tronco de pista de circuito y «hackaranda» en Space Grotesk 700, en lila (`#9B7FD4`, `#B89CE8`) sobre el fondo del deck. Sale del sistema de marca de Hackaranda que armó Gina (artifact «Hackaranda», 13/11). Es la marca del equipo, no la del producto: no se mezcla con la paleta de Urbis fuera de esa línea.

## MLP

El detalle es de lectura: se retiran las acciones de aviso y barrida. «Auditoría del ticket» identifica el sistema o agente que interviene, qué hizo y a qué área derivó el caso. Los ejemplos de agentes conversacionales y confirmaciones son simulados. La landing ya no tiene la franja superior lima. Esta iteración compila; su revisión visual está pendiente.

El mapa muestra incidencias detectadas. Cada marcador ofrece una vista previa y abre un ticket con evidencia, ubicación, auditoría y responsable. Las zonas de calor muestran atención y cobertura. El mapa mantiene una única vista oscura con marcadores y zonas de calor, inclinada a 60°. Al seleccionar un ticket o cuadrante se acerca al lugar; «Ver toda Córdoba» vuelve a la vista general. Se retiran las rutas sugeridas por pedido de Juani (13/11). [Prototipo React](../frontend/README.md) · [Solución paso a paso](docs/producto/solucion-paso-a-paso.md)

**Consola de operaciones (29/11).** El producto se presenta como un centro de monitoreo: carril de navegación a la izquierda, franja de indicadores, mapa permanente y panel lateral fijo con la lista de incidencias y su detalle. El ticket ya no se abre en una tarjeta sobre el mapa: el mapa no se tapa nunca. Los marcadores se agrupan cuando hay muchos. Decisiones y opciones, en el decision log del 29/11.

**Sistema de diseño.** La paleta de la tabla no cambia: se formaliza en tokens (`frontend/src/styles/tokens.css`) junto con una escala de espaciado de 4 px, radios de 3 a 12 px (rectos en la estructura, suaves solo en lo que flota sobre el mapa) y tres niveles de elevación reservados para lo que se superpone al mapa. Tipografías sin cambios: Barlow para interfaz e IBM Plex Mono para horas, identificadores, coordenadas y cifras. Se suma una etiqueta micro —mono, 11 px, versalita con tracking— para rotular columnas y secciones del tablero. La iconografía es propia: un solo trazo en una grilla de 24, dibujada desde el objeto de la calle (contenedor, poste, rama, cable); no se usan emojis.

**Estado sin depender del color.** El marcador combina relleno (gravedad) y anillo (estado del ticket): lleno sin anillo es «Detectada», anillo lima «Área avisada», anillo gris «Posiblemente resuelta» y anillo verde «Resolución confirmada»; las cerradas quedan huecas. La lista y la ficha escriben siempre el estado y la gravedad, y la leyenda del mapa muestra las dos escalas por separado.

## Misión

Ayudar a los municipios a detectar, ubicar y derivar incidencias urbanas con las cámaras y los recorridos que ya tienen.

## Visión

Que las ciudades puedan observar su territorio de forma continua y responder antes a los problemas de mantenimiento.

## Slogan

**Detección urbana desde el patrullaje.** El slogan describe cómo se detectan incidencias a partir de los recorridos de patrullaje.

## Paleta

| Color | HEX | Uso |
|---|---|---|
| Asfalto | `#11191C` | Fondo general y base del símbolo |
| Pizarra | `#19252B` | Paneles superpuestos |
| Niebla | `#EAF0F0` | Texto principal |
| Lima | `#DFF691` | Acción principal, selección y símbolo |
| Terracota | `#BD472D` | Punto crítico |
| Ámbar | `#D79939` | Demanda alta |
| Oliva | `#B2A638` | Demanda media |
| Verde | `#428571` | Demanda baja |

El mapa usa una base negra con calles y edificios en tonos oscuros. La capa de calor colorea las zonas observadas y la leyenda identifica sus niveles. El detalle del ticket muestra por escrito el nivel y el estado de revisión.

La landing del prototipo usa un fondo oscuro entre `#0E1311` y `#202D27`, texto claro y acentos lima. La portada compacta muestra clips de detección simulada y debajo aparece el sistema interactivo enmarcado como un monitor. La composición toma como referencia [Vialytics](https://www.vialytics.com/). El mapa conserva la paleta de la tabla.

## Tipografía y tono

Barlow para títulos e interfaz. IBM Plex Mono para horas y datos compactos. El tono es directo y operativo. Usamos «Punto crítico», «Sin dato» y «Ver toda Córdoba». Las cifras de impacto muestran si son simuladas o estimadas y exponen sus supuestos.

[Referencias de diseño](marca/referencias/README.md) · [Prototipo](marca/prototipo-recoleccion-video.html)

[Prototipo React y referencias de mapa](../frontend/README.md).
