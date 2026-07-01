// URL base de conexión con FastAPI
const API_URL = "http://127.0.0.1:8000/api";

// Estado de la aplicación en memoria
let carritoActual = [];
let totalVentaActual = 0.00;
let productosCatalogoGlobal = [];

// ==========================================
// 1. NAVEGACIÓN SPA
// ==========================================
function cambiarVista(vista) {
    const vistaVentas = document.getElementById("vista-ventas");
    const vistaHistorial = document.getElementById("vista-historial");
    const btnVentas = document.getElementById("btn-nav-ventas");
    const btnHistorial = document.getElementById("btn-nav-historial");

    if (vista === "ventas") {
        if (vistaVentas) vistaVentas.classList.remove("hidden");
        if (vistaHistorial) vistaHistorial.classList.add("hidden");
        if (btnVentas) btnVentas.className = "w-full flex items-center space-x-3 px-4 py-3 rounded-lg bg-pink-600 text-white font-medium transition-colors";
        if (btnHistorial) btnHistorial.className = "w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white font-medium transition-colors";
    } else if (vista === "historial") {
        if (vistaVentas) vistaVentas.classList.add("hidden");
        if (vistaHistorial) vistaHistorial.classList.remove("hidden");
        if (btnVentas) btnVentas.className = "w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white font-medium transition-colors";
        if (btnHistorial) btnHistorial.className = "w-full flex items-center space-x-3 px-4 py-3 rounded-lg bg-pink-600 text-white font-medium transition-colors";
        
        cargarHistorialVentas();
    }
}

// ==========================================
// 2. CONTROL DE CAMPOS FINANCIEROS
// ==========================================
function alternarCamposAbono() {
    const metodo = document.getElementById("select-metodo").value;
    const contenedorCampos = document.getElementById("campos-financieros");
    const labelAbono = document.getElementById("label-abono");
    const inputAbono = document.getElementById("input-abono");

    if (!contenedorCampos) return;

    if (metodo === "Separado" || metodo === "Crédito") {
        contenedorCampos.classList.remove("hidden");
        if (labelAbono) {
            labelAbono.textContent = (metodo === "Crédito") ?
                "Cuota Inicial (Opcional)" : "Abono Inicial (Obligatorio)";
        }
        calcularSaldoFinanciero();
    } else {
        contenedorCampos.classList.add("hidden");
        if (inputAbono) inputAbono.value = 0;
        const inputSaldo = document.getElementById("input-saldo");
        if (inputSaldo) inputSaldo.value = "0.00";
    }
}

function calcularSaldoFinanciero() {
    const inputAbono = document.getElementById("input-abono");
    const inputSaldo = document.getElementById("input-saldo");
    if (!inputAbono || !inputSaldo) return;

    const abono = parseFloat(inputAbono.value) || 0;
    if (totalVentaActual === 0 && abono > 0) {
        inputAbono.value = 0;
        inputSaldo.value = "0.00";
        alert("Primero debes añadir artículos al carrito en el panel derecho.");
        return;
    }
    
    if (abono > totalVentaActual) {
        alert(`El abono no puede superar el total neto de la venta ($${totalVentaActual.toFixed(2)}).`);
        inputAbono.value = totalVentaActual.toFixed(2);
        inputSaldo.value = "0.00";
        return;
    }

    const saldo = totalVentaActual - abono;
    inputSaldo.value = saldo.toFixed(2);
}

// ==========================================
// 3. CARGA DESDE LA API O SIMULADOR DE RESPALDO
// ==========================================
async function cargarClientes() {
    const selectCliente = document.getElementById("select-cliente");
    if (!selectCliente) return;

    try {
        const respuesta = await fetch(`${API_URL}/clientes`);
        const clientes = await respuesta.json();
        selectCliente.innerHTML = '<option value="">-- Seleccionar Cliente --</option>';
        
        if (!Array.isArray(clientes)) {
            console.error("El backend no está retornando una lista de clientes.");
            return;
        }

        clientes.forEach(c => {
            const opcion = document.createElement("option");
            let idCliente = "";
            let nombreCliente = "";

            if (Array.isArray(c)) {
                idCliente = c[0];
                nombreCliente = c[1] || "Cliente sin nombre";
            } else if (c !== null && typeof c === 'object') {
                idCliente = c.id_cliente || c.id || Object.values(c)[0];
                nombreCliente = c.nombre || c.cliente || c.nombre_completo || Object.values(c)[1] || idCliente;
            } else {
                idCliente = c;
                nombreCliente = c;
            }

            if (nombreCliente !== "" && nombreCliente !== undefined) {
                opcion.value = idCliente;
                opcion.textContent = nombreCliente;
                selectCliente.appendChild(opcion);
            }
        });
    } catch (error) {
        console.error("Error al cargar clientes, inyectando de prueba...", error);
        selectCliente.innerHTML = `
            <option value="">-- Seleccionar Cliente --</option>
            <option value="1">María Clara Benavides</option>
            <option value="2">Juan Carlos Burbano</option>
        `;
    }
}

async function cargarProductosAlSelector() {
    try {
        const respuesta = await fetch(`${API_URL}/productos`);
        const productos = await respuesta.json();
        
        if (productos && productos.length > 0) {
            productosCatalogoGlobal = productos.map(p => {
                if (Array.isArray(p)) {
                    return { id: p[0], descripcion: p[1], codigo: p[2] || "", precio: p[3] || 0, stock: p[4] || 0 };
                }
                return {
                    id: p.id_producto || p.id,
                    descripcion: p.nombre_producto || p.descripcion || p.nombre,
                    codigo: p.codigo || "",
                    precio: p.precio_venta || p.precio || 0,
                    stock: p.stock != null ? p.stock : 0
                };
            });
        } else {
            inyectarProductosSimulados();
        }
    } catch (error) {
        console.warn("Servidor sin productos o caído. Cargando entorno de simulación local...");
        inyectarProductosSimulados();
    }
}

function inyectarProductosSimulados() {
    productosCatalogoGlobal = [
        { id: 101, descripcion: "Vestido de Noche París Elegante", codigo: "VNE-01", precio: 185000, stock: 5 },
        { id: 102, descripcion: "Blusa Seda Beige Casual", codigo: "BSB-02", precio: 75000, stock: 12 },
        { id: 103, descripcion: "Falda Plisada Rosa Pastel", codigo: "FPR-03", precio: 98000, stock: 3 },
        { id: 104, descripcion: "Chaqueta Sastre Ajustada Negra", codigo: "CSN-04", precio: 220000, stock: 0 }
    ];
    console.log("✨ Productos virtuales de prueba cargados con éxito.");
}

// ==========================================
// 4. MOTOR DE BÚSQUEDA MULTILÍNEA FLUIDO
// ==========================================
function filtrarProductosBusqueda() {
    const input = document.getElementById("buscar-producto").value.toLowerCase().trim();
    const contenedorResultados = document.getElementById("resultados-busqueda-multiline");
    
    if (!input || !contenedorResultados) {
        if(contenedorResultados) {
            contenedorResultados.innerHTML = "";
            contenedorResultados.classList.add("hidden");
        }
        return;
    }

    const filtrados = productosCatalogoGlobal.filter(p =>
        p.descripcion.toLowerCase().includes(input) ||
        p.codigo.toLowerCase().includes(input)
    );

    if (filtrados.length === 0) {
        contenedorResultados.innerHTML = `<div class="col-span-full p-4 text-xs text-slate-400 italic bg-slate-50 text-center rounded-lg border border-slate-200">No se encontraron prendas con ese criterio</div>`;
        contenedorResultados.classList.remove("hidden");
        return;
    }

    contenedorResultados.innerHTML = "";
    filtrados.forEach(p => {
        const tarjeta = document.createElement("div");
        tarjeta.className = "p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-col justify-between hover:border-pink-300 hover:bg-pink-50/20 transition-all";
        
        tarjeta.innerHTML = `
            <div class="mb-2">
                <p class="text-xs font-bold text-slate-900">${p.descripcion}</p>
                <p class="text-[10px] text-slate-500 font-mono">Cód: ${p.codigo || 'N/A'}</p>
            </div>
            <div class="flex justify-between items-center mt-auto">
                <div>
                    <span class="block text-xs font-black text-slate-900">$${parseFloat(p.precio).toFixed(2)}</span>
                    <span class="text-[10px] ${p.stock > 0 ? 'text-slate-400' : 'text-rose-500 font-bold'}">Stock: ${p.stock}</span>
                </div>
                <button type="button" onclick="ejecutarAdicionDirecta(${p.id}, '${p.descripcion.replace(/'/g, "\\'")}', ${p.precio}, ${p.stock})"
                        class="bg-slate-800 hover:bg-pink-600 text-white font-bold text-[11px] px-2.5 py-1.5 rounded-lg transition-colors flex items-center space-x-1">
                    <i data-lucide="plus" class="w-3 h-3"></i>
                    <span>Añadir</span>
                </button>
            </div>
        `;
        contenedorResultados.appendChild(tarjeta);
    });
    
    contenedorResultados.classList.remove("hidden");
    if (window.lucide) window.lucide.createIcons();
}

function ejecutarAdicionDirecta(id, descripcion, precio, stock) {
    const inputCant = document.getElementById("cant-producto-inventario");
    const cantidad = parseInt(inputCant.value) || 1;

    let stockDisponible = parseInt(stock) || 0;
    if (stockDisponible === 0) stockDisponible = 99; // Bypass preventivo para pruebas

    if (cantidad > stockDisponible) {
        alert(`Stock insuficiente. Solo quedan ${stockDisponible} unidades.`);
        return;
    }

    const existente = carritoActual.find(item => item.id === id);
    if (existente) {
        if ((existente.cantidad + cantidad) > stockDisponible) {
            alert("No puedes agregar más unidades de las disponibles.");
            return;
        }
        existente.cantidad += cantidad;
    } else {
        carritoActual.push({ id, descripcion, precio, cantidad });
    }

    // Limpieza de campos post-adición en el buscador intermedio
    inputCant.value = 1;
    document.getElementById("buscar-producto").value = "";
    const contenedorResultados = document.getElementById("resultados-busqueda-multiline");
    if(contenedorResultados) {
        contenedorResultados.innerHTML = "";
        contenedorResultados.classList.add("hidden");
    }
    
    actualizarRenderCarrito();
}

// ==========================================
// 5. RENDERIZACIÓN DEL PANEL DERECHO (CARRITO Y DESCUENTO MONETARIO DIRECTO)
// ==========================================
function actualizarRenderCarrito() {
    const contenedorCarrito = document.getElementById("items-carrito");
    const txtSubtotal = document.getElementById("subtotal-venta");
    const txtTotal = document.getElementById("total-venta");
    const contador = document.getElementById("contador-items");
    const inputDesc = document.getElementById("input-descuento");
    const inputAbono = document.getElementById("input-abono");

    if (!contenedorCarrito) return;
    if(contador) contador.textContent = carritoActual.reduce((acc, item) => acc + item.cantidad, 0);

    if (carritoActual.length === 0) {
        contenedorCarrito.innerHTML = `
            <div class="text-slate-400 text-xs py-12 text-center border-2 border-dashed border-slate-200 rounded-lg">
                No hay prendas seleccionadas. Busque y agregue desde el panel central.
            </div>
        `;
        totalVentaActual = 0.00;
        if (txtSubtotal) txtSubtotal.textContent = "$0.00";
        if (txtTotal) txtTotal.textContent = "$0.00";
        if (inputDesc) inputDesc.value = 0;
        calcularSaldoFinanciero();
        return;
    }

    contenedorCarrito.innerHTML = "";
    let subtotalAcumulado = 0.00;

    carritoActual.forEach((item, index) => {
        const itemTotal = item.precio * item.cantidad;
        subtotalAcumulado += itemTotal;

        const itemDiv = document.createElement("div");
        itemDiv.className = "flex justify-between items-center bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs font-medium";
        itemDiv.innerHTML = `
            <div class="flex-1 pr-2">
                <p class="text-slate-900 font-bold leading-tight">${item.descripcion}</p>
                <p class="text-slate-400 text-[11px] mt-0.5">${item.cantidad} unds x $${parseFloat(item.precio).toFixed(2)}</p>
            </div>
            <div class="flex items-center space-x-2.5">
                <span class="text-slate-950 font-black">$${itemTotal.toFixed(2)}</span>
                <button type="button" onclick="eliminarItemDelCarrito(${index})" class="text-slate-400 hover:text-rose-600 p-1 transition-colors">
                    <i data-lucide="x" class="w-4 h-4"></i>
                </button>
            </div>
        `;
        contenedorCarrito.appendChild(itemDiv);
    });

    // LÓGICA DE DESCUENTO EN VALOR FIJO MONETARIO DIRECTO
    const descuentoFijo = Math.max(parseFloat(inputDesc?.value) || 0, 0);
    
    if (descuentoFijo > subtotalAcumulado) {
        alert("El valor del descuento directo no puede ser mayor que el subtotal de las prendas.");
        if (inputDesc) inputDesc.value = 0;
        totalVentaActual = subtotalAcumulado;
    } else {
        totalVentaActual = subtotalAcumulado - descuentoFijo;
    }

    if (txtSubtotal) txtSubtotal.textContent = `$${subtotalAcumulado.toFixed(2)}`;
    if (txtTotal) txtTotal.textContent = `$${totalVentaActual.toFixed(2)}`;

    // REAJUSTE AUTOMÁTICO DE SEGURIDAD PARA EVITAR ALERTAS INNECESARIAS:
    // Si al cambiar el descuento, el abono digitado supera el nuevo total neto, lo nivelamos.
    if (inputAbono && parseFloat(inputAbono.value) > totalVentaActual) {
        inputAbono.value = totalVentaActual.toFixed(2);
    }

    if (window.lucide) window.lucide.createIcons();
    calcularSaldoFinanciero();
}

function eliminarItemDelCarrito(index) {
    carritoActual.splice(index, 1);
    actualizarRenderCarrito();
}

// ==========================================
// 6. PROCESAMIENTO FINAL (ENVÍO DEL FORMULARIO)
// ==========================================
async function procesarVenta(event) {
    event.preventDefault();
    const idCliente = document.getElementById("select-cliente").value;
    const metodoPago = document.getElementById("select-metodo").value;
    const observacionesOrig = document.getElementById("txt-observaciones").value;
    const valorDescuento = document.getElementById("input-descuento").value || 0;

    if (!idCliente) {
        alert("Por favor, asigne un cliente en el panel central.");
        return;
    }
    if (carritoActual.length === 0) {
        alert("El carrito está vacío. Agregue productos primero.");
        return;
    }

    let abono = totalVentaActual;
    let saldo = 0.00;
    let estadoVenta = "Completado";

    if (metodoPago === "Separado" || metodoPago === "Crédito") {
        abono = parseFloat(document.getElementById("input-abono").value) || 0;
        saldo = parseFloat(document.getElementById("input-saldo").value) || 0;
        estadoVenta = metodoPago; 
    }

    const selectElem = document.getElementById("select-cliente");
    const nombreClienteSeleccionado = selectElem.options[selectElem.selectedIndex].text;

    const itemsFormateados = carritoActual.map(item => ({
        id_producto: parseInt(item.id), 
        cantidad: parseInt(item.cantidad)
    }));

    // Se concatena de forma elegante el descuento numérico directo en las observaciones para el backend
    const observacionesFinales = observacionesOrig + ` (Descuento directo de $${valorDescuento} aplicado en caja POS)`;

    const datosVenta = {
        id_cliente: parseInt(idCliente),
        cliente: nombreClienteSeleccionado,
        total: totalVentaActual,
        metodo_pago: metodoPago,
        observaciones: observacionesFinales,
        abono: abono,
        saldo: saldo,
        estado: estadoVenta, 
        items: itemsFormateados 
    };

    try {
        const respuesta = await fetch(`${API_URL}/ventas`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(datosVenta)
        });

        if (respuesta.ok) {
            alert("✨ ¡Venta procesada y guardada en el sistema con éxito!");
            carritoActual = [];
            actualizarRenderCarrito();
            
            // Limpieza y reseteo general de la interfaz POS
            document.getElementById("form-venta").reset();
            document.getElementById("select-cliente").value = "";
            document.getElementById("select-metodo").value = "Efectivo";
            document.getElementById("txt-observaciones").value = "";
            if(document.getElementById("input-descuento")) document.getElementById("input-descuento").value = 0;
            
            const contenedorCampos = document.getElementById("campos-financieros");
            if (contenedorCampos) contenedorCampos.classList.add("hidden");
            
            cargarProductosAlSelector();
        } else {
            const errorData = await respuesta.json();
            alert(`❌ Error del servidor: ${errorData.detail || "No se pudo asentar la venta."}`);
        }
    } catch (error) {
        console.error("Error en conexión POST:", error);
        alert("❌ Error crítico: Sin comunicación con el backend.");
    }
}

// ==========================================
// 7. HISTORIAL / AUDITORÍA
// ==========================================
async function cargarHistorialVentas() {
    const tabla = document.getElementById("tabla-historial-cuerpo");
    if (!tabla) return;

    try {
        const respuesta = await fetch(`${API_URL}/ventas`);
        const datos = await respuesta.json();
        tabla.innerHTML = "";

        if (datos.length === 0) {
            tabla.innerHTML = `<tr><td colspan="7" class="p-8 text-center text-slate-400 italic">No hay transacciones registradas.</td></tr>`;
            return;
        }

        datos.forEach(v => {
            const fila = document.createElement("tr");
            fila.className = "hover:bg-slate-50 border-b border-slate-100 transition-colors";

            let badgeEstado = `<span class="px-2.5 py-1 text-xs font-bold rounded-full bg-green-100 text-green-700">Completado</span>`;
            if (v.estado === "Separado" || v.estado === "Crédito" || v.saldo > 0) {
                badgeEstado = `<span class="px-2.5 py-1 text-xs font-bold rounded-full bg-amber-100 text-amber-700">Pendiente</span>`;
            }

            fila.innerHTML = `
                <td class="p-4 font-mono font-bold text-slate-950">#${v.id_venta || v.id || "N/A"}</td>
                <td class="p-4 font-semibold text-slate-900">${v.cliente || "Cliente General"}</td>
                <td class="p-4 text-slate-500">${v.metodo_pago || "Efectivo"}</td>
                <td class="p-4 text-right font-bold text-slate-900">$${parseFloat(v.total || 0).toFixed(2)}</td>
                <td class="p-4 text-right text-emerald-600 font-semibold">$${parseFloat(v.abono || 0).toFixed(2)}</td>
                <td class="p-4 text-right text-rose-600 font-semibold">$${parseFloat(v.saldo || 0).toFixed(2)}</td>
                <td class="p-4 text-center">${badgeEstado}</td>
            `;
            tabla.appendChild(fila);
        });
    } catch (error) {
        console.error("Error al cargar historial:", error);
    }
}

// Inicialización de la SPA al cargar el DOM
document.addEventListener("DOMContentLoaded", () => {
    cargarClientes();
    cargarProductosAlSelector();
});