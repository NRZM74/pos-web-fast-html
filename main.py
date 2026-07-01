# main.py
from typing import Optional, List
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import modelo_datos
import esquemas
import json

app = FastAPI(
    title="API POS Comercial - Boutique de París",
    description="Backend escalable para administración de inventario y facturación",
    version="1.0.0"
)

# Configuración de CORS (Indispensable para conectar con el Frontend Web)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # En producción se cambia por el dominio web real
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Al arrancar la API, nos aseguramos de inicializar la Base de Datos
@app.on_event("startup")
def arrancar_bd():
    modelo_datos.inicializar_base_datos()


# --- ENDPOINTS DE PRODUCTOS ---

@app.get("/api/productos", summary="Obtener productos con stock disponible")
def listar_productos(filtro: Optional[str] = ""):
    return modelo_datos.obtener_productos(filtro)


@app.get("/api/productos/todos", summary="Obtener todo el inventario de la tienda")
def listar_todos_los_productos():
    return modelo_datos.obtener_todos_los_productos()


@app.post("/api/productos", summary="Registrar o actualizar una prenda en inventario")
def guardar_producto(producto: esquemas.ProductoBase):
    exito = modelo_datos.guardar_producto(
        codigo=producto.codigo,
        nombre=producto.nombre_producto,
        costo=producto.costo,
        precio=producto.precio,
        stock=producto.stock
    )
    if not exito:
        raise HTTPException(status_code=400, detail="No se pudo registrar el artículo en inventario.")
    return {"status": "success", "message": "Artículo guardado exitosamente."}


# --- ENDPOINTS DE CLIENTES ---

@app.get("/api/clientes", summary="Obtener listado de clientes registrados")
def listar_clientes():
    return modelo_datos.obtener_clientes()


# --- ENDPOINTS DE VENTAS Y FACTURACIÓN ---

@app.get("/api/ventas", summary="Obtener el histórico completo de ventas")
def listar_ventas():
    try:
        lista_cruda = modelo_datos.obtener_ventas()
        ventas_formateadas = []
        
        for v in lista_cruda:
            # SANEAMIENTO CASO 1: Si viene como DICCIONARIO
            if isinstance(v, dict):
                tot = float(v.get("total")) if v.get("total") is not None else 0.0
                ventas_formateadas.append({
                    "id_venta": v.get("id_venta") or v.get("id") or "N/A",
                    "total": tot,
                    "metodo_pago": v.get("metodo_pago") or "Efectivo",
                    "cliente": v.get("cliente") or "Cliente General",
                    "observaciones": v.get("observaciones") or "",
                    "estado": v.get("estado") or (v.get("metodo_pago") if v.get("metodo_pago") in ["Separado", "Crédito"] else "Completado"),
                    "abono": float(v.get("abono")) if v.get("abono") is not None else tot,
                    "saldo": float(v.get("saldo")) if v.get("saldo") is not None else 0.0
                })
            
            # SANEAMIENTO CASO 2: Si viene como TUPLA
            else:
                longitud = len(v)
                id_v = v[0] if longitud > 0 else "N/A"
                tot = float(v[2]) if (longitud > 2 and v[2] is not None) else 0.0
                met = str(v[4]) if (longitud > 4 and v[4]) else "Efectivo"
                cli = str(v[5]) if (longitud > 5 and v[5]) else "Cliente General"
                obs = str(v[6]) if (longitud > 6 and v[6]) else ""
                est = str(v[7]) if (longitud > 7 and v[7]) else "Completado"
                abo = float(v[8]) if (longitud > 8 and v[8] is not None) else tot
                sal = float(v[9]) if (longitud > 9 and v[9] is not None) else 0.0

                ventas_formateadas.append({
                    "id_venta": id_v,
                    "total": tot,
                    "metodo_pago": met,
                    "cliente": cli,
                    "observaciones": obs,
                    "estado": est,
                    "abono": abo,
                    "saldo": sal
                })
                
        return ventas_formateadas
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Fallo crítico al leer historial: {str(e)}")


@app.post("/api/ventas", summary="Registrar una nueva venta o apartado financiero")
def registrar_venta(datos_venta: esquemas.RegistroVenta):
    # 1. Validación de integridad del carrito de compras
    if not datos_venta.items:
        raise HTTPException(status_code=400, detail="El carrito de compras no contiene productos.")

    # 2. Convertir el carrito estructurado a texto/JSON para la auditoría física de la BD
    lista_detalles = []
    for item in datos_venta.items:
        lista_detalles.append(f"{item.cantidad}x [ID:{item.id_producto}]")
    detalle_texto = ", ".join(lista_detalles)

    # RECOMENDACIÓN APLICADA: Soporte unificado para Separado y Crédito
    if datos_venta.metodo_pago in ["Separado", "Crédito"]:
        exito_registro = modelo_datos.registrar_venta(
            total=datos_venta.total,
            detalle=detalle_texto,
            metodo_pago=datos_venta.metodo_pago,
            cliente=datos_venta.cliente,
            observaciones=datos_venta.observaciones,
            estado=datos_venta.metodo_pago,  # Guarda el estado financiero correspondiente
            abono=datos_venta.abono,
            saldo=datos_venta.saldo
        )
    else:
        # Lógica automática para transacciones de contado (Efectivo / Transferencia)
        exito_registro = modelo_datos.registrar_venta(
            total=datos_venta.total,
            detalle=detalle_texto,
            metodo_pago=datos_venta.metodo_pago,
            cliente=datos_venta.cliente,
            observaciones=datos_venta.observaciones,
            estado="Completado",
            abono=datos_venta.total,
            saldo=0.0
        )

    if not exito_registro:
        raise HTTPException(status_code=500, detail="Error interno: No se pudo guardar la transacción en la base de datos.")

    # 3. Afectación física del inventario (Descontar stock real)
    for item in datos_venta.items:
        modelo_datos.separar_producto_stock(item.id_producto, item.cantidad)

    return {"status": "success", "message": "Transacción asentada correctamente."}