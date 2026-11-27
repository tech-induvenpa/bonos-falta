# Bono por desempeño

Registro de faltas de montacarguistas, camisa negra y ayudantes de Induvenpa, y cálculo de cuánto suma o resta el bono de cada uno en el período, más lo que cobra por referidos.

## Language

**Bono**:
Lo que una **Persona** se juega por **Período**, para arriba y para abajo. En la pestaña Personas va el total en juego: 200 es de −100 a +100. Cada uno tiene su monto. Hasta el 27-nov-2026 iba de 0 al monto.
_Avoid_: incentivo, premio

**Persona**:
Alguien de la pestaña Personas. Desde el 27-nov-2026 se juegan el **Bono** los montacarguistas y los **Camisa negra**; los ayudantes siguen con 0 para que se les anoten **Faltas**; supervisores y cocineras salieron de la lista.
_Avoid_: trabajador, empleado, montacarguista (es solo un rol)

**Camisa negra**:
Rol de los de mayor cargo en los galpones (27-nov-2026: Rafael Guanipa, Marcos Casanova, Emerson Ponce y Manuel Lopez). Se escribe así en la columna Rol.

**Bono del mes**:
Lo que suma o resta el **Bono** en el **Período**: sin **Faltas**, la mitad de arriba (+100 de 200); con el **Descuento** al 100 %, la mitad de abajo (−100).

**Referido**:
**Persona** que alguien de la lista trajo a trabajar; se anota en la columna «Lo refirió».

**Pago por referido**:
Monto fijo al mes que cobra quien refirió, por cada **Referido** que sigue en la lista. Depende del rol de quien refiere, no del referido (pestaña Referidos; 27-nov-2026: montacarguistas 20 $, camisa negra 100 $). Las **Faltas** no lo tocan; se pierde si el **Referido** se va.

**Falta**:
Hecho que Marcos registra y que baja el **Bono** de las **Personas** que afecta.
_Avoid_: castigo, sanción, multa

**Tipo de falta**:
Ya no se pide (17-nov-2026): por ahora todas las **Faltas** son de conducta; las anteriores dicen «De conducta». El detalle va en texto libre: no hay catálogo de faltas.

**Lugar**:
Dónde pasó la **Falta**: uno de la pestaña Lugares (desde el 17-nov-2026: A, B, C, D o E); obligatorio. No cambia el **Descuento**.

**Gravedad**:
Leve, media o grave; cada una tiene un **Peso**. Hasta el 17-nov-2026 existió «crítica» (100 %); la grave la reemplazó.

**Peso**:
Porcentaje del total en juego del **Bono** que quita una **Falta** de esa **Gravedad** (desde el 17-nov-2026: leve 5 %, media 50 %, grave 100 %); se ajusta en la pestaña Pesos.
_Avoid_: castigo, multa

**Descuento**:
Suma de los **Pesos** de las **Faltas** de una **Persona** en el **Período**, con tope de 100 %.

**Período**:
Rango de días (Desde–Hasta) que cubre un **Estado del bono**; por defecto, el mes.
_Avoid_: quincena, corte

**Estado del bono**:
Lo que sumaría o restaría cada **Persona** si el **Período** cerrara ahora (**Bono del mes**, **Pago por referido** y total), y por qué, con la nota de Marcos en cada **Falta**; se recalcula solo.
_Avoid_: reporte

**Fecha de la falta**:
El día en que pasó; obligatoria y nunca futura. Distinta del **Registro**.

**Registro**:
Momento en que Marcos envió la **Falta**; con la **Fecha de la falta** mide si anota al momento.

**Cierre**:
El día de pago: deja una copia congelada del estado del bono (pestaña «Pagado …») y abre el **Período** siguiente.
_Avoid_: corte (es la fecha Hasta, no el acto)

**Anulada**:
**Falta** que no cuenta, con el motivo escrito; nunca se borra.
_Avoid_: borrada, eliminada

## Relationships

- Una **Falta** afecta a una o más **Personas** y tiene exactamente una **Gravedad** y un **Lugar**
- Una **Falta** «a todos» afecta a cada **Persona** de la lista del día en que se registró, no a quien entre después (ADR-0002)
- El **Descuento** nunca pasa de 100 %, pero las **Faltas** se siguen anotando
- El total de una **Persona** es su **Bono del mes** más su **Pago por referido**
- Un **Referido** cuenta si está en la lista el día del **Cierre**; si salió antes, ese mes no se paga
- Nadie cobra por referirse a sí mismo; un **Referido** que no se paga por un nombre o un rol mal escrito se avisa arriba del **Estado del bono**
- Una **Falta** cuenta en el **Período** que contiene su **Fecha de la falta**, no su **Registro**
- Una **Falta** con fecha de un **Período** ya cerrado se rechaza: lo pagado no cambia (decidido por Jorge, 16-nov-2026)
- Después de un **Cierre**, el **Período** nuevo empieza al día siguiente y corta el mismo día del mes siguiente

## Example dialogue

> **Dev:** "Si Marcos registra hoy una **Falta** grave de la semana pasada, ¿en qué **Período** cuenta?"
> **Jorge:** "En el que contiene la **Fecha de la falta**. El **Registro** solo sirve para medir si anota tarde."

## Flagged ambiguities

- Marcos Casanova registra las **Faltas** y también es **Camisa negra**: falta decidir quién registra las suyas (27-nov-2026). La página no guarda quién registró cada **Falta**.
- «castigo» se usó para la **Falta** y para el **Peso** — resuelto: la **Falta** es el hecho; el **Peso** es cuánto quita.
