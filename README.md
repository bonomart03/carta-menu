# 🍽️ Carta AR — Menú de restaurante con Realidad Aumentada

Carta digital para restaurantes. El cliente **elige un plato**, lo ve en **3D**, y
con un botón abre la **cámara del móvil** para colocar el plato en **tamaño real
sobre su mesa**, con sus **dimensiones**.

Funciona en el navegador del móvil, **sin instalar ninguna app**:

- **Android** → Google Scene Viewer / WebXR
- **iPhone / iPad** → AR Quick Look

---

## ▶️ Cómo probarlo en tu ordenador

Es un sitio estático (HTML/CSS/JS). Necesitas servirlo por HTTP (la AR y los
módulos no funcionan abriendo el archivo con `file://`).

```bash
# Desde la carpeta del proyecto:
npx serve .
# o, si tienes Python:
python -m http.server 8000
```

Abre `http://localhost:8000`. La vista 3D funciona en el ordenador; el botón
**"Ver en mi mesa"** (cámara AR) sólo aparece en móviles compatibles.

### Para probar la AR en el móvil
La AR necesita **HTTPS**. La forma más rápida:

```bash
npx serve . --ssl   # o despliega en Vercel (ver abajo) y abre la URL en el móvil
```

---

## 🚀 Desplegar en Vercel (recomendado)

```bash
npm i -g vercel
vercel        # despliegue de prueba (preview)
vercel --prod # producción
```

No necesita configuración: Vercel detecta el sitio estático. La URL resultante
ya es HTTPS, así que la AR funciona directamente en el móvil. Puedes generar un
**código QR** de esa URL para ponerlo en las mesas.

---

## 🧩 Cómo personalizar la carta

Todo está en **`data.js`**. Cada plato:

```js
{
  id: "burger",
  nombre: "Hamburguesa de la Casa",
  categoria: "Principales",
  precio: 12.5,
  descripcion: "...",
  tags: ["Popular"],
  kcal: 890,
  foto: "https://.../foto.jpg",
  model:    "modelos/burger.glb",   // 3D Android/Web
  iosModel: "modelos/burger.usdz",  // 3D iPhone
  dims: { ancho: 14, alto: 11, fondo: 14 }, // cm
}
```

Cambia `RESTAURANTE.nombre` y `claim` para tu marca. Los colores están en
`styles.css` (variables `--accent`, `--bg`, etc.).

---

## 📸 Cómo conseguir los modelos 3D de TUS platos

Los modelos actuales son **de muestra (placeholder)**. Para tus platos reales:

1. **Escaneo con el móvil (más fácil y barato).** Apps de fotogrametría:
   - iPhone (con LiDAR): **Polycam**, **RealityScan**, **Scaniverse**
   - Android: **Polycam**, **RealityScan**
   Das vueltas al plato haciendo fotos; la app genera el modelo 3D.
2. **Exporta** en **`.glb`** (Android/Web) y **`.usdz`** (iPhone). Polycam exporta ambos.
3. Guarda los archivos en una carpeta `modelos/` del proyecto y apunta
   `model` e `iosModel` a esas rutas en `data.js`.
4. Ajusta `dims` con las medidas reales del plato en centímetros (para las cotas
   que se muestran sobre el modelo).

> Consejo: mide el plato real con una regla y verifica que en AR sale a escala
> (el visor usa `ar-scale="fixed"`, es decir tamaño real 1:1).

---

## 📂 Estructura

```
CARTA MENU/
├── index.html   # estructura + visor <model-viewer>
├── styles.css   # diseño (tema oscuro, responsive)
├── app.js       # menú, filtros, modal, cotas de dimensiones
├── data.js      # ← TUS platos van aquí
└── README.md
```

---

## 🛠️ Próximos pasos posibles

- Panel de administración para editar la carta sin tocar código
- Añadir platos al carrito y enviar el pedido a cocina
- Multi-idioma / alérgenos
- Analíticas: qué platos se miran más en AR
