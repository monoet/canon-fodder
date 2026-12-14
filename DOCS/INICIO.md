# Lore Shift en español

[Portada](../README.md) · [Ejemplo completo en inglés](WALKTHROUGH.md) · [Matriz de acciones](MATRIX.md)

Una frase puede dar pie a una región, una criatura y una misión. En Lore Shift, los agentes trabajan por turnos sobre las mismas notas. Cada uno tiene una responsabilidad y puede dejar una pregunta para el siguiente. Tú decides qué pertenece al mundo.

## Primera prueba

Con Node.js 24 o posterior, abre una terminal en la carpeta del repositorio y ejecuta lo siguiente.

```sh
node lore.mjs demo
```

Verás cómo se desarrolla una idea sobre un ferry que entrega las cartas de mañana. La demostración usa respuestas de ejemplo en una carpeta temporal. Funciona sin internet y sin claves.

## Tu primer mundo

```sh
node lore.mjs init
node lore.mjs seed campanas "Las campanas solo suenan cuando alguien se va del pueblo."
node lore.mjs shift campanas --window dawn --roles baton,meridian,briar,spindle
node lore.mjs status campanas
```

Abre `vault/` como bóveda en Obsidian o como carpeta en tu editor. En `World.md` indica el idioma de escritura, el tono y los temas que te reservas. Elige un identificador de la lista que imprimió el comando anterior y úsalo en lugar de `ORDEN`.

```sh
node lore.mjs prompt campanas ORDEN
```

Ese comando reúne el encargo y la evidencia. Puedes contestar tú, darle el texto a un asistente o [conectar un programa](SHIFTS.md#connect-a-writer). Si elegiste la orden de Meridian, una respuesta podría ser la siguiente.

```sh
node lore.mjs reply campanas ORDEN "La única salida pasa bajo el campanario. Un desvío por el río pondría la regla a prueba."
node lore.mjs infer campanas ORDEN cruce "Quien abandona el pueblo por el camino cruza bajo el campanario."
node lore.mjs inspect campanas cruce
```

## De una idea a un hecho

1. **Propuestas** conserva la idea y las alternativas. Un encargo pendiente sigue abierto hasta que alguien aporta algo o explica qué le falta.
2. **Inferencia** contiene una afirmación concreta que se desprende de una propuesta. Briar revisa a Meridian y viceversa. Cada especialidad tiene sus propios revisores.
3. **Canon** recibe únicamente lo que apruebes. Tras los revisores de dominio intervienen Prism y Quill. El comando `inspect` indica a quién le toca y, al final, muestra el código de aprobación.

El [recorrido completo](WALKTHROUGH.md) incluye los comandos de revisión, devolución y aprobación. Un cambio en las pruebas del hilo invalida el código previo. La herramienta comprueba el orden y las notas. El criterio creativo queda en manos de los participantes.

El reloj usa UTC por defecto. Para ver el horario de otra zona, prueba `node lore.mjs matrix --zone America/Bogota`. Puedes [programar turnos recurrentes](SHIFTS.md#schedule-a-shift). La instalación por sí sola no inicia procesos.

Las notas personales quedan en `vault/`, fuera del seguimiento habitual de Git. Si conectas un modelo externo, comprueba qué datos podrá recibir. La licencia del proyecto sigue pendiente.
