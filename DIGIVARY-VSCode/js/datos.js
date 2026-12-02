// Catálogo inicial (semilla). La tienda lee los productos desde js/db.js (localStorage); este archivo solo se usa la primera vez.
const PRODUCTOS_SEED = [
  {
    "idProducto": 1,
    "idCategoria": 1,
    "nombreCategoria": "Panadería Artesanal",
    "nombre": "Pan Artesanal de Campaña",
    "precio": 2.5,
    "stock": 25,
    "imagenUrl": "img/productos/p01.jpg"
  },
  {
    "idProducto": 2,
    "idCategoria": 1,
    "nombreCategoria": "Panadería Artesanal",
    "nombre": "Pan Baguette Tradicional",
    "precio": 1.8,
    "stock": 30,
    "imagenUrl": "img/productos/p02.jpg"
  },
  {
    "idProducto": 3,
    "idCategoria": 1,
    "nombreCategoria": "Panadería Artesanal",
    "nombre": "Pan de Molde Integral",
    "precio": 6.5,
    "stock": 12,
    "imagenUrl": "img/productos/p03.jpg"
  },
  {
    "idProducto": 4,
    "idCategoria": 1,
    "nombreCategoria": "Panadería Artesanal",
    "nombre": "Docena de Panes Variados",
    "precio": 12.0,
    "stock": 8,
    "imagenUrl": "img/productos/p04.jpg"
  },
  {
    "idProducto": 5,
    "idCategoria": 2,
    "nombreCategoria": "Pastelería y Repostería",
    "nombre": "Croissant de Mantequilla",
    "precio": 3.5,
    "stock": 20,
    "imagenUrl": "img/productos/p05.jpg"
  },
  {
    "idProducto": 6,
    "idCategoria": 2,
    "nombreCategoria": "Pastelería y Repostería",
    "nombre": "Mini Croissants (6 unidades)",
    "precio": 8.0,
    "stock": 14,
    "imagenUrl": "img/productos/p06.jpg"
  },
  {
    "idProducto": 7,
    "idCategoria": 2,
    "nombreCategoria": "Pastelería y Repostería",
    "nombre": "Torta de Frambuesa (Porción)",
    "precio": 5.5,
    "stock": 6,
    "imagenUrl": "img/productos/p07.jpg"
  },
  {
    "idProducto": 8,
    "idCategoria": 2,
    "nombreCategoria": "Pastelería y Repostería",
    "nombre": "Tiramisú Clásico",
    "precio": 7.0,
    "stock": 10,
    "imagenUrl": "img/productos/p08.jpg"
  },
  {
    "idProducto": 9,
    "idCategoria": 2,
    "nombreCategoria": "Pastelería y Repostería",
    "nombre": "Cupcake de Chocolate con Avellanas",
    "precio": 4.2,
    "stock": 15,
    "imagenUrl": "img/productos/p09.jpg"
  },
  {
    "idProducto": 10,
    "idCategoria": 2,
    "nombreCategoria": "Pastelería y Repostería",
    "nombre": "Galletas con Chispas de Chocolate",
    "precio": 2.0,
    "stock": 40,
    "imagenUrl": "img/productos/p10.jpg"
  },
  {
    "idProducto": 11,
    "idCategoria": 3,
    "nombreCategoria": "Empanadas y Salados",
    "nombre": "Empanada de Carne (Frita)",
    "precio": 4.5,
    "stock": 18,
    "imagenUrl": "img/productos/p11.jpg"
  },
  {
    "idProducto": 12,
    "idCategoria": 3,
    "nombreCategoria": "Empanadas y Salados",
    "nombre": "Surtido de Salados",
    "precio": 8.9,
    "stock": 5,
    "imagenUrl": "img/productos/p12.jpg"
  }
];
