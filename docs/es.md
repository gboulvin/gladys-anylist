# AnyList

Listas de la compra de AnyList: ver, añadir y marcar artículos.

## Instalación

1. En Gladys, abre **Integraciones** y luego la tienda de integraciones externas.
2. Busca **AnyList** y haz clic en **Instalar**.
3. Espera a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abre la pestaña **Configuración**, introduce el **correo** y la **contraseña** de tu cuenta de AnyList y guarda. **Probar la conexión** comprueba los datos y muestra cuántas listas de la compra se han encontrado. El intervalo de actualización (de 60 a 3600 segundos, 300 por defecto) fija con qué frecuencia se leen las listas.

AnyList no tiene API oficial: la integración usa la de la aplicación web de AnyList, a través de la nube (se necesita acceso a Internet). Gladys guarda la contraseña como cualquier ajuste secreto; los tokens de sesión se guardan en el volumen de datos privado de la integración.

## Uso

Inicia el **descubrimiento de dispositivos**: cada lista de la compra de tu cuenta se convierte en un dispositivo con un contador **Artículos por comprar**. Las listas compartidas contigo están incluidas.

### Escenas y paneles

**Disparadores** (cuando algo cambia en AnyList, por ejemplo cuando alguien de la familia añade un artículo desde su móvil):

- **Artículo añadido**: filtro por lista; variables `list_name` e `item`.
- **Artículo marcado**: mismo filtro y mismas variables.

Los cambios hechos por una escena o un widget de Gladys no disparan nada, para que una escena no se dispare a sí misma. La primera lectura tras el arranque solo registra el estado actual.

**Acciones de escena**: **Añadir un artículo** (sin duplicar si ya está pendiente; uno marcado vuelve), **Marcar un artículo**, **Desmarcar un artículo**, **Eliminar un artículo** (se buscan por nombre, sin distinguir mayúsculas) y **Desmarcar todos los artículos**. Devuelven `found` / `added` y `to_buy` (artículos restantes) para las acciones siguientes.

**Widget** _Lista de la compra_: elige una lista en los ajustes del widget. Muestra el contador en vivo, los primeros artículos por comprar y los botones **Actualizar** y **Desmarcar todo**.

## Ayuda

¿Una pregunta o un problema? Pregunta en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abre una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-anylist/issues).
