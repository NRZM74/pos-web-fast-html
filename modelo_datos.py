import sqlite3
from datetime import datetime

def conectar_db():
    """Establece conexión con la base de datos SQLite."""
    return sqlite3.connect("inventario_pos.db")

def inicializar_base_datos():
    """Crea las tablas necesarias si no existen y añade datos iniciales."""
    conn = conectar_db()
    cursor = conn.cursor()
    
    # Tabla de productos (con soporte para stock_separado)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS productos (
            id_producto INTEGER PRIMARY KEY AUTOINCREMENT,
            codigo TEXT UNIQUE NOT NULL,
            nombre_producto TEXT NOT NULL,
            costo REAL,
            precio REAL NOT NULL,
            stock INTEGER NOT NULL,
            stock_separado INTEGER DEFAULT 0
        )
    ''')
    
    # Tabla de ventas (con soporte para método, cliente, observaciones y estado)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS ventas (
            id_venta INTEGER PRIMARY KEY AUTOINCREMENT,
            fecha_hora TEXT NOT NULL,
            total_venta REAL NOT NULL,
            detalle_productos TEXT NOT NULL,
            metodo_pago TEXT NOT NULL,
            cliente TEXT,
            observaciones TEXT,
            estado TEXT DEFAULT 'Completado',
            abono_inicial REAL DEFAULT 0,
            saldo_pendiente REAL DEFAULT 0
        )
    ''')
    
    # Tabla de clientes
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS clientes (
            id_cliente INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT UNIQUE NOT NULL
        )
    ''')
    
    # Insertar clientes de prueba si la tabla está vacía
    cursor.execute("SELECT COUNT(*) FROM clientes")
    if cursor.fetchone()[0] == 0:
        clientes_iniciales = [
            ("Cliente General",),
            ("María Paula Gómez",),
            ("Carlos Alberto Mendoza",),
            ("Boutique Distribuciones",)
        ]
        cursor.executemany("INSERT INTO clientes (nombre) VALUES (?)", clientes_iniciales)
        
    conn.commit()
    conn.close()

def obtener_productos(filtro=""):
    """Trae los productos cuyo stock disponible sea mayor a 0."""
    conn = conectar_db()
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    try:
        if filtro:
            query = """SELECT * FROM productos 
                       WHERE (LOWER(nombre_producto) LIKE LOWER(?) OR codigo LIKE ?) 
                       AND stock > 0"""
            cursor.execute(query, (f'%{filtro}%', f'%{filtro}%'))
        else:
            query = "SELECT * FROM productos WHERE stock > 0"
            cursor.execute(query)
        rows = cursor.fetchall()
        return [dict(row) for row in rows]
    except sqlite3.Error as e:
        print(f"Error al obtener productos: {e}")
        return []
    finally:
        conn.close()

def obtener_todos_los_productos():
    """Trae absolutamente todos los productos (usado para Inventario)."""
    conn = conectar_db()
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT * FROM productos")
        rows = cursor.fetchall()
        return [dict(row) for row in rows]
    except sqlite3.Error as e:
        print(f"Error: {e}")
        return []
    finally:
        conn.close()

def guardar_producto(codigo, nombre, costo, precio, stock):
    """Inserta un nuevo producto al inventario."""
    conn = conectar_db()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "INSERT INTO productos (codigo, nombre_producto, costo, precio, stock) VALUES (?, ?, ?, ?, ?)",
            (codigo, nombre, costo, precio, stock)
        )
        conn.commit()
        return True
    except sqlite3.Error as e:
        print(f"Error al guardar: {e}")
        return False
    finally:
        conn.close()

def eliminar_producto(id_producto):
    """Elimina un producto por su ID."""
    conn = conectar_db()
    cursor = conn.cursor()
    try:
        cursor.execute("DELETE FROM productos WHERE id_producto = ?", (id_producto,))
        conn.commit()
        return True
    except sqlite3.Error as e:
        print(f"Error al eliminar: {e}")
        return False
    finally:
        conn.close()

def registrar_venta(total, detalle, metodo_pago, cliente, observaciones, estado='Completado', abono=0, saldo=0):
    """Guarda la transacción en el historial de ventas."""
    conn = conectar_db()
    cursor = conn.cursor()
    fecha_actual = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    try:
        cursor.execute('''
            INSERT INTO ventas (fecha_hora, total_venta, detalle_productos, metodo_pago, cliente, observaciones, estado, abono_inicial, saldo_pendiente)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (fecha_actual, total, detalle, metodo_pago, cliente, observaciones, estado, abono, saldo))
        conn.commit()
        return True
    except Exception as e:
        print(f"Error al registrar venta: {e}")
        return False
    finally:
        conn.close()

def descontador_stock_normal(id_producto, cantidad_vendida):
    """Resta el stock definitivo para una venta directa."""
    conn = conectar_db()
    cursor = conn.cursor()
    try:
        cursor.execute("UPDATE productos SET stock = stock - ? WHERE id_producto = ?", (cantidad_vendida, id_producto))
        conn.commit()
        return True
    except Exception as e:
        print(f"Error al actualizar stock: {e}")
        return False
    finally:
        conn.close()

def separar_producto_stock(id_producto, cantidad_separada):
    """Mueve el producto de stock disponible a stock separado de forma correcta."""
    conn = conectar_db()
    cursor = conn.cursor()
    try:
        cursor.execute('''
            UPDATE productos 
            SET stock = stock - ?, stock_separado = stock_separado + ? 
            WHERE id_producto = ?
        ''', (cantidad_separada, cantidad_separada, id_producto))
        conn.commit()
        return True
    except Exception as e:
        print(f"Error al separar producto: {e}")
        return False
    finally:
        conn.close()

def obtener_ventas():
    """Trae el historial completo de ventas."""
    conn = conectar_db()
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT * FROM ventas ORDER BY fecha_hora DESC")
        rows = cursor.fetchall()
        return [dict(row) for row in rows]
    except sqlite3.Error as e:
        print(f"Error al obtener ventas: {e}")
        return []
    finally:
        conn.close()

def obtener_clientes():
    """Retorna los clientes desde la base de datos."""
    conn = conectar_db()
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT nombre FROM clientes ORDER BY nombre ASC")
        return [row[0] for row in cursor.fetchall()]
    except sqlite3.Error as e:
        print(f"Error al obtener clientes: {e}")
        return ["Cliente General"]
    finally:
        conn.close()

if __name__ == "__main__":
    inicializar_base_datos()
    print("Base de datos sincronizada.")