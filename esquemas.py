# esquemas.py
from pydantic import BaseModel
from typing import Optional, List

class ProductoBase(BaseModel):
    codigo: str
    nombre_producto: str
    costo: Optional[float] = 0.0
    precio: float
    stock: int

class ItemCarrito(BaseModel):
    id_producto: int
    cantidad: int

class RegistroVenta(BaseModel):
    total: float
    metodo_pago: str
    cliente: Optional[str] = "Cliente General"
    observaciones: Optional[str] = ""
    estado: Optional[str] = "Completado"
    abono: Optional[float] = 0.0
    saldo: Optional[float] = 0.0
    items: List[ItemCarrito]  # Lista de productos que están comprando/separando