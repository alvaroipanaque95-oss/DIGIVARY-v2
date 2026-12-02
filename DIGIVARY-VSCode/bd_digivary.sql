DROP DATABASE IF EXISTS bd_digivary;
CREATE DATABASE bd_digivary
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;
USE bd_digivary;

-- Tabla: categorias (catálogo de rubros del producto)

CREATE TABLE categorias (
    id_categoria INT AUTO_INCREMENT PRIMARY KEY,
    nombre       VARCHAR(80)  NOT NULL UNIQUE,
    descripcion  VARCHAR(200) NULL
) ENGINE=InnoDB;

-- Tabla: productos (eliminación lógica mediante la columna activo)

CREATE TABLE productos (
    id_producto  INT AUTO_INCREMENT PRIMARY KEY,
    id_categoria INT          NOT NULL,
    nombre       VARCHAR(120) NOT NULL,
    descripcion  VARCHAR(300) NULL,
    precio       DECIMAL(8,2) NOT NULL,
    stock        INT          NOT NULL DEFAULT 0,
    imagen_url   VARCHAR(500) NULL,
    activo       TINYINT(1)   NOT NULL DEFAULT 1,
    CONSTRAINT fk_producto_categoria
        FOREIGN KEY (id_categoria) REFERENCES categorias (id_categoria)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Tabla: pedidos (cabecera de cada compra)

CREATE TABLE pedidos (
    id_pedido      INT AUTO_INCREMENT PRIMARY KEY,
    nombre_cliente VARCHAR(120) NOT NULL,
    email          VARCHAR(120) NOT NULL,
    telefono       VARCHAR(20)  NOT NULL,
    direccion      VARCHAR(200) NOT NULL,
    metodo_pago    VARCHAR(30)  NOT NULL,
    total          DECIMAL(10,2) NOT NULL,
    fecha_registro DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    tipo_entrega   VARCHAR(20)  NOT NULL DEFAULT 'Delivery',   -- Delivery | Tienda
    ciudad         VARCHAR(80)  NULL,                          -- zona de delivery
    costo_envio    DECIMAL(8,2) NOT NULL DEFAULT 0,
    hora_entrega   VARCHAR(20)  NULL,                          -- 'Lo antes posible' o HH:MM
    codigo_recojo  VARCHAR(12)  NULL,                          -- solo recojo en tienda
    estado         VARCHAR(20)  NOT NULL DEFAULT 'Pendiente'   -- Pendiente | Enviado | Entregado | Cancelada
) ENGINE=InnoDB;


-- Tabla: pedido_detalle (líneas de cada pedido; guarda snapshot de nombre y precio por si el producto cambia después)

CREATE TABLE pedido_detalle (
    id_detalle      INT AUTO_INCREMENT PRIMARY KEY,
    id_pedido       INT           NOT NULL,
    id_producto     INT           NOT NULL,
    nombre_producto VARCHAR(120)  NOT NULL,
    precio_unitario DECIMAL(8,2)  NOT NULL,
    cantidad        INT           NOT NULL,
    CONSTRAINT fk_detalle_pedido
        FOREIGN KEY (id_pedido) REFERENCES pedidos (id_pedido)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
    CONSTRAINT fk_detalle_producto
        FOREIGN KEY (id_producto) REFERENCES productos (id_producto)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Datos iniciales: categorías
INSERT INTO categorias (nombre, descripcion) VALUES
('Panadería Artesanal',       'Panes de fermentación lenta y masa madre'),
('Pastelería y Repostería',   'Tortas, croissants, galletas y postres'),
('Empanadas y Salados',       'Empanadas, salados y combinados del día');

-- Datos iniciales: productos (imágenes verificadas de Unsplash)

INSERT INTO productos (id_categoria, nombre, precio, stock, imagen_url) VALUES
(1, 'Pan Artesanal de Campaña',           2.50, 25, 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=600&q=70'),
(1, 'Pan Baguette Tradicional',           1.80, 30, 'https://images.unsplash.com/photo-1517433670267-08bbd4be890f?auto=format&fit=crop&w=600&q=70'),
(1, 'Pan de Molde Integral',              6.50, 12, 'https://images.unsplash.com/photo-1549931319-a545dcf3bc73?auto=format&fit=crop&w=600&q=70'),
(1, 'Docena de Panes Variados',          12.00,  8, 'https://images.unsplash.com/photo-1608198093002-ad4e005484ec?auto=format&fit=crop&w=600&q=70'),
(2, 'Croissant de Mantequilla',           3.50, 20, 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=600&q=70'),
(2, 'Mini Croissants (6 unidades)',       8.00, 14, 'https://images.unsplash.com/photo-1530610476181-d83430b64dcd?auto=format&fit=crop&w=600&q=70'),
(2, 'Torta de Frambuesa (Porción)',       5.50,  6, 'https://images.unsplash.com/photo-1565958011703-44f9829ba187?auto=format&fit=crop&w=600&q=70'),
(2, 'Tiramisú Clásico',                   7.00, 10, 'https://images.unsplash.com/photo-1571115177098-24ec42ed204d?auto=format&fit=crop&w=600&q=70'),
(2, 'Cupcake de Chocolate con Avellanas', 4.20, 15, 'https://images.unsplash.com/photo-1603532648955-039310d9ed75?auto=format&fit=crop&w=600&q=70'),
(2, 'Galletas con Chispas de Chocolate',  2.00, 40, 'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?auto=format&fit=crop&w=600&q=70'),
(3, 'Empanada de Carne (Frita)',          4.50, 18, 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=600&q=70'),
(3, 'Surtido de Salados',                 8.90,  5, 'https://images.unsplash.com/photo-1568254183919-78a4f43a2877?auto=format&fit=crop&w=600&q=70');


-- Consultas de verificación

-- Ver el catálogo completo con su categoría:
-- SELECT p.id_producto, c.nombre AS categoria, p.nombre, p.precio, p.stock, p.activo
--   FROM productos p INNER JOIN categorias c ON p.id_categoria = c.id_categoria
--  ORDER BY p.id_producto;

-- Ver un pedido con sus líneas:
-- SELECT p.id_pedido, p.nombre_cliente, p.total, d.nombre_producto,
--        d.precio_unitario, d.cantidad
--   FROM pedidos p INNER JOIN pedido_detalle d ON p.id_pedido = d.id_pedido;


-- ---------------------------------------------------------------
-- Mensajes de los formularios de la tienda (consultas, encargos, opiniones)
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS mensajes (
    id_mensaje     INT PRIMARY KEY AUTO_INCREMENT,
    tipo           VARCHAR(20)  NOT NULL,            -- consulta | encargo | opinion
    nombre         VARCHAR(120),
    email          VARCHAR(120),
    telefono       VARCHAR(20),
    asunto         VARCHAR(120),
    mensaje        TEXT,
    detalle        TEXT,                             -- JSON con datos extra (fecha de entrega, porciones, etc.)
    valoracion     TINYINT      NOT NULL DEFAULT 0,  -- 1-5 en opiniones
    leido          TINYINT(1)   NOT NULL DEFAULT 0,
    fecha_registro DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------
-- Ventas: se registra una fila cuando el pedido pasa a «Entregado»
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ventas (
    id_venta     INT PRIMARY KEY AUTO_INCREMENT,
    id_pedido    INT NOT NULL,
    fecha_venta  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    total        DECIMAL(10,2) NOT NULL,
    metodo_pago  VARCHAR(40),
    tipo_entrega VARCHAR(20),
    CONSTRAINT fk_venta_pedido FOREIGN KEY (id_pedido) REFERENCES pedidos (id_pedido) ON DELETE CASCADE
);
