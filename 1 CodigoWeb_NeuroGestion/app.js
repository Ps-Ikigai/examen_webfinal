let pacientesBD = JSON.parse(localStorage.getItem('pacientesBD')) || [];
let sesionActivaRut = null;

let especialistasBD = [
    { run: "11722827-4", codigo: "X-1200", nombre: "Carlos Rojas" },
    { run: "20989468-8", codigo: "X-1300", nombre: "Mariela Castro" },
    { run: "19980025-6", codigo: "X-1400", nombre: "Elias Yai" }
];

let horariosEspecialistaConfig = JSON.parse(localStorage.getItem('horariosEspecialistaConfig')) || {
    "2026-07-24": { "16:50": true, "17:40": true, "18:30": true }
};

let reservaActual = {
    rut: '',
    servicio: '',
    profesional: 'Carlos Rojas',
    fecha: '24/07/2026',
    hora: '17:40'
};

function actualizarContadorMetricas() {
    const contadorEl = document.getElementById('contadorPacientes');
    if (contadorEl) {
        contadorEl.textContent = pacientesBD.length;
    }
}

function validarRutChilenoOExtranjero(rutStr) {
    if (!rutStr || rutStr.trim() === "") return false;
    let limpio = rutStr.trim().toUpperCase();

    if (limpio.includes("PASS") || limpio.length > 12) {
        return true;
    }

    let sinGuion = limpio.replace(/-/g, '');
    if (sinGuion.length < 2) return false;

    let cuerpo = sinGuion.slice(0, -1);
    let dv = sinGuion.slice(-1);

    if (isNaN(cuerpo)) return false;

    let suma = 0;
    let multiplo = 2;

    for (let i = cuerpo.length - 1; i >= 0; i--) {
        suma += parseInt(cuerpo.charAt(i)) * multiplo;
        multiplo = multiplo < 7 ? multiplo + 1 : 2;
    }

    let dvEsperado = 11 - (suma % 11);
    let dvCalculado = dvEsperado === 11 ? '0' : dvEsperado === 10 ? 'K' : dvEsperado.toString();

    return dvCalculado === dv;
}

function validarPoliticaPassword(pass) {
    if (pass.length !== 6) return "La contraseña debe tener exactamente 6 caracteres.";
    return null;
}

function calcularEdadAutomatica() {
    const inputFecha = document.getElementById('inputFechaNac');
    const inputEdad = document.getElementById('inputEdadAuto');
    if (!inputFecha || !inputEdad) return;

    const fechaNac = new Date(inputFecha.value);
    if (isNaN(fechaNac.getTime())) {
        inputEdad.value = '';
        return;
    }

    const hoy = new Date();
    let edad = hoy.getFullYear() - fechaNac.getFullYear();
    const m = hoy.getMonth() - fechaNac.getMonth();
    if (m < 0 || (m === 0 && hoy.getDate() < fechaNac.getDate())) {
        edad--;
    }
    inputEdad.value = edad >= 0 ? edad : 0;
}

function mostrarSeccion(idSeccion, registrarHistorial = true) {
    const secciones = document.querySelectorAll('.vista-seccion');
    secciones.forEach(sec => sec.style.display = 'none');

    const seccionActiva = document.getElementById(idSeccion);
    if (seccionActiva) {
        seccionActiva.style.display = 'block';
    } else {
        const inicioSec = document.getElementById('inicio');
        if (inicioSec) inicioSec.style.display = 'block';
        return;
    }

    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => item.classList.remove('active'));

    const botonActivo = document.getElementById('btn-' + idSeccion);
    if (botonActivo) botonActivo.classList.add('active');

    if (registrarHistorial) {
        try {
            history.pushState({ seccion: idSeccion }, "", `#${idSeccion}`);
        } catch (e) {
            console.error(e);
        }
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

window.addEventListener('popstate', (event) => {
    if (event.state && event.state.seccion) {
        mostrarSeccion(event.state.seccion, false);
    } else {
        const hash = window.location.hash.replace('#', '');
        if (hash && document.getElementById(hash)) {
            mostrarSeccion(hash, false);
        } else {
            mostrarSeccion('inicio', false);
        }
    }
});

function manejarBotonReservarSuperior() {
    mostrarSeccion('reservar');
}

function iniciarAgendamientoPaso1() {
    if (!sesionActivaRut) {
        alert("Lo sentimos, usted debe registrarse");
        mostrarSeccion('registro');
        return;
    }
    let partes = sesionActivaRut.split('-');
    if (partes.length === 2) {
        document.getElementById('valRutAgendar').value = partes[0];
        document.getElementById('valDvAgendar').value = partes[1];
    } else {
        document.getElementById('valRutAgendar').value = sesionActivaRut;
        document.getElementById('valDvAgendar').value = '';
    }
    mostrarSeccion('agendarPaso1');
}

function renderizarCalendarioDias() {
    const strip = document.getElementById('stripDias');
    if (!strip) return;
    strip.innerHTML = '';

    const diasSemana = [
        { nombre: 'Lun', num: '20', fechaKey: '2026-07-20' },
        { nombre: 'Mar', num: '21', fechaKey: '2026-07-21' },
        { nombre: 'Mié', num: '22', fechaKey: '2026-07-22' },
        { nombre: 'Jue', num: '23', fechaKey: '2026-07-23' },
        { nombre: 'Vie', num: '24', fechaKey: '2026-07-24', sel: true },
        { nombre: 'Sáb', num: '25', fechaKey: '2026-07-25' },
        { nombre: 'Dom', num: '26', fechaKey: '2026-07-26' }
    ];

    diasSemana.forEach(d => {
        let chip = document.createElement('div');
        chip.className = `day-chip ${d.sel ? 'selected' : ''}`;
        chip.innerHTML = `<div style="font-size:12px;">${d.nombre}</div><div style="font-weight:bold; font-size:16px;">${d.num}</div>`;
        chip.onclick = () => {
            document.querySelectorAll('.day-chip').forEach(c => c.classList.remove('selected'));
            chip.classList.add('selected');
            reservaActual.fecha = `${d.num}/07/2026`;
            actualizarDisponibilidadHoraria(d.fechaKey);
        };
        strip.appendChild(chip);
    });

    actualizarDisponibilidadHoraria('2026-07-24');
}

function actualizarDisponibilidadHoraria(fechaKey) {
    const configDia = horariosEspecialistaConfig[fechaKey] || { "16:50": false, "17:40": false, "18:30": false };

    const chip1650 = document.getElementById('chip1650');
    const chip1740 = document.getElementById('chip1740');
    const chip1830 = document.getElementById('chip1830');

    if (configDia["16:50"]) { chip1650.classList.remove('disabled'); } else { chip1650.classList.add('disabled'); chip1650.classList.remove('selected'); }
    if (configDia["17:40"]) { chip1740.classList.remove('disabled'); } else { chip1740.classList.add('disabled'); chip1740.classList.remove('selected'); }
    if (configDia["18:30"]) { chip1830.classList.remove('disabled'); } else { chip1830.classList.add('disabled'); chip1830.classList.remove('selected'); }
}

function seleccionarHoraSlot(elemento, hora) {
    if (elemento.classList.contains('disabled')) return;
    document.querySelectorAll('.hour-chip').forEach(h => h.classList.remove('selected'));
    elemento.classList.add('selected');
    reservaActual.hora = hora;
}

function seleccionarServicio(nombreServicio) {
    reservaActual.servicio = nombreServicio;
    if (nombreServicio === 'Terapias psicológicas') {
        document.getElementById('lblServicioElegido').textContent = nombreServicio;
        mostrarSeccion('agendarPasoProfesional');
    } else {
        mostrarSeccion('agendarPaso3');
        renderizarCalendarioDias();
    }
}

function seleccionarProfesional(nombreProf) {
    reservaActual.profesional = nombreProf;
    mostrarSeccion('agendarPaso3');
    renderizarCalendarioDias();
}

function irAPaso4Autorizacion() {
    mostrarSeccion('agendarPaso4');
}

function finalizarAgendamientoReserva() {
    const checkRobot = document.getElementById('checkRobot');
    if (!checkRobot.checked) {
        alert("Por favor confirme que no es un robot.");
        return;
    }
    document.getElementById('tituloComprobanteServicio').textContent = `Reserva tu hora en ${reservaActual.servicio.toUpperCase()} aquí`;
    document.getElementById('compServicio').textContent = reservaActual.servicio;
    document.getElementById('compCodigo').textContent = Math.floor(10000000 + Math.random() * 90000000);
    document.getElementById('compFecha').textContent = reservaActual.fecha;
    document.getElementById('compHora').textContent = reservaActual.hora;
    document.getElementById('compProfesional').textContent = reservaActual.profesional;

    alert("¡Cita agendada con éxito!");
    mostrarSeccion('agendarPaso5');
}

function guardarHorariosEspecialista() {
    const fechaSel = document.getElementById('espFechaConfig').value;
    const b1650 = document.getElementById('bloque1650').checked;
    const b1740 = document.getElementById('bloque1740').checked;
    const b1830 = document.getElementById('bloque1830').checked;

    horariosEspecialistaConfig[fechaSel] = {
        "16:50": b1650,
        "17:40": b1740,
        "18:30": b1830
    };

    localStorage.setItem('horariosEspecialistaConfig', JSON.stringify(horariosEspecialistaConfig));
    alert("¡Horarios de atención actualizados con éxito en el sistema!");
}

document.addEventListener('DOMContentLoaded', () => {
    actualizarContadorMetricas();

    const hashInicial = window.location.hash.replace('#', '');
    if (hashInicial && document.getElementById(hashInicial)) {
        mostrarSeccion(hashInicial, false);
    } else {
        mostrarSeccion('inicio', false);
    }

    const formRegistro = document.getElementById('formRegistro');
    if (formRegistro) {
        formRegistro.addEventListener('submit', (e) => {
            e.preventDefault();
            const rut = document.getElementById('regRut').value.trim();
            const pass = document.getElementById('regPass').value;
            const pass2 = document.getElementById('regPass2').value;

            if (!validarRutChilenoOExtranjero(rut)) {
                alert("RUT erróneo o dígito verificador inválido.");
                return;
            }

            let errorPass = validarPoliticaPassword(pass);
            if (errorPass) {
                alert(errorPass);
                return;
            }

            if (pass !== pass2) {
                alert("Las contraseñas no coinciden.");
                return;
            }

            sessionStorage.setItem('tempRut', rut);
            sessionStorage.setItem('tempPass', pass);
            mostrarSeccion('miCuenta');
        });
    }

    const formDatosPersonales = document.getElementById('formDatosPersonales');
    if (formDatosPersonales) {
        formDatosPersonales.addEventListener('submit', (e) => {
            e.preventDefault();
            const rut = sessionStorage.getItem('tempRut');
            const pass = sessionStorage.getItem('tempPass');

            if (rut && pass) {
                let existente = pacientesBD.find(p => p.rut === rut);
                if (!existente) {
                    pacientesBD.push({ rut: rut, password: pass });
                    localStorage.setItem('pacientesBD', JSON.stringify(pacientesBD));
                    actualizarContadorMetricas();
                }
            }

            sesionActivaRut = rut;
            alert("¡Bienvenido al portal paciente!");
            mostrarSeccion('portalPacienteMenu');
        });
    }

    const formLogin = document.getElementById('formLogin');
    if (formLogin) {
        formLogin.addEventListener('submit', (e) => {
            e.preventDefault();
            const rut = document.getElementById('loginRut').value.trim();
            const pass = document.getElementById('loginPass').value;

            if (!validarRutChilenoOExtranjero(rut)) {
                alert("RUT erróneo o dígito verificador inválido.");
                return;
            }

            let paciente = pacientesBD.find(p => p.rut === rut);
            if (!paciente) {
                alert("¡Lo sentimos el paciente No se encuentra registrado!");
                mostrarSeccion('registro');
                return;
            }

            if (paciente.password !== pass) {
                alert("Lo sentimos, hay que verificar datos para crear una nueva contraseña");
                document.getElementById('recRut').value = rut;
                mostrarSeccion('recuperarPass');
                return;
            }

            sesionActivaRut = rut;
            mostrarSeccion('portalPacienteMenu');
        });
    }

    const formLoginEsp = document.getElementById('formLoginEsp');
    if (formLoginEsp) {
        formLoginEsp.addEventListener('submit', (e) => {
            e.preventDefault();
            const runIngresado = document.getElementById('espRun').value.trim().toUpperCase();
            const codigoIngresado = document.getElementById('espCodigo').value.trim().toUpperCase();

            let especialistaValido = especialistasBD.find(esp =>
                esp.run.toUpperCase() === runIngresado && esp.codigo.toUpperCase() === codigoIngresado
            );

            if (especialistaValido) {
                alert(`¡Bienvenido al panel del especialista, ${especialistaValido.nombre}!`);
                mostrarSeccion('portalEspecialista');
            } else {
                alert("Acceso denegado: RUN o código de acceso incorrecto.");
            }
        });
    }

    const formReservar = document.getElementById('formReservar');
    if (formReservar) {
        formReservar.addEventListener('submit', (e) => {
            e.preventDefault();
            const rut = document.getElementById('reservaRut').value.trim();
            const pass = document.getElementById('reservaPass').value;

            if (!validarRutChilenoOExtranjero(rut)) {
                alert("RUT erróneo o dígito verificador inválido.");
                return;
            }

            let paciente = pacientesBD.find(p => p.rut === rut);
            if (!paciente) {
                alert("Lo sentimos, usted debe registrarse");
                mostrarSeccion('registro');
                return;
            }

            if (paciente.password !== pass) {
                alert("Lo sentimos, hay que verificar datos para crear una nueva contraseña");
                document.getElementById('recRut').value = rut;
                mostrarSeccion('recuperarPass');
                return;
            }

            sesionActivaRut = rut;
            iniciarAgendamientoPaso1();
        });
    }

    const formPaso1 = document.getElementById('formPaso1');
    if (formPaso1) {
        formPaso1.addEventListener('submit', (e) => {
            e.preventDefault();
            const r = document.getElementById('valRutAgendar').value.trim();
            const dv = document.getElementById('valDvAgendar').value.trim().toUpperCase();
            const rutCompleto = `${r}-${dv}`;

            if (!validarRutChilenoOExtranjero(rutCompleto)) {
                alert("RUT erróneo o dígito verificador inválido.");
                return;
            }
            reservaActual.rut = rutCompleto;
            mostrarSeccion('agendarPaso2');
        });
    }

    const formCambiarPassInterno = document.getElementById('formCambiarPassInterno');
    if (formCambiarPassInterno) {
        formCambiarPassInterno.addEventListener('submit', (e) => {
            e.preventDefault();
            const p1 = document.getElementById('nuevaPassInt1').value;
            const p2 = document.getElementById('nuevaPassInt2').value;

            let errorPass = validarPoliticaPassword(p1);
            if (errorPass) {
                alert(errorPass);
                return;
            }

            if (p1 !== p2) {
                alert("Las contraseñas no coinciden.");
                return;
            }

            if (sesionActivaRut) {
                let paciente = pacientesBD.find(p => p.rut === sesionActivaRut);
                if (paciente) {
                    paciente.password = p1;
                    localStorage.setItem('pacientesBD', JSON.stringify(pacientesBD));
                }
            }

            alert("Contraseña actualizada con éxito.");
            mostrarSeccion('portalPacienteMenu');
        });
    }

    const formRecuperar = document.getElementById('formRecuperar');
    if (formRecuperar) {
        formRecuperar.addEventListener('submit', (e) => {
            e.preventDefault();
            const rut = document.getElementById('recRut').value.trim();
            const pass1 = document.getElementById('recPass1').value;
            const pass2 = document.getElementById('recPass2').value;

            if (!validarRutChilenoOExtranjero(rut)) {
                alert("RUT erróneo o dígito verificador inválido.");
                return;
            }

            let errorPass = validarPoliticaPassword(pass1);
            if (errorPass) {
                alert(errorPass);
                return;
            }

            if (pass1 !== pass2) {
                alert("Las contraseñas no coinciden.");
                return;
            }

            let paciente = pacientesBD.find(p => p.rut === rut);
            if (paciente) {
                paciente.password = pass1;
                localStorage.setItem('pacientesBD', JSON.stringify(pacientesBD));
            } else {
                pacientesBD.push({ rut: rut, password: pass1 });
                localStorage.setItem('pacientesBD', JSON.stringify(pacientesBD));
                actualizarContadorMetricas();
            }

            sesionActivaRut = rut;
            alert("Contraseña actualizada con éxito.");
            mostrarSeccion('portalPacienteMenu');
        });
    }
});